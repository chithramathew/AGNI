import Foundation
import SwiftUI
import AgniCore
import AgniKit

/// The single observable state object the views read.
///
/// It owns the offline store, the consent receipts and the AI router, and it
/// keeps the "does this work offline?" question answerable: every mutation writes
/// to disk first and queues sync second.
@MainActor
public final class AppModel: ObservableObject {
    // Published state
    @Published public private(set) var courses: [Course] = []
    @Published public private(set) var progress: [String: ProgressDoc] = [:]
    @Published public private(set) var notes: [NoteDoc] = []
    @Published public private(set) var cards: [CardDoc] = []
    @Published public private(set) var xp: Int = 0
    @Published public private(set) var streak: Int = 0
    @Published public private(set) var pendingOps: Int = 0
    @Published public private(set) var isOnline = true
    @Published public private(set) var signedIn = false
    @Published public private(set) var tutorMessages: [TutorMessageDoc] = []
    @Published public private(set) var busy = false
    @Published public var toast: String?
    @Published public var tutorMode: AiMode = .preferLocal
    @Published public private(set) var tutorSessionId = UUID().uuidString

    // Dependencies
    public let consent: ConsentStore
    private let store: OfflineStore
    private let sync: SyncService
    private let auth = AuthService()
    private var ai: AiService?
    private let deviceId: String
    private let network = NetworkMonitor()

    public init() {
        let defaults = UserDefaults.standard
        if let existing = defaults.string(forKey: "agni.deviceId") {
            deviceId = existing
        } else {
            let generated = UUID().uuidString
            defaults.set(generated, forKey: "agni.deviceId")
            deviceId = generated
        }
        self.store = OfflineStore.shared
        self.sync = SyncService()
        self.consent = ConsentStore()
        self.xp = defaults.integer(forKey: "agni.xp")
        self.streak = defaults.integer(forKey: "agni.streak")
    }

    // ── bootstrap ───────────────────────────────────────────────────────────
    public func bootstrap() async {
        FirebaseBootstrap.shared.configure()
        auth.observe()
        signedIn = auth.isSignedIn
        loadCurriculum()

        ai = AiService(
            store: store,
            sync: sync,
            courses: courses,
            flags: { FirebaseBootstrap.shared.flags },
            online: { [network] in network.isOnline }
        )

        network.start { [weak self] online in
            Task { @MainActor in
                self?.isOnline = online
                if online { await self?.flush() }
            }
        }

        do {
            try await store.load()
            await refresh()
            _ = await FirebaseBootstrap.shared.refreshFlags()
        } catch {
            toast = "Local store could not be opened: \(error.localizedDescription)"
        }
    }

