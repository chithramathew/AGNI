/** AGNI signed sessions: expiring, production secret required. */
import { createHmac, timingSafeEqual, randomBytes } from "crypto";
const devSecret = randomBytes(32).toString("hex");
const TTL = 60 * 60 * 12;
function secret(): string {
  const value = process.env.AGNI_SESSION_SECRET;
  if (value && value.length >= 32 && !/^(change-me|replace-with|agni-dev)/i.test(value)) return value;
  if (process.env.NODE_ENV === "production") throw new Error("Configure AGNI_SESSION_SECRET (at least 32 random characters)");
  return devSecret;
}
export const COOKIE_NAME = "agni-session";
export function signUid(uid: string): string {
  const body = `${uid}.${Math.floor(Date.now()/1000)+TTL}.${randomBytes(16).toString("hex")}`;
  return `${body}.${createHmac("sha256",secret()).update(body).digest("hex")}`;
}
export function verifySession(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const [uid, expiry, nonce, sig, ...extra] = raw.split(".");
  if (extra.length || !uid || !/^\d+$/.test(expiry || "") || !/^[a-f0-9]{32}$/.test(nonce || "") || !/^[a-f0-9]{64}$/.test(sig || "") || Number(expiry) <= Math.floor(Date.now()/1000)) return null;
  const expected = createHmac("sha256",secret()).update(`${uid}.${expiry}.${nonce}`).digest("hex");
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) ? uid : null;
}
export const cookieOptions = { httpOnly:true, sameSite:"lax" as const, secure:process.env.NODE_ENV === "production", maxAge:TTL, path:"/" };
export async function uidFromCookies(): Promise<string | null> {
  const { cookies } = await import("next/headers");
  return verifySession((await cookies()).get(COOKIE_NAME)?.value);
}
