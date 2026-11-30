/**
 * AGNI — signed session cookies with explicit expiration and fail-closed persistent revocation.
 */

import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";

const EPHEMERAL_DEV_SECRET =
  process.env.NODE_ENV === "production" ? "" : randomBytes(32).toString("hex");

const KNOWN_PLACEHOLDERS = new Set([
  "agni-dev-session-secret-DO-NOT-USE-IN-PRODUCTION",
  "changeme",
  "secret",
  "replace-me",
]);

function getSecret(): string | null {
  const configured = process.env.AGNI_SESSION_SECRET || process.env.AUTH_SECRET;
  if (
    configured &&
    configured.length >= 32 &&
    !KNOWN_PLACEHOLDERS.has(configured)
  ) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") return null;
  return EPHEMERAL_DEV_SECRET;
}

export const COOKIE_NAME = "agni-session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const revokedJtis = new Map<string, number>();

function pruneRevoked() {
  const t = Date.now();
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= t) revokedJtis.delete(jti);
  }
}

export function signUid(uid: string): string {
  const secret = getSecret();
  if (!secret) {
    throw new Error("AGNI_SESSION_SECRET (>= 32 chars) must be configured in production.");
  }
  const exp = Date.now() + SESSION_TTL_MS;
  const jti = randomBytes(8).toString("hex");
  const payload = `${uid}.${exp}.${jti}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifySignatureAndExpiry(raw: string | null | undefined): { uid: string; jti: string } | null {
  if (!raw) return null;
  const secret = getSecret();
  if (!secret) return null;

  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [uid, expStr, jti, sig] = parts;
  if (!uid || !expStr || !jti || !sig) return null;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return null;

  pruneRevoked();
  if (revokedJtis.has(jti)) return null;

  const payload = `${uid}.${expStr}.${jti}`;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  if (sig.length !== expected.length) return null;

  try {
    if (timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return { uid, jti };
    }
  } catch {
    /* malformed */
  }
  return null;
}

export async function verifySession(raw: string | null | undefined): Promise<string | null> {
  const parsed = verifySignatureAndExpiry(raw);
  if (!parsed) return null;
  try {
    const revoked = await db.revokedSession.findUnique({ where: { jti: parsed.jti } });
    if (revoked) {
      revokedJtis.set(parsed.jti, revoked.expiresAt.getTime());
      return null;
    }
    return parsed.uid;
  } catch (err) {
    // Fail closed in production if revocation store cannot be verified
    if (process.env.NODE_ENV === "production") {
      console.error("Session revocation check failed; rejecting session.", err);
      return null;
    }
    return parsed.uid;
  }
}

export async function revokeSession(raw: string | null | undefined): Promise<void> {
  if (!raw) return;
  const parts = raw.split(".");
  if (parts.length !== 4) return;
  const [, expStr, jti] = parts;
  const exp = Number(expStr);
  if (!jti || !Number.isFinite(exp) || exp <= Date.now()) return;

  pruneRevoked();
  revokedJtis.set(jti, exp);
  await db.revokedSession.upsert({
    where: { jti },
    update: { expiresAt: new Date(exp) },
    create: { jti, expiresAt: new Date(exp) },
  });
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 60 * 60 * 24 * 7,
  path: "/",
};

export async function uidFromCookies(): Promise<string | null> {
  const { cookies } = await import("next/headers");
  const c = await cookies();
  return verifySession(c.get(COOKIE_NAME)?.value);
}
