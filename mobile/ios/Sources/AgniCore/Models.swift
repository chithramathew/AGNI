import Foundation

/// Schema version of the synced document contract (contracts/schema.json).
public let schemaVersion = 1

public enum SrsCardState: Int, Codable, Sendable {
    case new = 0, learning = 1, review = 2, relearning = 3
}

public enum Grade: Int, Codable, CaseIterable, Sendable {
    case again = 1, hard = 2, good = 3, easy = 4
}

/// The scheduling state of one flashcard. Value type: every review returns a
/// new state, so an outbox replay is deterministic.
public struct SrsState: Codable, Equatable, Sendable {
    public var stability: Double
    public var difficulty: Double
    public var reps: Int
    public var lapses: Int
    public var stateCode: Int
    public var scheduledDays: Int
    public var lastReview: Int64?

    public init(stability: Double = 0, difficulty: Double = 0, reps: Int = 0, lapses: Int = 0,
                stateCode: Int = 0, scheduledDays: Int = 0, lastReview: Int64? = nil) {
        self.stability = stability
        self.difficulty = difficulty
        self.reps = reps
        self.lapses = lapses
        self.stateCode = stateCode
        self.scheduledDays = scheduledDays
        self.lastReview = lastReview
    }

    public var state: SrsCardState { SrsCardState(rawValue: stateCode) ?? .new }
    public var isNew: Bool { stateCode == 0 || reps == 0 }
}

public struct QuizQuestion: Codable, Equatable, Identifiable, Sendable {
    public let id: String
    public let prompt: String
    public let options: [String]
    public let correctIndex: Int
    public let explanation: String
    public var marks: Int
    public var negativeMarks: Int

    public init(id: String, prompt: String, options: [String], correctIndex: Int,
                explanation: String, marks: Int = 3, negativeMarks: Int = 1) {
        self.id = id
        self.prompt = prompt
        self.options = options
        self.correctIndex = correctIndex
        self.explanation = explanation
        self.marks = marks
        self.negativeMarks = negativeMarks
    }
}

public struct QuizAnswer: Codable, Equatable, Sendable {
    public let questionId: String
    public let selected: Int?
    public let correct: Bool
}

public struct QuizResult: Codable, Equatable, Sendable {
    public let score: Int
    public let totalMarks: Int
    public let correctCount: Int
    public let wrongCount: Int
    public let skippedCount: Int
    public let passed: Bool
    public let answers: [QuizAnswer]

    public var accuracyPct: Int {
        let total = correctCount + wrongCount + skippedCount
        return total == 0 ? 0 : (correctCount * 100) / total
    }
}

public struct XpAward: Codable, Equatable, Sendable {
    public let awarded: Int
    public let capped: Bool
    public let cap: Int?
    public let key: String
}

public struct StreakUpdate: Codable, Equatable, Sendable {
    public let streak: Int
    public let changed: Bool
    public let reset: Bool
}

public enum Route: String, Codable, Sendable {
    case onDevice = "on_device", cloud, offlineCache = "offline_cache", blocked
}

public enum RouteReason: String, Codable, Sendable {
    case localModelReady = "local_model_ready"
    case localModelUnavailable = "local_model_unavailable"
    case cloudConsentGranted = "cloud_consent_granted"
    case cloudConsentDenied = "cloud_consent_denied"
    case offlineNetwork = "offline_network"
    case budgetExhausted = "budget_exhausted"
    case cachedAnswer = "cached_answer"
    case userForcedLocal = "user_forced_local"
    case userForcedCloud = "user_forced_cloud"
    case policyBlocked = "policy_blocked"
    case servingLocationEstimated = "serving_location_estimated"
}

public struct RouteReceipt: Codable, Equatable, Sendable {
    public let route: Route
    public let model: String
    public let verified: Bool
    public let reason: RouteReason
    public var latencyMs: Int
    public var inputChars: Int
    public var outputChars: Int

    public init(route: Route, model: String, verified: Bool, reason: RouteReason,
                latencyMs: Int = 0, inputChars: Int = 0, outputChars: Int = 0) {
        self.route = route
        self.model = model
        self.verified = verified
        self.reason = reason
        self.latencyMs = latencyMs
        self.inputChars = inputChars
        self.outputChars = outputChars
    }
}

public enum AiMode: String, Codable, Sendable, CaseIterable {
    case localOnly = "LOCAL_ONLY"
    case preferLocal = "PREFER_LOCAL"
    case preferCloud = "PREFER_CLOUD"
    case cloudOnly = "CLOUD_ONLY"

    public var title: String {
        switch self {
        case .localOnly: return "Local only"
        case .preferLocal: return "Prefer on-device"
        case .preferCloud: return "Prefer cloud"
        case .cloudOnly: return "Cloud only"
        }
    }

    public var explanation: String {
        switch self {
        case .localOnly: return "Answers never leave this device."
        case .preferLocal: return "On-device first, cloud only when the prompt is too large."
        case .preferCloud: return "Cloud first, on-device as the fallback."
        case .cloudOnly: return "Cloud only; offline means cached answers."
        }
    }
}

public enum ConsentPurpose: String, Codable, CaseIterable, Sendable {
    case coreLocal = "core_local"
    case cloudAI = "cloud_ai"
    case analytics
    case crash
    case personalisation
}

public enum ConsentAction: String, Codable, Sendable {
    case grant, update, withdraw
}

public enum SyncCollection: String, Codable, CaseIterable, Sendable {
    case progress, attempts, notes, decks, cards, tutorMessages, sessions, usage, consents, doubts
}

public enum OpKind: String, Codable, Sendable { case set, delete }

public enum SyncStatus: String, Codable, Sendable {
    case applied, staleIgnored = "stale_ignored", conflictServerWon = "conflict_server_won"
    case rejected, tombstoned
}

/// ISO-8601 UTC with millisecond precision — the format conflict resolution
/// compares lexicographically.
public enum AgniTime {
    private static let formatter: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        f.timeZone = TimeZone(secondsFromGMT: 0)
        return f
    }()

    public static func iso(_ date: Date) -> String { formatter.string(from: date) }
    public static func date(_ iso: String) -> Date? { formatter.date(from: iso) }
    public static func iso(ms: Int64) -> String { iso(Date(timeIntervalSince1970: Double(ms) / 1000)) }
    public static func nowMs() -> Int64 { Int64(Date().timeIntervalSince1970 * 1000) }

    /// Local calendar day, `YYYY-MM-DD`, in the learner's own timezone.
    public static func localDay(_ date: Date = Date(), timeZone: TimeZone = .current) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 1970, c.month ?? 1, c.day ?? 1)
    }
}
