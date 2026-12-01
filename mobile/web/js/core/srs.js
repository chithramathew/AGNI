// AGNI-SRS v1 — FSRS-6 core equations. Mirrors docs/ALGORITHMS.md §A1.
export const W = [0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966, 0.0069, 1.5261,
  0.112, 1.0178, 1.849, 0.1133, 0.3127, 2.2934, 0.2191, 3.0004, 0.7536, 0.3332, 0.1437, 0.2];
export const DECAY = -0.5, FACTOR = 19 / 81, R_TARGET = 0.9;
export const MIN_INTERVAL_DAYS = 1, MAX_INTERVAL_DAYS = 36500, DAY_MS = 86400000;
export const STATE = { NEW: 0, LEARNING: 1, REVIEW: 2, RELEARNING: 3 };
export const GRADE = { AGAIN: 1, HARD: 2, GOOD: 3, EASY: 4 };

export const round6 = (x) => Math.floor(x * 1e6 + 0.5) / 1e6;
export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const roundHalfUp = (x) => Math.floor(x + 0.5);

export const newSrsState = () => ({
  stability: 0, difficulty: 0, reps: 0, lapses: 0,
  state: STATE.NEW, scheduledDays: 0, lastReview: null,
});

export function retrievability(elapsedDays, stability) {
  if (elapsedDays <= 0 || stability <= 0) return 1;
  return Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);
}

export const initialDifficulty = (grade) => clamp(W[4] - Math.exp(W[5] * (grade - 1)) + 1, 1, 10);

export function intervalDays(stability) {
  const raw = (stability / FACTOR) * (Math.pow(R_TARGET, 1 / DECAY) - 1);
  return Math.trunc(clamp(roundHalfUp(raw), MIN_INTERVAL_DAYS, MAX_INTERVAL_DAYS));
}

export function review(card, grade, nowMs) {
  if (!(grade >= 1 && grade <= 4)) throw new Error('grade must be 1..4');
  const s = Number(card.stability), d = Number(card.difficulty);
  const reps = Number(card.reps), lapses = Number(card.lapses), state = Number(card.state);
  const last = card.lastReview ?? null;

  if (state === STATE.NEW || reps === 0) {
    const sNew = W[grade - 1], dNew = initialDifficulty(grade);
    return {
      stability: round6(sNew), difficulty: round6(dNew), reps: 1, lapses: 0,
      state: grade === GRADE.AGAIN ? STATE.LEARNING : STATE.REVIEW,
      scheduledDays: grade === GRADE.AGAIN ? 0 : intervalDays(sNew),
      lastReview: nowMs,
    };
  }

  const elapsed = last == null ? 0 : (nowMs - Number(last)) / DAY_MS;
  const r = retrievability(elapsed, s);
  const dNew = round6(clamp(W[7] * initialDifficulty(4) + (1 - W[7]) * (d - W[6] * (grade - 3)), 1, 10));

  if (grade === GRADE.AGAIN) {
    const sNew = round6(W[11] * Math.pow(dNew, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
    return { stability: sNew, difficulty: dNew, reps: reps + 1, lapses: lapses + 1,
      state: STATE.RELEARNING, scheduledDays: 1, lastReview: nowMs };
  }
  const hard = grade === GRADE.HARD ? W[15] : 1;
  const easy = grade === GRADE.EASY ? W[16] : 1;
  const sNew = round6(s * (1 + Math.exp(W[8]) * (11 - dNew) * Math.pow(s, -W[9]) *
    (Math.exp(W[10] * (1 - r)) - 1) * hard * easy));
  return { stability: sNew, difficulty: dNew, reps: reps + 1, lapses,
    state: STATE.REVIEW, scheduledDays: intervalDays(sNew), lastReview: nowMs };
}

export const dueAt = (card, nowMs) => nowMs + Number(card.scheduledDays) * DAY_MS;
export const isDue = (card, nowMs) => dueAt(card, card.lastReview ?? nowMs) <= nowMs;

/** Namespace mirror of the Kotlin `Srs` object and Swift `Srs` enum. */
export const Srs = {
  W, DECAY, FACTOR, R_TARGET, MIN_INTERVAL_DAYS, MAX_INTERVAL_DAYS, DAY_MS,
  STATE, GRADE, round6, clamp, retrievability, initialDifficulty, intervalDays,
  review, newSrsState, dueAt, isDue,
};
