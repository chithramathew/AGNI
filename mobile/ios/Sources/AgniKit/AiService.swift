import Foundation
import AgniCore
#if canImport(FoundationModels)
import FoundationModels
#endif

/// One answer plus the receipt that proves how it was produced.
public struct AiAnswer: Sendable {
    public let text: String
    public let receipt: RouteReceipt
    public let fromCache: Bool

    public init(text: String, receipt: RouteReceipt, fromCache: Bool = false) {
        self.text = text
        self.receipt = receipt
        self.fromCache = fromCache
    }
}

/// Hybrid inference on Apple platforms.
///
/// 1. **On-device** through Apple's Foundation Models framework (iOS 26+). This
///    path is provable: we hold the model session, so `verified = true`.
/// 2. **Cloud** through our own `aiTutor` callable — also provable.
/// 3. **Offline library** answers from the bundled curriculum.
///
/// Firebase AI Logic's `PREFER_ON_DEVICE` mode is deliberately *not* used for the
/// on-device claim: it cannot prove where inference ran, and a badge that cannot
/// be proved is worse than no badge.
public actor AiService {
    private let store: OfflineStore
    private let sync: SyncService
    private let flags: @Sendable () -> AgniFlags
    private let online: @Sendable () -> Bool
    private let courses: [Course]

    public init(store: OfflineStore, sync: SyncService, courses: [Course],
                flags: @escaping @Sendable () -> AgniFlags,
                online: @escaping @Sendable () -> Bool) {
        self.store = store
        self.sync = sync
        self.courses = courses
        self.flags = flags
        self.online = online
    }

    public func ask(_ prompt: String, mode: AiMode, consent: ConsentState) async -> AiAnswer {
        let safePrompt = Redact.redact(prompt)
        let input = RoutingInput(
            mode: mode,
            cloudConsent: Consent.canUse(.cloudAI, consent),
            coreConsent: Consent.canUse(.app, consent),
            onDeviceReady: await localModelAvailable(),
            online: online(),
            promptChars: safePrompt.count,
            localMaxChars: flags().localMaxChars,
            cloudBudgetRemaining: await sync.budgetRemaining()
        )

        let (route, reason) = Routing.decide(input)
        switch route {
        case .onDevice:
            if let text = await generateLocally(safePrompt) {
                return AiAnswer(text: text, receipt: RouteReceipt(
                    route: .onDevice, model: "apple-foundation-model", verified: true,
                    reason: .localModelReady, inputChars: safePrompt.count, outputChars: text.count
                ))
            }
            return offlineAnswer(safePrompt, reason: .localModelUnavailable)
        case .cloud:
            do {
                let started = Date()
                let response = try await sync.askTutor(prompt: safePrompt, mode: mode)
                return AiAnswer(text: response.text, receipt: RouteReceipt(
                    route: .cloud, model: response.model, verified: response.verified,
                    reason: RouteReason(rawValue: response.reason) ?? .cloudConsentGranted,
                    latencyMs: Int(Date().timeIntervalSince(started) * 1000),
                    inputChars: safePrompt.count, outputChars: response.text.count
                ))
            } catch {
                return offlineAnswer(safePrompt, reason: .offlineNetwork)
            }
        case .offlineCache:
            return offlineAnswer(safePrompt, reason: reason)
        case .blocked:
            return AiAnswer(text: blockedMessage(reason), receipt: RouteReceipt(
                route: .blocked, model: "none", verified: true, reason: reason,
                inputChars: safePrompt.count
            ))
        }
    }

    // ── on-device ───────────────────────────────────────────────────────────
    private func localModelAvailable() async -> Bool {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            return SystemLanguageModel.default.availability == .available
        }
        #endif
        return false
    }

    private func generateLocally(_ prompt: String) async -> String? {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            guard SystemLanguageModel.default.availability == .available else { return nil }
            let session = LanguageModelSession()
            do {
                let response = try await session.respond(to: prompt)
                return response.content
            } catch {
                return nil
            }
        }
        #endif
        return nil
    }

    // ── offline ─────────────────────────────────────────────────────────────
    private func offlineAnswer(_ prompt: String, reason: RouteReason) -> AiAnswer {
        let terms = Set(prompt.lowercased().split(whereSeparator: { !$0.isLetter && !$0.isNumber })
            .filter { $0.count > 3 }.map(String.init))

        let lessons = courses.flatMap { $0.chapters.flatMap { $0.lessons } }
        let best = lessons.max { lhs, rhs in
            score(terms, lhs.title + lhs.summary + lhs.content) < score(terms, rhs.title + rhs.summary + rhs.content)
        }

        var text: String
        if let best, score(terms, best.title + best.summary) > 0 {
            text = """
            From your offline library — \(best.title)

            \(best.summary)

            \(String(best.content.prefix(600)))

            (No network call was made. Connect and switch to a cloud mode for a fresh answer.)
            """
        } else {
            text = """
            You are offline and nothing in the bundled library matches this question closely. \
            Lessons, notes, quizzes and flashcards still work — the tutor will answer again \
            once you are back online.
            """
        }
        text = Redact.redact(text, keepUrls: true)

        return AiAnswer(text: text, receipt: RouteReceipt(
            route: .offlineCache, model: "offline-curriculum", verified: true,
            reason: reason == .offlineNetwork ? .offlineNetwork : .cachedAnswer,
            inputChars: prompt.count, outputChars: text.count
        ), fromCache: true)
    }

    private func score(_ terms: Set<String>, _ haystack: String) -> Int {
        let text = haystack.lowercased()
        return terms.reduce(0) { $0 + (text.contains($1) ? 1 : 0) }
    }

    private func blockedMessage(_ reason: RouteReason) -> String {
        switch reason {
        case .cloudConsentDenied:
            return "Cloud AI is off in your privacy settings, so this question was not sent anywhere. " +
                "Turn on Cloud AI in the privacy centre, or switch the tutor to Local only."
        case .policyBlocked:
            return "On-device learning is turned off. AGNI needs it to run; you can close the app and " +
                "delete your data at any time from the privacy centre."
        default:
            return "This request was blocked by policy."
        }
    }
}
