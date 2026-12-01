// Outbox retry policy. Mirrors §A4.
export const MAX_TRIES = 8, MAX_DELAY_S = 600;
export const backoffSeconds = (tries) => (tries <= 0 ? 0 : Math.min(20 * Math.pow(2, tries - 1), MAX_DELAY_S));
export const nextAttemptAt = (tries, nowMs) => {
  const delaySeconds = backoffSeconds(tries);
  return { delaySeconds, nextAttemptAt: nowMs + delaySeconds * 1000, dead: tries >= MAX_TRIES };
};
export const isReady = (op, nowMs) => !op.dead && Number(op.nextAttemptAt ?? 0) <= nowMs;
export const afterFailure = (op, nowMs) => {
  const tries = Number(op.tries ?? 0) + 1;
  const { nextAttemptAt: at, dead } = nextAttemptAt(tries, nowMs);
  return { ...op, tries, nextAttemptAt: at, dead };
};
export const manualRetry = (op) => ({ ...op, tries: 0, dead: false, nextAttemptAt: 0 });

/** Namespace mirror of the Kotlin `OutboxPolicy` object and Swift `OutboxPolicy` enum. */
export const OutboxPolicy = {
  MAX_TRIES, MAX_DELAY_S, backoffSeconds, nextAttemptAt, isReady, afterFailure, manualRetry,
};
