import { FieldValue } from "firebase-admin/firestore";
import { db } from "./guards.js";
import { LIMITS } from "./config.js";
import { AgniError } from "./types.js";

const utcDay = (now = new Date()) => now.toISOString().slice(0, 10);

export interface QuotaResult {
  allowed: boolean;
  remaining: number;
  limit: number;
}

/**
 * Per-learner daily AI quota, stored server-side so a reinstalled client cannot
 * reset it. Also enforces a short cooldown to stop request floods.
 */
export async function consumeAiQuota(uid: string, limit = LIMITS.defaultDailyAiBudget): Promise<QuotaResult> {
  const ref = db().collection("quotas").doc(`${uid}_${utcDay()}`);
  const result = await db().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const data = snapshot.data() as { count?: number; lastAt?: number } | undefined;
    const count = data?.count ?? 0;
    const lastAt = data?.lastAt ?? 0;
    const now = Date.now();

    if (now - lastAt < LIMITS.aiCooldownSeconds * 1000) {
      return { allowed: false, remaining: Math.max(limit - count, 0), limit };
    }
    if (count >= limit) {
      return { allowed: false, remaining: 0, limit };
    }
    tx.set(
      ref,
      { count: FieldValue.increment(1), lastAt: now, uid, day: utcDay() },
      { merge: true },
    );
    return { allowed: true, remaining: limit - count - 1, limit };
  });
  return result;
}

/** Rejects more than `max` writes per minute for one learner. */
export async function enforceWriteRate(uid: string, max = 120): Promise<void> {
  const ref = db().collection("ratelimits").doc(`${uid}_${Math.floor(Date.now() / 60000)}`);
  const count = await db().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const current = (snapshot.data()?.count as number | undefined) ?? 0;
    tx.set(ref, { count: FieldValue.increment(1), uid }, { merge: true });
    return current + 1;
  });
  if (count > max) {
    throw new AgniError("rate_limited", "Too many writes. Try again in a minute.", "resource-exhausted");
  }
}
