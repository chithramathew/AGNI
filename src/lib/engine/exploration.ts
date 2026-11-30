// AGNI — Exploration engine.
//
// The answer-classification architecture:
// each interaction id registers a set of rule evaluators; a submitted answer is
// classified by testing each answer group's rules in order (first match wins)
// and falling back to the default outcome — exactly the semantics of
// domain/src/main/java/.../exploration/AnswerClassificationController.kt plus
// the Dagger multibindings of classify/rules/*.kt, collapsed into one registry.
//
// Also ports HelpIndex semantics: hints are revealed one at a time and the
// solution only unlocks after every hint has been shown.

import {
  AnswerGroup,
  ExplorationDoc,
  ExplorationOutcome,
  ExplorationPlayDoc,
  RuleSpec,
  StateNode,
} from "@/lib/types";

// ─── Interaction answers (typed per interaction id) ────────────────────────

export type SubmittedAnswer =
  | { kind: "Continue" }
  | { kind: "MultipleChoiceInput"; index: number }
  | { kind: "TextInput"; text: string }
  | { kind: "NumericInput"; value: number }
  | { kind: "FractionInput"; num: number; den: number };

/** Human-readable rendering of an answer for the response log. */
export function describeAnswer(a: SubmittedAnswer, choices?: string[]): string {
  switch (a.kind) {
    case "Continue":
      return "Continue";
    case "MultipleChoiceInput":
      return choices?.[a.index] ?? `Option ${a.index + 1}`;
    case "TextInput":
      return a.text;
    case "NumericInput":
      return String(a.value);
    case "FractionInput":
      return `${a.num}/${a.den}`;
  }
}

// ─── Rule evaluators (the ported classifier registry) ──────────────────────

type RuleFn = (answer: SubmittedAnswer, input: unknown) => boolean;

const TOL = 1e-9;

function num(input: unknown): number {
  return typeof input === "number" ? input : Number(input);
}

const REGISTRY: Record<string, Partial<Record<string, RuleFn>>> = {
  Continue: {
    // Continue accepts anything (button press).
    Equals: () => true,
  },
  MultipleChoiceInput: {
    Equals: (a, input) => a.kind === "MultipleChoiceInput" && a.index === num(input),
  },
  TextInput: {
    Equals: (a, input) =>
      a.kind === "TextInput" &&
      typeof input === "string" &&
      a.text.trim().toLowerCase() === input.trim().toLowerCase(),
    Contains: (a, input) =>
      a.kind === "TextInput" &&
      typeof input === "string" &&
      a.text.trim().toLowerCase().includes(input.trim().toLowerCase()),
  },
  NumericInput: {
    Equals: (a, input) => a.kind === "NumericInput" && Math.abs(a.value - num(input)) < TOL,
    IsAtLeast: (a, input) => a.kind === "NumericInput" && a.value >= num(input) - TOL,
    IsAtMost: (a, input) => a.kind === "NumericInput" && a.value <= num(input) + TOL,
    IsGreaterThan: (a, input) => a.kind === "NumericInput" && a.value > num(input) + TOL,
    IsLessThan: (a, input) => a.kind === "NumericInput" && a.value < num(input) - TOL,
  },
  FractionInput: {
    // "IsEquivalentTo" ignores form (2/4 ≡ 1/2); "IsExactlyEqualTo" checks form.
    IsEquivalentTo: (a, input) => {
      if (a.kind !== "FractionInput" || a.den === 0) return false;
      const t = input as { num?: number; den?: number };
      const tn = t?.num ?? num(t);
      const td = t?.den ?? 1;
      if (td === 0) return false;
      return Math.abs(a.num * td - tn * a.den) < TOL;
    },
    IsExactlyEqualTo: (a, input) => {
      if (a.kind !== "FractionInput") return false;
      const t = input as { num?: number; den?: number };
      return a.num === (t?.num ?? num(t)) && a.den === (t?.den ?? 1);
    },
  },
};

/**
 * Classify an answer against a state's interaction.
 * Answer groups are tried in authored order (first group whose
 * ANY rule matches wins); if none match, the default outcome applies.
 */
export function classify(
  state: StateNode,
  answer: SubmittedAnswer,
): { group: AnswerGroup | null; outcome: ExplorationOutcome } {
  const evaluators = REGISTRY[state.interaction.id] ?? {};
  for (const group of state.interaction.answerGroups) {
    for (const rule of group.rules) {
      const fn = evaluators[rule.ruleType];
      if (fn && fn(answer, rule.input)) {
        return { group, outcome: group.outcome };
      }
    }
  }
  return { group: null, outcome: state.interaction.defaultOutcome };
}

