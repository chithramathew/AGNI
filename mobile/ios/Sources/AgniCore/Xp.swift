import Foundation

/// XP, level and streak rules (docs/ALGORITHMS.md §A3).
public enum Xp {
    public static let lessonFirst = 10
    public static let lessonRepeat = 2
    public static let lessonRepeatCap = 20
    public static let quizPassed = 20
    public static let quizPerfectBonus = 15
    public static let quizCap = 60
    public static let note = 3
    public static let noteCap = 20
    public static let tutor = 2
    public static let tutorCap = 10
    public static let doubtAccepted = 15
    public static let doubtCap = 45
    public static let flashcardCap = 15

    public static func level(for xp: Int) -> Int { Int(floor(sqrt(Double(max(xp, 0)) / 100))) + 1 }
    public static func xp(forLevel level: Int) -> Int { 100 * (level - 1) * (level - 1) }

    public static func progressToNextLevel(_ xp: Int) -> Double {
        let level = self.level(for: xp)
        let floorXp = self.xp(forLevel: level)
        let nextXp = self.xp(forLevel: level + 1)
        let span = nextXp - floorXp
        return span <= 0 ? 0 : Double(xp - floorXp) / Double(span)
    }

    private static func capped(_ amount: Int, _ cap: Int, _ earnedToday: Int, _ key: String) -> XpAward {
        let remaining = max(cap - earnedToday, 0)
        let awarded = min(amount, remaining)
        return XpAward(awarded: awarded, capped: awarded < amount, cap: cap, key: key)
    }

    public static func awardLesson(earnedToday: Int, repeat isRepeat: Bool) -> XpAward {
        if !isRepeat { return XpAward(awarded: lessonFirst, capped: false, cap: nil, key: "lesson_first") }
        return capped(lessonRepeat, lessonRepeatCap, earnedToday, "lesson_repeat")
    }

    public static func awardQuiz(earnedToday: Int, perfect: Bool) -> XpAward {
        capped(perfect ? quizPassed + quizPerfectBonus : quizPassed, quizCap, earnedToday, "quiz_passed")
    }

    public static func awardFlashcards(earnedToday: Int, cardsReviewed: Int) -> XpAward {
        capped(cardsReviewed / 5, flashcardCap, earnedToday, "flashcard_per5")
    }

    public static func awardNote(earnedToday: Int) -> XpAward { capped(note, noteCap, earnedToday, "note_created") }
    public static func awardTutor(earnedToday: Int) -> XpAward { capped(tutor, tutorCap, earnedToday, "tutor_question") }
    public static func awardDoubtAccepted(earnedToday: Int) -> XpAward {
        capped(doubtAccepted, doubtCap, earnedToday, "doubt_accepted")
    }

    public static func awardStreakDay(earnedToday: Int, streak: Int) -> XpAward {
        capped(min(streak, 10), 10, earnedToday, "streak_day")
    }

    /// Dates are `YYYY-MM-DD` in the learner's own calendar.
    public static func updateStreak(lastActive: String?, today: String, streak: Int) -> StreakUpdate {
        if lastActive == today { return StreakUpdate(streak: streak, changed: false, reset: false) }
        guard let last = lastActive, let from = dayNumber(last), let to = dayNumber(today) else {
            return StreakUpdate(streak: 1, changed: true, reset: true)
        }
        if to - from == 1 { return StreakUpdate(streak: streak + 1, changed: true, reset: false) }
        return StreakUpdate(streak: 1, changed: true, reset: true)
    }

    private static func dayNumber(_ isoDate: String) -> Int? {
        let parts = isoDate.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        var components = DateComponents()
        components.year = parts[0]; components.month = parts[1]; components.day = parts[2]
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0) ?? .current
        guard let date = calendar.date(from: components) else { return nil }
        return Int((date.timeIntervalSince1970 / 86_400).rounded(.down))
    }
}
