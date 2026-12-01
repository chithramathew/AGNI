/** Region, limits and tunables. One place, so a limit change is a one-line diff. */
export const REGION = "asia-south1";

export const LIMITS = {
  /** Documents per syncPush batch. */
  maxOpsPerBatch: 50,
  /** Serialised payload ceiling per operation (bytes). */
  maxPayloadBytes: 64 * 1024,
  /** Serialised batch ceiling (bytes). */
  maxBatchBytes: 512 * 1024,
  /** Documents per syncPull page. */
  maxPullDocs: 200,
  /** AI calls per learner per UTC day (overridable by Remote Config). */
  defaultDailyAiBudget: 40,
  /** Prompt characters accepted by aiTutor. */
  maxPromptChars: 4000,
  /** Minimum seconds between AI calls, per learner. */
  aiCooldownSeconds: 2,
  /** Cloud AI model. */
  model: "gemini-3.8-flash",
} as const;

/** Collections a client is allowed to write. Anything else is rejected. */
export const WRITABLE_COLLECTIONS = [
  "progress",
  "attempts",
  "notes",
  "decks",
  "cards",
  "tutorMessages",
  "sessions",
  "consents",
] as const;

export type WritableCollection = (typeof WRITABLE_COLLECTIONS)[number];
