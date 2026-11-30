// AGNI — spaced repetition via ts-fsrs (FSRS-6).
//
// Ported from the "agni ai tutor" build. ts-fsrs is the reference TypeScript
// implementation of the FSRS scheduler (MIT, ~306k weekly npm downloads —
// github.com/open-spaced-repetition/ts-fsrs, cloned into sources/cloned/ts-fsrs).
// It runs entirely client-side so flashcard reviews work offline — a natural
// fit for AGNI's on-device/offline story.
//
// Card generation (creating fronts/backs from a topic or lesson) uses the
// hybrid AI model; scheduling never needs the network.

import { fsrs, createEmptyCard, Rating, State, type Card } from "ts-fsrs";

export { Rating, State };
export type { Card };

export type Grade = Rating; // Again=1, Hard=2, Good=3, Easy=4

/** Stored card state (mirrors the Prisma Card row + local CardDoc, FSRS fields). */
export interface StoredCard {
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: number;
  scheduledDays: number;
  dueAt: string; // ISO
  lastReview: string | null;
}

const scheduler = fsrs();

/** Build a ts-fsrs Card from stored DB fields. */
export function toCard(s: StoredCard): Card {
  return {
    due: new Date(s.dueAt),
    stability: s.stability,
    difficulty: s.difficulty,
    learning_steps: 0,
    scheduled_days: s.scheduledDays,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as State,
    last_review: s.lastReview ? new Date(s.lastReview) : undefined,
  };
}

/** A brand-new card's initial FSRS state (due now). */
export function freshCardState(now = new Date()): StoredCard {
  const c = createEmptyCard(now);
  return {
    stability: c.stability,
    difficulty: c.difficulty,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as number,
    scheduledDays: c.scheduled_days,
    dueAt: (c.due as Date).toISOString(),
    lastReview: c.last_review ? c.last_review.toISOString() : null,
  };
}

/** Apply one FSRS review and return the next scheduled state. */
export function reviewCard(prev: StoredCard, grade: Grade, now = new Date()): StoredCard {
  const preview = scheduler.repeat(toCard(prev), now);
  const c = preview[grade].card;
  return {
    stability: c.stability,
    difficulty: c.difficulty,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as number,
    scheduledDays: c.scheduled_days,
    dueAt: (c.due as Date).toISOString(),
    lastReview: c.last_review ? c.last_review.toISOString() : null,
  };
}

/** Preview all four grade outcomes ("if you rate X, next due is Y"). */
export function previewGrades(prev: StoredCard, now = new Date()) {
  const preview = scheduler.repeat(toCard(prev), now);
  const out: Array<{ grade: Grade; dueAt: string; intervalDays: number }> = [];
  for (const grade of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]) {
    const c = preview[grade].card;
    out.push({
      grade,
      dueAt: (c.due as Date).toISOString(),
      intervalDays: c.scheduled_days,
    });
  }
  return out;
}

/** Is a card due for review now (or overdue)? */
export function isDue(dueAt: string, now = new Date()): boolean {
  return new Date(dueAt).getTime() <= now.getTime();
}

/** Human-readable interval label. */
export function intervalLabel(days: number): string {
  if (days <= 0) return "today";
  if (days < 1) return "<1 day";
  if (days === 1) return "tomorrow";
  if (days < 7) return `${Math.round(days)} days`;
  if (days < 30) return `${Math.round(days / 7)} weeks`;
  if (days < 365) return `${Math.round(days / 30)} months`;
  return `${Math.round(days / 365)} years`;
}

/** State label for display. */
export function stateLabel(state: number): string {
  return ["New", "Learning", "Review", "Relearning"][state] ?? "Review";
}
