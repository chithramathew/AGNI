// XP, level and streak rules. Mirrors §A3.
export const XP_TABLE = {
  lesson_first: { amount: 10, cap: null },
  lesson_repeat: { amount: 2, cap: 20 },
  quiz_passed: { amount: 20, cap: 60 },
  quiz_perfect_bonus: { amount: 15, cap: 45 },
  flashcard_per5: { amount: 1, cap: 15 },
  note_created: { amount: 3, cap: 20 },
  tutor_question: { amount: 2, cap: 10 },
  doubt_accepted: { amount: 15, cap: 45 },
  streak_day: { amount: 1, cap: 10 },
};

export const levelFor = (xp) => Math.floor(Math.sqrt(Math.max(xp, 0) / 100)) + 1;
export const xpForLevel = (level) => 100 * Math.pow(level - 1, 2);

export function awardXp(event, earnedToday, opts = {}) {
  const { repeat = false, streak = 0, perfect = false } = opts;
  let key, amount, cap;
  switch (event) {
    case 'lesson_completed':
      key = repeat ? 'lesson_repeat' : 'lesson_first';
      ({ amount, cap } = XP_TABLE[key]); break;
    case 'quiz_completed':
      key = 'quiz_passed';
      amount = perfect ? XP_TABLE.quiz_passed.amount + XP_TABLE.quiz_perfect_bonus.amount : XP_TABLE.quiz_passed.amount;
      cap = XP_TABLE.quiz_passed.cap; break;
    case 'flashcards_reviewed':
      key = 'flashcard_per5'; amount = 1; cap = XP_TABLE.flashcard_per5.cap; break;
    case 'note_created': key = 'note_created'; ({ amount, cap } = XP_TABLE[key]); break;
    case 'tutor_question': key = 'tutor_question'; ({ amount, cap } = XP_TABLE[key]); break;
    case 'doubt_accepted': key = 'doubt_accepted'; ({ amount, cap } = XP_TABLE[key]); break;
    case 'streak_day': key = 'streak_day'; amount = Math.min(streak, 10); cap = 10; break;
    default: throw new Error(`unknown xp event ${event}`);
  }
  if (cap === null) return { awarded: amount, capped: false, cap: null, key };
  const awarded = Math.min(amount, Math.max(cap - earnedToday, 0));
  return { awarded, capped: awarded < amount, cap, key };
}

const dayNumber = (isoDate) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};

export function updateStreak(lastActive, today, streak) {
  if (lastActive === today) return { streak, changed: false, reset: false };
  if (lastActive == null) return { streak: 1, changed: true, reset: true };
  const gap = dayNumber(today) - dayNumber(lastActive);
  if (gap === 1) return { streak: streak + 1, changed: true, reset: false };
  return { streak: 1, changed: true, reset: true };
}

/** Namespace mirror of the Kotlin `Xp` object and Swift `Xp` enum. */
export const progressToNextLevel = (xp) => {
  const level = levelFor(xp);
  const floorXp = xpForLevel(level);
  const nextXp = xpForLevel(level + 1);
  const span = nextXp - floorXp;
  return span <= 0 ? 0 : (xp - floorXp) / span;
};

// Named wrappers, mirroring the Kotlin/Swift API so a reader moving between
// platforms sees the same verbs.
export const awardLesson = (earnedToday, repeat) => awardXp('lesson_completed', earnedToday, { repeat });
export const awardQuiz = (earnedToday, perfect) => awardXp('quiz_completed', earnedToday, { perfect });
export const awardNote = (earnedToday) => awardXp('note_created', earnedToday);
export const awardTutor = (earnedToday) => awardXp('tutor_question', earnedToday);
export const awardDoubtAccepted = (earnedToday) => awardXp('doubt_accepted', earnedToday);
export const awardStreakDay = (earnedToday, streak) => awardXp('streak_day', earnedToday, { streak });
export const awardFlashcards = (earnedToday, cardsReviewed) => {
  const earned = Math.floor(cardsReviewed / 5);
  const cap = XP_TABLE.flashcard_per5.cap;
  const awarded = Math.min(earned, Math.max(cap - earnedToday, 0));
  return { awarded, capped: awarded < earned, cap, key: 'flashcard_per5' };
};

/** Namespace mirror of the Kotlin `Xp` object and Swift `Xp` enum. */
export const Xp = {
  XP_TABLE, levelFor, xpForLevel, progressToNextLevel, awardXp, updateStreak,
  awardLesson, awardQuiz, awardNote, awardTutor, awardDoubtAccepted, awardStreakDay, awardFlashcards,
};
