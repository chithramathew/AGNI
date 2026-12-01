package dev.agni.core

import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.pow

/**
 * AGNI-SRS v1 — the FSRS-6 core equations (docs/ALGORITHMS.md §A1).
 *
 * Pure and deterministic: the same card, grade and timestamp always produce the
 * same state, which is what lets three platforms agree and lets a review be
 * replayed from the outbox without a network.
 */
public object Srs {
    public val W: DoubleArray = doubleArrayOf(
        0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966, 0.0069, 1.5261,
        0.112, 1.0178, 1.849, 0.1133, 0.3127, 2.2934, 0.2191, 3.0004, 0.7536,
        0.3332, 0.1437, 0.2,
    )

    public const val DECAY: Double = -0.5
    public val FACTOR: Double = 19.0 / 81.0
    public const val R_TARGET: Double = 0.9
    public const val MIN_INTERVAL_DAYS: Int = 1
    public const val MAX_INTERVAL_DAYS: Int = 36500
    public const val DAY_MS: Long = 86_400_000L

    public fun round6(x: Double): Double = floor(x * 1_000_000.0 + 0.5) / 1_000_000.0

    public fun clamp(x: Double, lo: Double, hi: Double): Double = when {
        x < lo -> lo
        x > hi -> hi
        else -> x
    }

    public fun retrievability(elapsedDays: Double, stability: Double): Double {
        if (elapsedDays <= 0.0 || stability <= 0.0) return 1.0
        return (1.0 + FACTOR * elapsedDays / stability).pow(DECAY)
    }

    public fun initialDifficulty(grade: Int): Double =
        clamp(W[4] - exp(W[5] * (grade - 1)) + 1.0, 1.0, 10.0)

    public fun intervalDays(stability: Double): Int {
        val raw = stability / FACTOR * (R_TARGET.pow(1.0 / DECAY) - 1.0)
        val rounded = floor(raw + 0.5).toInt()
        return rounded.coerceIn(MIN_INTERVAL_DAYS, MAX_INTERVAL_DAYS)
    }

    /** Advance one card by one graded review. */
    public fun review(card: SrsState, grade: Grade, nowMs: Long): SrsState {
        val g = grade.code
        require(g in 1..4) { "grade must be 1..4" }
        val s = card.stability
        val d = card.difficulty

        if (card.isNew) {
            val sNew = W[g - 1]
            val dNew = initialDifficulty(g)
            return SrsState(
                stability = round6(sNew),
                difficulty = round6(dNew),
                reps = 1,
                lapses = 0,
                stateCode = if (g == 1) SrsCardState.LEARNING.code else SrsCardState.REVIEW.code,
                scheduledDays = if (g == 1) 0 else intervalDays(sNew),
                lastReview = nowMs,
            )
        }

        val elapsed = if (card.lastReview == null) 0.0 else (nowMs - card.lastReview).toDouble() / DAY_MS
        val r = retrievability(elapsed, s)
        val dNew = round6(clamp(W[7] * initialDifficulty(4) + (1 - W[7]) * (d - W[6] * (g - 3)), 1.0, 10.0))

        if (g == 1) {
            val sNew = round6(
                W[11] * dNew.pow(-W[12]) * ((s + 1).pow(W[13]) - 1.0) * exp(W[14] * (1.0 - r)),
            )
            return card.copy(
                stability = sNew, difficulty = dNew, reps = card.reps + 1,
                lapses = card.lapses + 1, stateCode = SrsCardState.RELEARNING.code,
                scheduledDays = 1, lastReview = nowMs,
            )
        }

        val hard = if (g == 2) W[15] else 1.0
        val easy = if (g == 4) W[16] else 1.0
        val sNew = round6(
            s * (1.0 + exp(W[8]) * (11.0 - dNew) * s.pow(-W[9]) *
                (exp(W[10] * (1.0 - r)) - 1.0) * hard * easy),
        )
        return card.copy(
            stability = sNew, difficulty = dNew, reps = card.reps + 1,
            lapses = card.lapses, stateCode = SrsCardState.REVIEW.code,
            scheduledDays = intervalDays(sNew), lastReview = nowMs,
        )
    }

    public fun dueAt(card: SrsState, nowMs: Long): Long =
        (card.lastReview ?: nowMs) + card.scheduledDays.toLong() * DAY_MS

    public fun isDue(card: SrsState, nowMs: Long): Boolean = dueAt(card, nowMs) <= nowMs

    /** Cards due today, ordered by due time then id for a stable review queue. */
    public fun dueQueue(cards: List<Pair<String, SrsState>>, nowMs: Long): List<String> =
        cards.filter { (_, s) -> isDue(s, nowMs) }
            .sortedWith(compareBy({ dueAt(it.second, nowMs) }, { it.first }))
            .map { it.first }
}
