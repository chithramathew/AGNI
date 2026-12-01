package dev.agni.core

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import kotlin.math.floor
import kotlin.math.sqrt

/** XP, level and streak rules (docs/ALGORITHMS.md §A3). */
public object Xp {
    public const val LESSON_FIRST: Int = 10
    public const val LESSON_REPEAT: Int = 2
    public const val LESSON_REPEAT_CAP: Int = 20
    public const val QUIZ_PASSED: Int = 20
    public const val QUIZ_PERFECT_BONUS: Int = 15
    public const val QUIZ_CAP: Int = 60
    public const val NOTE: Int = 3
    public const val NOTE_CAP: Int = 20
    public const val TUTOR: Int = 2
    public const val TUTOR_CAP: Int = 10
    public const val DOUBT_ACCEPTED: Int = 15
    public const val DOUBT_CAP: Int = 45
    public const val FLASHCARD_PER_CARD: Double = 0.2 // 1 XP per 5 cards
    public const val FLASHCARD_CAP: Int = 15

    public fun levelFor(xp: Int): Int = floor(sqrt(maxOf(xp, 0) / 100.0)).toInt() + 1

    public fun xpForLevel(level: Int): Int = 100 * (level - 1) * (level - 1)

    public fun progressToNextLevel(xp: Int): Double {
        val level = levelFor(xp)
        val floorXp = xpForLevel(level)
        val nextXp = xpForLevel(level + 1)
        val span = nextXp - floorXp
        return if (span <= 0) 0.0 else (xp - floorXp).toDouble() / span
    }

    public fun awardLesson(earnedToday: Int, repeat: Boolean): XpAward {
        if (!repeat) return XpAward(LESSON_FIRST, false, null, "lesson_first")
        val remaining = maxOf(LESSON_REPEAT_CAP - earnedToday, 0)
        val awarded = minOf(LESSON_REPEAT, remaining)
        return XpAward(awarded, awarded < LESSON_REPEAT, LESSON_REPEAT_CAP, "lesson_repeat")
    }

    public fun awardQuiz(earnedToday: Int, perfect: Boolean): XpAward {
        val base = if (perfect) QUIZ_PASSED + QUIZ_PERFECT_BONUS else QUIZ_PASSED
        val remaining = maxOf(QUIZ_CAP - earnedToday, 0)
        val awarded = minOf(base, remaining)
        return XpAward(awarded, awarded < base, QUIZ_CAP, "quiz_passed")
    }

    public fun awardFlashcards(earnedToday: Int, cardsReviewed: Int): XpAward {
        val earned = cardsReviewed / 5
        val remaining = maxOf(FLASHCARD_CAP - earnedToday, 0)
        val awarded = minOf(earned, remaining)
        return XpAward(awarded, awarded < earned, FLASHCARD_CAP, "flashcard_per5")
    }

    public fun awardNote(earnedToday: Int): XpAward = capped(NOTE, NOTE_CAP, earnedToday, "note_created")

    public fun awardTutor(earnedToday: Int): XpAward = capped(TUTOR, TUTOR_CAP, earnedToday, "tutor_question")

    public fun awardDoubtAccepted(earnedToday: Int): XpAward =
        capped(DOUBT_ACCEPTED, DOUBT_CAP, earnedToday, "doubt_accepted")

    public fun awardStreakDay(earnedToday: Int, streak: Int): XpAward {
        val base = minOf(streak, 10)
        return capped(base, 10, earnedToday, "streak_day")
    }

    private fun capped(amount: Int, cap: Int, earnedToday: Int, key: String): XpAward {
        val remaining = maxOf(cap - earnedToday, 0)
        val awarded = minOf(amount, remaining)
        return XpAward(awarded, awarded < amount, cap, key)
    }

    /**
     * Streak update. Dates are `YYYY-MM-DD` in the learner's own calendar, so a
     * learner travelling or in another timezone keeps the streak they earned.
     */
    public fun updateStreak(lastActive: String?, today: String, streak: Int): StreakUpdate {
        if (lastActive == today) return StreakUpdate(streak, changed = false, reset = false)
        if (lastActive == null) return StreakUpdate(1, changed = true, reset = true)
        val gap = ChronoUnit.DAYS.between(LocalDate.parse(lastActive), LocalDate.parse(today))
        return if (gap == 1L) StreakUpdate(streak + 1, changed = true, reset = false)
        else StreakUpdate(1, changed = true, reset = true)
    }
}
