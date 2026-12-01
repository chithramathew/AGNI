import Foundation

/// Quiz marking, +3 / −1 / 0 (docs/ALGORITHMS.md §A2). Runs fully offline.
public enum Grading {
    public static let marksCorrect = 3
    public static let marksWrong = -1
    public static let passRatio = 0.6

    public static func grade(questions: [QuizQuestion], selected: [Int?]) -> QuizResult {
        var answers: [QuizAnswer] = []
        var score = 0, total = 0, correct = 0, wrong = 0, skipped = 0

        for (index, question) in questions.enumerated() {
            total += question.marks
            let choice = index < selected.count ? selected[index] : nil
            guard let choice, choice >= 0 else {
                skipped += 1
                answers.append(QuizAnswer(questionId: question.id, selected: nil, correct: false))
                continue
            }
            let isCorrect = choice == question.correctIndex
            if isCorrect {
                correct += 1
                score += question.marks
            } else {
                wrong += 1
                score -= question.negativeMarks
            }
            answers.append(QuizAnswer(questionId: question.id, selected: choice, correct: isCorrect))
        }

        let passed = !questions.isEmpty && Double(correct) / Double(questions.count) >= passRatio
        return QuizResult(score: score, totalMarks: total, correctCount: correct, wrongCount: wrong,
                          skippedCount: skipped, passed: passed, answers: answers)
    }

    public static func reviewNote(questions: [QuizQuestion], result: QuizResult) -> String {
        var text = "Scored \(result.score)/\(result.totalMarks) — \(result.correctCount) correct, " +
            "\(result.wrongCount) wrong, \(result.skippedCount) skipped."
        for answer in result.answers.filter({ !$0.correct }).prefix(3) {
            guard let q = questions.first(where: { $0.id == answer.questionId }) else { continue }
            text += "\n• \(q.prompt)\n  → \(q.explanation)"
        }
        return text
    }
}
