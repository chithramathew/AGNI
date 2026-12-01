// Quiz marking, +3 / -1 / 0. Mirrors §A2.
export const MARKS_CORRECT = 3, MARKS_WRONG = -1, PASS_RATIO = 0.6;

export function gradeQuiz(questions, selected) {
  const answers = [];
  let score = 0, total = 0, correct = 0, wrong = 0, skipped = 0;
  questions.forEach((q, i) => {
    total += Number(q.marks ?? MARKS_CORRECT);
    const sel = i < selected.length ? selected[i] : null;
    if (sel === null || sel === undefined || sel < 0) {
      skipped += 1;
      answers.push({ questionId: q.id, selected: null, correct: false });
      return;
    }
    const ok = Number(sel) === Number(q.correctIndex);
    if (ok) { correct += 1; score += Number(q.marks ?? MARKS_CORRECT); }
    else { wrong += 1; score -= Number(q.negativeMarks ?? 1); }
    answers.push({ questionId: q.id, selected: Number(sel), correct: ok });
  });
  const n = questions.length;
  return { score, totalMarks: total, correctCount: correct, wrongCount: wrong,
    skippedCount: skipped, passed: n > 0 && correct / n >= PASS_RATIO, answers };
}

/** Namespace mirror of the Kotlin `Grading` object and Swift `Grading` enum. */
export const Grading = { MARKS_CORRECT, MARKS_WRONG, PASS_RATIO, gradeQuiz };
