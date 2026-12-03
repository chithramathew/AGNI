/** Shared, atomic per-user rate limits with a bounded process-local fallback. */
import { db } from "@/lib/db";

export interface RateLimitOptions {
  windowMs?: number;
  max?: number;
  limit?: number;
}

export interface RateLimitResult {
  ok: boolean;
  allowed: boolean;
  success: boolean;
  remaining: number;
  resetAt: number;
  retryAfterMs: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryFallback = new Map<string, MemoryBucket>();
const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX = 20;
const MAX_MEMORY_BUCKETS = 10_000;

function result(count: number, max: number, resetAt: number, now: number): RateLimitResult {
  const allowed = count <= max;
  return {
    ok: allowed,
    allowed,
    success: allowed,
    remaining: Math.max(0, max - count),
    resetAt,
    retryAfterMs: allowed ? 0 : Math.max(0, resetAt - now),
  };
}

function checkMemory(bucketKey: string, max: number, resetAt: number, now: number): RateLimitResult {
  let bucket = memoryFallback.get(bucketKey);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 1, resetAt };
    memoryFallback.set(bucketKey, bucket);
  } else {
    bucket.count += 1;
  }

  if (memoryFallback.size > MAX_MEMORY_BUCKETS) {
    for (const [key, value] of memoryFallback) {
      if (value.resetAt <= now || memoryFallback.size > MAX_MEMORY_BUCKETS) memoryFallback.delete(key);
      if (memoryFallback.size <= MAX_MEMORY_BUCKETS * 0.8) break;
    }
  }
  return result(bucket.count, max, bucket.resetAt, now);
}

/**
 * In the normal path Prisma performs a database-native atomic upsert, so
 * separate Node workers share the same counter. If the table/database is not
 * ready, requests remain available with a per-process memory fallback.
 */
export async function checkRateLimit(
  key: string,
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = Math.max(1_000, options.windowMs ?? DEFAULT_WINDOW_MS);
  const max = Math.max(1, Math.floor(options.max ?? options.limit ?? DEFAULT_MAX));
  const windowBucket = Math.floor(now / windowMs);
  const resetAt = (windowBucket + 1) * windowMs;
  const bucketKey = `${key}:${windowBucket}`;

  try {
    const bucket = await db.rateLimitBucket.upsert({
      where: { bucketKey },
      create: { bucketKey, count: 1, expiresAt: new Date(resetAt) },
      update: { count: { increment: 1 }, expiresAt: new Date(resetAt) },
      select: { count: true },
    });

    if (Math.random() < 0.02) {
      // Cleanup is opportunistic and must not change the request decision.
      void db.rateLimitBucket.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }).catch(() => undefined);
    }
    return result(bucket.count, max, resetAt, now);
  } catch {
    return checkMemory(bucketKey, max, resetAt, now);
  }
}

/** Existing route-facing API retained for compatibility. */
export const rateLimit = checkRateLimit;

export function createRateLimiter(defaultOptions: RateLimitOptions) {
  return (key: string, overrideOptions: RateLimitOptions = {}) =>
    checkRateLimit(key, { ...defaultOptions, ...overrideOptions });
}
