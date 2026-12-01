import Foundation

/// AGNI-SRS v1 — the FSRS-6 core equations (docs/ALGORITHMS.md §A1).
/// Pure and deterministic; identical constants to the Kotlin and JS ports.
public enum Srs {
    public static let w: [Double] = [
        0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966, 0.0069, 1.5261,
        0.112, 1.0178, 1.849, 0.1133, 0.3127, 2.2934, 0.2191, 3.0004, 0.7536,
        0.3332, 0.1437, 0.2,
    ]

    public static let decay = -0.5
    public static let factor = 19.0 / 81.0
    public static let targetRetention = 0.9
    public static let minIntervalDays = 1
    public static let maxIntervalDays = 36500
    public static let dayMs: Int64 = 86_400_000

    public static func round6(_ x: Double) -> Double { (x * 1_000_000 + 0.5).rounded(.down) / 1_000_000 }
    public static func clamp(_ x: Double, _ lo: Double, _ hi: Double) -> Double { min(max(x, lo), hi) }

    public static func retrievability(elapsedDays: Double, stability: Double) -> Double {
        guard elapsedDays > 0, stability > 0 else { return 1 }
        return pow(1 + factor * elapsedDays / stability, decay)
    }

    public static func initialDifficulty(_ grade: Int) -> Double {
        clamp(w[4] - exp(w[5] * Double(grade - 1)) + 1, 1, 10)
    }

    public static func intervalDays(stability: Double) -> Int {
        let raw = stability / factor * (pow(targetRetention, 1 / decay) - 1)
        let rounded = Int((raw + 0.5).rounded(.down))
        return min(max(rounded, minIntervalDays), maxIntervalDays)
    }

    /// Advance one card by one graded review.
    public static func review(_ card: SrsState, grade: Grade, nowMs: Int64) -> SrsState {
        let g = grade.rawValue
        var next = card
        next.lastReview = nowMs

        if card.isNew {
            let s = w[g - 1]
            next.stability = round6(s)
            next.difficulty = round6(initialDifficulty(g))
            next.reps = 1
            next.lapses = 0
            next.stateCode = g == 1 ? SrsCardState.learning.rawValue : SrsCardState.review.rawValue
            next.scheduledDays = g == 1 ? 0 : intervalDays(stability: s)
            return next
        }

        let elapsed = card.lastReview.map { Double(nowMs - $0) / Double(dayMs) } ?? 0
        let r = retrievability(elapsedDays: elapsed, stability: card.stability)
        let dNew = round6(clamp(w[7] * initialDifficulty(4) + (1 - w[7]) * (card.difficulty - w[6] * Double(g - 3)), 1, 10))

        if g == 1 {
            let sNew = round6(w[11] * pow(dNew, -w[12]) * (pow(card.stability + 1, w[13]) - 1) * exp(w[14] * (1 - r)))
            next.stability = sNew
            next.difficulty = dNew
            next.reps = card.reps + 1
            next.lapses = card.lapses + 1
            next.stateCode = SrsCardState.relearning.rawValue
            next.scheduledDays = 1
            return next
        }

        let hard = g == 2 ? w[15] : 1
        let easy = g == 4 ? w[16] : 1
        let sNew = round6(card.stability * (1 + exp(w[8]) * (11 - dNew) * pow(card.stability, -w[9]) *
            (exp(w[10] * (1 - r)) - 1) * hard * easy))
        next.stability = sNew
        next.difficulty = dNew
        next.reps = card.reps + 1
        next.stateCode = SrsCardState.review.rawValue
        next.scheduledDays = intervalDays(stability: sNew)
        return next
    }

    public static func dueAtMs(_ card: SrsState, nowMs: Int64) -> Int64 {
        (card.lastReview ?? nowMs) + Int64(card.scheduledDays) * dayMs
    }

    public static func isDue(_ card: SrsState, nowMs: Int64) -> Bool { dueAtMs(card, nowMs: nowMs) <= nowMs }

    /// Review queue: due first, then soonest, then id — a stable order across launches.
    public static func dueQueue(_ cards: [(id: String, state: SrsState)], nowMs: Int64) -> [String] {
        cards.filter { isDue($0.state, nowMs: nowMs) }
            .sorted { lhs, rhs in
                let l = dueAtMs(lhs.state, nowMs: nowMs), r = dueAtMs(rhs.state, nowMs: nowMs)
                return l == r ? lhs.id < rhs.id : l < r
            }
            .map(\.id)
    }
}