    private func loadCurriculum() {
        guard let url = Bundle.main.url(forResource: "curriculum", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let bundle = try? JSONDecoder().decode(CurriculumBundle.self, from: data) else {
            courses = []
            return
        }
        courses = bundle.courses
    }

    public func refresh() async {
        progress = Dictionary(uniqueKeysWithValues: await decode(ProgressDoc.self, from: .progress).map { ($0.lessonId, $0) })
        notes = await decode(NoteDoc.self, from: .notes)
        cards = await decode(CardDoc.self, from: .cards)
        tutorMessages = await decode(TutorMessageDoc.self, from: .tutorMessages)
            .filter { $0.sessionId == tutorSessionId }
            .sorted { $0.createdAt < $1.createdAt }
        pendingOps = await store.pendingOperations().count
        signedIn = auth.isSignedIn
    }

    private func decode<T: Decodable>(_ type: T.Type, from collection: SyncCollection) async -> [T] {
        let documents = await store.documents(collection)
        let decoder = JSONDecoder()
        return documents.compactMap { doc in
            guard let data = doc.json.data(using: .utf8) else { return nil }
            return try? decoder.decode(T.self, from: data)
        }
    }

    // ── consent ─────────────────────────────────────────────────────────────
    public var consentState: ConsentState { consent.state }

    public func setPurpose(_ purpose: ConsentPurpose, granted: Bool) {
        let purged = consent.apply(
            [purpose: granted],
            policyVersion: AgniRepositoryConstants.policyVersion,
            appVersion: appVersion
        )
        if !purged.isEmpty {
            toast = "Withdrawn: \(purged.map(\.rawValue).joined(separator: ", ")). Queued events dropped."
        }
        Task { await recordConsentReceipt(action: granted ? "update" : "withdraw") }
    }

    public func grantEverything() {
        consent.grantAll(policyVersion: AgniRepositoryConstants.policyVersion, appVersion: appVersion)
        Task { await recordConsentReceipt(action: "grant") }
    }

    private func recordConsentReceipt(action: String) async {
        let receipt = ConsentDoc(
            id: UUID().uuidString,
            policyVersion: AgniRepositoryConstants.policyVersion,
            policyHash: AgniRepositoryConstants.policyHash,
            purposes: Dictionary(uniqueKeysWithValues: ConsentPurpose.allCases.map {
                ($0.rawValue, consent.state.isGranted($0))
            }),
            action: action,
            appVersion: appVersion,
            createdAt: AgniTime.iso(ms: AgniTime.nowMs())
        )
        try? await store.put(.consents, docId: receipt.id, payload: receipt,
                             updatedAt: receipt.createdAt, deviceId: deviceId, now: AgniTime.nowMs())
    }

    // ── learning ────────────────────────────────────────────────────────────
    public func completeLesson(courseId: String, lesson: Lesson) {
        Task {
            let already = progress[lesson.id]?.completed ?? false
            let now = AgniTime.nowMs()
            let doc = ProgressDoc(lessonId: lesson.id, courseId: courseId, completed: true,
                                  progressPct: 100, updatedAt: AgniTime.iso(ms: now), deviceId: deviceId)
            try? await store.put(.progress, docId: lesson.id, payload: doc,
                                 updatedAt: doc.updatedAt, deviceId: deviceId, now: now)
            let award = Xp.awardLesson(earnedToday: 0, repeat: already)
            awardXp(award.awarded, bucket: "lesson")
            await refresh()
        }
    }

    public func submitQuiz(_ quiz: Quiz, selected: [String: Int]) {
        let questions = quiz.questions
        let choices: [Int?] = questions.map { selected[$0.id] }
        let result = Grading.grade(questions: questions, selected: choices)

        Task {
            let now = AgniTime.nowMs()
            let attempt = AttemptDoc(
                id: UUID().uuidString, quizId: quiz.id, title: quiz.title, score: result.score,
                totalMarks: result.totalMarks, correctCount: result.correctCount,
                wrongCount: result.wrongCount, skippedCount: result.skippedCount,
                passed: result.passed, answers: result.answers.map {
                    AnswerDoc(questionId: $0.questionId, selected: $0.selected, correct: $0.correct)
                },
                durationSec: 0, createdAt: AgniTime.iso(ms: now), updatedAt: AgniTime.iso(ms: now)
            )
            try? await store.put(.attempts, docId: attempt.id, payload: attempt,
                                 updatedAt: attempt.updatedAt, deviceId: deviceId, now: now)
            if result.passed {
                let perfect = result.correctCount == questions.count
                awardXp(Xp.awardQuiz(earnedToday: 0, perfect: perfect).awarded, bucket: "quiz")
            }
            await refresh()
        }
    }

    public func saveNote(id: String?, title: String, content: String) {
        Task {
            let now = AgniTime.nowMs()
            let doc = NoteDoc(id: id ?? UUID().uuidString, title: title.isEmpty ? "Untitled note" : title,
                              content: content, summary: nil, subject: "General", tags: [],
                              pinned: false, createdAt: AgniTime.iso(ms: now), updatedAt: AgniTime.iso(ms: now))
            try? await store.put(.notes, docId: doc.id, payload: doc,
                                 updatedAt: doc.updatedAt, deviceId: deviceId, now: now)
            if id == nil { awardXp(Xp.awardNote(earnedToday: 0).awarded, bucket: "note") }
            await refresh()
        }
    }

    public func deleteNote(_ note: NoteDoc) {
        Task {
            let now = AgniTime.nowMs()
            try? await store.delete(.notes, docId: note.id, updatedAt: AgniTime.iso(ms: now),
                                    deviceId: deviceId, now: now)
            await refresh()
        }
    }

    public func review(_ card: CardDoc, grade: Grade) {
        Task {
            let now = AgniTime.nowMs()
            let next = Srs.review(card.srs, grade: grade, nowMs: now)
            let updated = CardDoc(id: card.id, deckId: card.deckId, front: card.front, back: card.back,
                                  srs: next, dueAt: AgniTime.iso(ms: Srs.dueAtMs(next, nowMs: now)),
                                  createdAt: card.createdAt, updatedAt: AgniTime.iso(ms: now))
            try? await store.put(.cards, docId: updated.id, payload: updated,
                                 updatedAt: updated.updatedAt, deviceId: deviceId, now: now)
            awardXp(Xp.awardFlashcards(earnedToday: 0, cardsReviewed: 1).awarded, bucket: "flashcards")
            await refresh()
        }
    }

    public func addCard(front: String, back: String, deckTitle: String) {
        Task {
            let now = AgniTime.nowMs()
            let card = CardDoc(id: UUID().uuidString, deckId: deckTitle, front: front, back: back,
                               srs: SrsState(), dueAt: AgniTime.iso(ms: now),
                               createdAt: AgniTime.iso(ms: now), updatedAt: AgniTime.iso(ms: now))
            try? await store.put(.cards, docId: card.id, payload: card,
                                 updatedAt: card.updatedAt, deviceId: deviceId, now: now)
            await refresh()
        }
    }

    public var dueCards: [CardDoc] {
        let now = AgniTime.nowMs()
        let ids = Srs.dueQueue(cards.map { ($0.id, $0.srs) }, nowMs: now)
        return ids.compactMap { id in cards.first { $0.id == id } }
    }

    private func awardXp(_ amount: Int, bucket: String) {
        guard amount > 0 else { return }
        xp += amount
        UserDefaults.standard.set(xp, forKey: "agni.xp")
        let today = AgniTime.localDay()
        let lastActive = UserDefaults.standard.string(forKey: "agni.lastActive")
        let update = Xp.updateStreak(lastActive: lastActive, today: today, streak: streak)
        streak = update.streak
        UserDefaults.standard.set(streak, forKey: "agni.streak")
        UserDefaults.standard.set(today, forKey: "agni.lastActive")
        toast = "+\(amount) XP"
    }

    // ── tutor ───────────────────────────────────────────────────────────────
    public func askTutor(_ prompt: String) {
        guard let ai, !prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        let session = tutorSessionId
        busy = true

        Task {
            let now = AgniTime.nowMs()
            let userMessage = TutorMessageDoc(id: UUID().uuidString, sessionId: session, role: "user",
                                              content: prompt, route: "none", model: "", verified: true,
                                              reason: "", createdAt: AgniTime.iso(ms: now), updatedAt: AgniTime.iso(ms: now))
            try? await store.put(.tutorMessages, docId: userMessage.id, payload: userMessage,
                                 updatedAt: userMessage.updatedAt, deviceId: deviceId, now: now)

            let answer = await ai.ask(prompt, mode: tutorMode, consent: consent.state)
            let after = AgniTime.nowMs()
            let assistant = TutorMessageDoc(
                id: UUID().uuidString, sessionId: session, role: "assistant", content: answer.text,
                route: answer.receipt.route.rawValue, model: answer.receipt.model,
                verified: answer.receipt.verified, reason: answer.receipt.reason.rawValue,
                createdAt: AgniTime.iso(ms: after), updatedAt: AgniTime.iso(ms: after)
            )
            try? await store.put(.tutorMessages, docId: assistant.id, payload: assistant,
                                 updatedAt: assistant.updatedAt, deviceId: deviceId, now: after)
            if answer.receipt.route != .blocked {
                awardXp(Xp.awardTutor(earnedToday: 0).awarded, bucket: "tutor")
            }
            busy = false
            await refresh()
        }
    }

    public func newTutorSession() {
        tutorSessionId = UUID().uuidString
        Task { await refresh() }
    }

    // ── sync ────────────────────────────────────────────────────────────────
    public func flush() async {
        guard auth.isSignedIn else {
            toast = "Sign in to sync. Local changes are queued and safe."
            return
        }
        let ops = await store.pendingOperations()
        guard !ops.isEmpty else { return }
        do {
            let results = try await sync.syncPush(ops)
            for result in results {
                guard let op = ops.first(where: { $0.opId == result.opId }) else { continue }
                if result.status == "rejected" {
                    try await store.fail(op: op, now: AgniTime.nowMs())
                } else {
                    try await store.acknowledge(opId: op.opId, collection: op.collection, docId: op.docId)
                }
            }
            toast = "Synced \(results.filter { $0.status == "applied" }.count) changes."
        } catch {
            for op in ops { try? await store.fail(op: op, now: AgniTime.nowMs()) }
            toast = "Sync paused: \(error.localizedDescription). Will retry with backoff."
        }
        await refresh()
    }

    // ── auth ────────────────────────────────────────────────────────────────
    public func signIn(email: String, password: String, isNew: Bool, name: String) {
        Task {
            busy = true
            do {
                if isNew {
                    try await auth.signUp(email: email, password: password, displayName: name.isEmpty ? "Learner" : name)
                } else {
                    try await auth.signIn(email: email, password: password)
                }
                signedIn = true
            } catch {
                toast = error.localizedDescription
            }
            busy = false
        }
    }

    public func continueOffline() {
        Task {
            do { try await auth.signInAnonymously(); signedIn = true }
            catch { toast = "Staying offline. Everything local still works." }
        }
    }

    public func signOut() {
        auth.signOut()
        signedIn = false
    }

    // ── data rights ─────────────────────────────────────────────────────────
    public func exportData() async -> String {
        (try? await store.exportJSON()) ?? "{}"
    }

    public func deleteEverything() async {
        try? await sync.deleteAccount()
        try? await store.wipe()
        auth.signOut()
        xp = 0
        streak = 0
        UserDefaults.standard.removeObject(forKey: "agni.xp")
        UserDefaults.standard.removeObject(forKey: "agni.streak")
        signedIn = false
        toast = "Account and data deleted."
        await refresh()
    }

    public var appVersion: String {
        (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "1.0.0"
    }
}

public enum AgniRepositoryConstants {
    public static let policyVersion = "2026-12-01"
    public static let policyHash = "sha256:policy-2026-12-01"
}
