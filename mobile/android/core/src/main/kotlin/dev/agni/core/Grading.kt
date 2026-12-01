package dev.agni.core

/** One quiz question as it exists in the offline curriculum bundle. */
public data class Question(
    public val id: String,
    public val prompt: String,
    public val options: List<String>,
    public val correctIndex: Int,
    public val explanation: String,
    public val marks: Int = Grading.MARKS_CORRECT,
    public val negativeMarks: Int = 1,
)

/** Quiz marking, +3 / −1 / 0 (docs/ALGORITHMS.md §A2). Runs fully offline. */
public object Grading {
    public const val MARKS_CORRECT: Int = 3
    public const val MARKS_WRONG: Int = -1
    public const val PASS_RATIO: Double = 0.6

    public fun grade(questions: List<Question>, selected: List<Int?>): QuizResult {
        val answers = ArrayList<QuizAnswer>(questions.size)
        var score = 0
        var total = 0
        var correct = 0
        var wrong = 0
        var skipped = 0

        questions.forEachIndexed { index, question ->
            total += question.marks
            val choice = selected.getOrNull(index)
            if (choice == null || choice < 0) {
                skipped += 1
                answers += QuizAnswer(questionId = question.id, selected = null, correct = false)
                return@forEachIndexed
            }
            val isCorrect = choice == question.correctIndex
            if (isCorrect) {
                correct += 1
                score += question.marks
            } else {
                wrong += 1
                score -= question.negativeMarks
            }
            answers += QuizAnswer(questionId = question.id, selected = choice, correct = isCorrect)
        }

        val passed = questions.isNotEmpty() && correct.toDouble() / questions.size >= PASS_RATIO
        return QuizResult(
            score = score, totalMarks = total, correctCount = correct, wrongCount = wrong,
            skippedCount = skipped, passed = passed, answers = answers,
        )
    }

    /** Explanation shown after marking; never hidden behind a paywall or network. */
    public fun reviewNote(questions: List<Question>, result: QuizResult): String = buildString {
        append("Scored ${result.score}/${result.totalMarks} — ${result.correctCount} correct, ")
        append("${result.wrongCount} wrong, ${result.skippedCount} skipped.")
        result.answers.filterNot { it.correct }.take(3).forEach { answer ->
            val q = questions.firstOrNull { it.id == answer.questionId } ?: return@forEach
            append("\n• ${q.prompt}\n  → ${q.explanation}")
        }
    }
}
