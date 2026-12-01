import Foundation

/// The offline curriculum bundle (contracts/seed/curriculum.json).
public struct CurriculumBundle: Codable, Sendable {
    public let version: Int
    public let generatedFrom: String?
    public let courses: [Course]

    public init(version: Int, generatedFrom: String? = nil, courses: [Course]) {
        self.version = version
        self.generatedFrom = generatedFrom
        self.courses = courses
    }
}

public struct Course: Codable, Identifiable, Sendable {
    public let id: String
    public let title: String
    public let subject: String
    public let gradeRange: String
    public let track: String
    public let description: String
    public let icon: String?
    public let chapters: [Chapter]

    public var lessonCount: Int { chapters.reduce(0) { $0 + $1.lessons.count } }
}

public struct Chapter: Codable, Identifiable, Sendable {
    public let id: String
    public let title: String
    public let description: String
    public let order: Int
    public let lessons: [Lesson]
    public let quiz: Quiz?
}

public struct Lesson: Codable, Identifiable, Sendable {
    public let id: String
    public let title: String
    public let summary: String
    public let content: String
    public let order: Int
}

public struct Quiz: Codable, Identifiable, Sendable {
    public let id: String
    public let title: String
    public let description: String
    public let durationMin: Int
    public let questions: [QuizQuestion]

    public init(id: String, title: String, description: String, durationMin: Int, questions: [QuizQuestion]) {
        self.id = id
        self.title = title
        self.description = description
        self.durationMin = durationMin
        self.questions = questions
    }
}
