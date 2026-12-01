import Foundation

// The synced documents. Field names match contracts/schema.json exactly, so a
// document written by iOS is byte-compatible with one written by Android or the PWA.

public struct ProgressDoc: Codable, Equatable, Sendable {
    public var lessonId: String
    public var courseId: String
    public var completed: Bool
    public var progressPct: Int
    public var updatedAt: String
    public var deviceId: String

    public init(lessonId: String, courseId: String, completed: Bool, progressPct: Int,
                updatedAt: String, deviceId: String) {
        self.lessonId = lessonId
        self.courseId = courseId
        self.completed = completed
        self.progressPct = progressPct
        self.updatedAt = updatedAt
        self.deviceId = deviceId
    }
}

public struct AnswerDoc: Codable, Equatable, Sendable {
    public var questionId: String
    public var selected: Int?
    public var correct: Bool

    public init(questionId: String, selected: Int?, correct: Bool) {
        self.questionId = questionId
        self.selected = selected
        self.correct = correct
    }
}

public struct AttemptDoc: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var quizId: String
    public var title: String
    public var score: Int
    public var totalMarks: Int
    public var correctCount: Int
    public var wrongCount: Int
    public var skippedCount: Int
    public var passed: Bool
    public var answers: [AnswerDoc]
    public var durationSec: Int
    public var createdAt: String
    public var updatedAt: String

    public init(id: String, quizId: String, title: String, score: Int, totalMarks: Int,
                correctCount: Int, wrongCount: Int, skippedCount: Int, passed: Bool,
                answers: [AnswerDoc], durationSec: Int, createdAt: String, updatedAt: String) {
        self.id = id
        self.quizId = quizId
        self.title = title
        self.score = score
        self.totalMarks = totalMarks
        self.correctCount = correctCount
        self.wrongCount = wrongCount
        self.skippedCount = skippedCount
        self.passed = passed
        self.answers = answers
        self.durationSec = durationSec
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }
}

public struct NoteDoc: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var title: String
    public var content: String
    public var summary: String?
    public var subject: String
    public var tags: [String]
    public var pinned: Bool
    public var createdAt: String
    public var updatedAt: String

    public init(id: String, title: String, content: String, summary: String? = nil,
                subject: String = "General", tags: [String] = [], pinned: Bool = false,
                createdAt: String, updatedAt: String) {
        self.id = id
        self.title = title
        self.content = content
        self.summary = summary
        self.subject = subject
        self.tags = tags
        self.pinned = pinned
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }
}

public struct CardDoc: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var deckId: String
    public var front: String
    public var back: String
    public var srs: SrsState
    public var dueAt: String
    public var createdAt: String
    public var updatedAt: String

    public init(id: String, deckId: String, front: String, back: String, srs: SrsState,
                dueAt: String, createdAt: String, updatedAt: String) {
        self.id = id
        self.deckId = deckId
        self.front = front
        self.back = back
        self.srs = srs
        self.dueAt = dueAt
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }
}

public struct TutorMessageDoc: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var sessionId: String
    public var role: String
    public var content: String
    public var route: String
    public var model: String
    public var verified: Bool
    public var reason: String
    public var createdAt: String
    public var updatedAt: String

    public init(id: String, sessionId: String, role: String, content: String, route: String,
                model: String, verified: Bool, reason: String, createdAt: String, updatedAt: String) {
        self.id = id
        self.sessionId = sessionId
        self.role = role
        self.content = content
        self.route = route
        self.model = model
        self.verified = verified
        self.reason = reason
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    /// Badge text derived from the receipt, never from the requested mode.
    public var badge: String {
        guard verified else { return "EST" }
        switch route {
        case "on_device": return "ON-DEVICE"
        case "cloud": return "CLOUD"
        case "offline_cache": return "OFFLINE"
        case "blocked": return "BLOCKED"
        default: return "UNKNOWN"
        }
    }
}

public struct ConsentDoc: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var policyVersion: String
    public var policyHash: String
    public var purposes: [String: Bool]
    public var action: String
    public var appVersion: String
    public var createdAt: String

    public init(id: String, policyVersion: String, policyHash: String, purposes: [String: Bool],
                action: String, appVersion: String, createdAt: String) {
        self.id = id
        self.policyVersion = policyVersion
        self.policyHash = policyHash
        self.purposes = purposes
        self.action = action
        self.appVersion = appVersion
        self.createdAt = createdAt
    }
}