// ─── Exploration session (port of EphemeralState + ExplorationCheckpoint) ──

export function countCheckpoints(doc: ExplorationDoc): number {
  return Object.values(doc.states).filter((s) => s.isCheckpoint).length;
}

export function newPlay(lessonId: string, doc: ExplorationDoc): ExplorationPlayDoc {
  return {
    id: lessonId,
    lessonId,
    stateName: doc.initState,
    answers: [],
    nextHint: 0,
    solutionShown: false,
    checkpointsTotal: countCheckpoints(doc),
    checkpointsDone: 0,
    finished: false,
    updatedAt: Date.now(),
  };
}

/** Advance the session: record the exchange and move if the outcome says so. */
export function applyAnswer(
  play: ExplorationPlayDoc,
  doc: ExplorationDoc,
  answer: SubmittedAnswer,
): { play: ExplorationPlayDoc; outcome: ExplorationOutcome; moved: boolean } {
  const state = doc.states[play.stateName];
  if (!state) throw new Error(`Unknown state: ${play.stateName}`);
  const { group, outcome } = classify(state, answer);

  const entry = {
    state: state.name,
    answer: describeAnswer(answer, state.interaction.choices),
    feedback: outcome.feedback,
    correct: outcome.correct,
    misconception: group?.misconception,
  };
  const next: ExplorationPlayDoc = {
    ...play,
    answers: [...play.answers, entry],
    updatedAt: Date.now(),
  };

  // Checkpoint bookkeeping: a checkpoint is passed when the learner leaves it
  // via a correct outcome (or any outcome that moves forward — here: correct).
  if (state.isCheckpoint && outcome.correct) {
    next.checkpointsDone = Math.min(next.checkpointsTotal, play.checkpointsDone + 1);
  }

  let moved = false;
  if (outcome.dest === "END") {
    next.finished = true;
    next.stateName = state.name; // stay for the final card
    moved = true;
  } else if (outcome.dest && doc.states[outcome.dest] && outcome.dest !== state.name) {
    next.stateName = outcome.dest;
    moved = true;
  }
  // Reset help index when moving to a new card (per-state hints).
  if (moved && !next.finished) {
    next.nextHint = 0;
    next.solutionShown = false;
  }
  return { play: next, outcome, moved };
}

/** Reveal the next hint (HelpIndex port). Returns null when exhausted. */
export function revealHint(
  play: ExplorationPlayDoc,
  doc: ExplorationDoc,
): { play: ExplorationPlayDoc; hint: string | null } {
  const state = doc.states[play.stateName];
  if (!state || play.nextHint >= state.interaction.hints.length) return { play, hint: null };
  const hint = state.interaction.hints[play.nextHint].content;
  return { play: { ...play, nextHint: play.nextHint + 1, updatedAt: Date.now() }, hint };
}

/**
 * Reveal the solution — unlocked only after all hints are shown
 * (`everythingRevealed`). We keep that contract but expose it clearly.
 */
export function canRevealSolution(play: ExplorationPlayDoc, doc: ExplorationDoc): boolean {
  const state = doc.states[play.stateName];
  if (!state?.interaction.solution) return false;
  return play.nextHint >= state.interaction.hints.length;
}

export function revealSolution(play: ExplorationPlayDoc): ExplorationPlayDoc {
  return { ...play, solutionShown: true, updatedAt: Date.now() };
}

/** Answers belonging to the CURRENT card only (previous responses stack). */
export function answersForCurrentCard(play: ExplorationPlayDoc): ExplorationPlayDoc["answers"] {
  const current: ExplorationPlayDoc["answers"] = [];
  for (let i = play.answers.length - 1; i >= 0; i--) {
    const a = play.answers[i];
    if (a.state === play.stateName) current.unshift(a);
    else break;
  }
  return current;
}

/** Lesson progress % for the chapter/course roll-ups (checkpoint based). */
export function explorationProgressPct(play: ExplorationPlayDoc): number {
  if (play.finished) return 100;
  if (play.checkpointsTotal === 0) return 0;
  return Math.round((play.checkpointsDone / play.checkpointsTotal) * 100);
}

// re-export for callers that build rule specs
export type { RuleSpec };
