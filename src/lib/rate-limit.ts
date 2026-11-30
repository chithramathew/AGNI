/**
 * AGNI — minimal in-memory rate limiter for the cloud fallback endpoints.
 *
 * The primary AI path runs client-side via Firebase AI Logic (App Check
 * enforced by Firebase). These /api/ai/* routes are only the cloud-fallback demo
 * fallback, used when Firebase isn't configured. They are rate-limited per
 * user (or per IP for anonymous) to prevent abuse.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 60_000; // 1 minute
const MAX_PER_WINDOW = 20; // 20 AI calls/min/user

const buckets = new Map<string, Bucket>();

export function rateLimit(key: string): { ok: boolean; retryAfterMs: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true, retryAfterMs: 0 };
  }
  if (b.count >= MAX_PER_WINDOW) {
    return { ok: false, retryAfterMs: b.resetAt - now };
  }
  b.count += 1;
  return { ok: true, retryAfterMs: 0 };
}
