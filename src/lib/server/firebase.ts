// AGNI — Firebase product integration layer (server side).
// Genuine App Check JWT verification against Firebase App Check JWKS, plus
// Remote Config persistence backed by Prisma.

import { createPublicKey, verify as cryptoVerify } from "crypto";
import { db } from "@/lib/db";

const APP_CHECK_JWKS_URL = "https://firebaseappcheck.googleapis.com/v1/jwks";
let jwksCache: { keys: Array<Record<string, unknown>>; fetchedAt: number } | null = null;

async function getAppCheckJwks(): Promise<Array<Record<string, unknown>>> {
  if (jwksCache && Date.now() - jwksCache.fetchedAt < 60 * 60 * 1000) {
    return jwksCache.keys;
  }
  const res = await fetch(APP_CHECK_JWKS_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`App Check JWKS fetch failed: ${res.status}`);
  const data = (await res.json()) as { keys?: Array<Record<string, unknown>> };
  if (!data.keys || data.keys.length === 0) throw new Error("Empty App Check JWKS");
  jwksCache = { keys: data.keys, fetchedAt: Date.now() };
  return data.keys;
}

function b64urlToJson<T>(part: string): T {
  const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  return JSON.parse(json) as T;
}

/**
 * Verify a Firebase App Check token (RS256 JWT against Firebase App Check JWKS).
 * In non-production only, an explicit AGNI_APP_CHECK_DEBUG_TOKEN env var is
 * accepted when configured; there is no hardcoded fallback token.
 */
export async function verifyAppCheckToken(token: string | null | undefined): Promise<boolean> {
  if (!token || typeof token !== "string") return false;

  const explicitDebug = process.env.AGNI_APP_CHECK_DEBUG_TOKEN;
  if (process.env.NODE_ENV !== "production" && explicitDebug && token === explicitDebug) {
    return true;
  }

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  try {
    const header = b64urlToJson<{ alg?: string; kid?: string }>(parts[0]);
    const claims = b64urlToJson<{ iss?: string; aud?: string[]; exp?: number; sub?: string }>(parts[1]);
    if (header.alg !== "RS256" || !header.kid) return false;
    if (!claims.exp || claims.exp * 1000 < Date.now()) return false;
    if (!claims.iss || !claims.iss.startsWith("https://firebaseappcheck.googleapis.com/")) return false;

    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    if (projectId && Array.isArray(claims.aud)) {
      const matchesProject = claims.aud.some(
        (a) => a === `projects/${projectId}` || a.startsWith("projects/"),
      );
      if (!matchesProject) return false;
    }

    const keys = await getAppCheckJwks();
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return false;

    const key = createPublicKey({ key: jwk as unknown as JsonWebKey, format: "jwk" });
    const signed = `${parts[0]}.${parts[1]}`;
    const sig = Buffer.from(parts[2].replace(/-/g, "+").replace(/_/g, "/"), "base64");
    return cryptoVerify("RSA-SHA256", Buffer.from(signed), key, sig);
  } catch {
    return false;
  }
}

export interface RemoteConfigDefaults {
  onDeviceEnabled: boolean;
  onDeviceCharBudget: number;
  cloudModel: string;
  quizQuestionsPerQuiz: number;
  summarizeThreshold: number;
  streakBoostXp: number;
  dailyGoalSessions: number;
  fundingResearchEnabled: boolean;
}

export const REMOTE_CONFIG_DEFAULTS: RemoteConfigDefaults = {
  onDeviceEnabled: true,
  onDeviceCharBudget: 4000,
  cloudModel: "gemini-4-hydrogen",
  quizQuestionsPerQuiz: 5,
  summarizeThreshold: 3000,
  streakBoostXp: 15,
  dailyGoalSessions: 3,
  fundingResearchEnabled: true,
};

const RC_KEYS: Array<{ key: keyof RemoteConfigDefaults; type: string }> = [
  { key: "onDeviceEnabled", type: "boolean" },
  { key: "onDeviceCharBudget", type: "number" },
  { key: "cloudModel", type: "string" },
  { key: "quizQuestionsPerQuiz", type: "number" },
  { key: "summarizeThreshold", type: "number" },
  { key: "streakBoostXp", type: "number" },
  { key: "dailyGoalSessions", type: "number" },
  { key: "fundingResearchEnabled", type: "boolean" },
];

export async function getRemoteConfig(): Promise<RemoteConfigDefaults> {
  const rows = await db.remoteConfig.findMany();
  const map = new Map(rows.map((r) => [r.key, r]));
  const merged = { ...REMOTE_CONFIG_DEFAULTS } as Record<string, unknown>;
  for (const { key, type } of RC_KEYS) {
    const row = map.get(key as string);
    if (!row) continue;
    if (type === "boolean") merged[key] = row.value === "true";
    else if (type === "number") merged[key] = Number(row.value);
    else merged[key] = row.value;
  }
  return merged as unknown as RemoteConfigDefaults;
}

export async function setRemoteConfigKey(
  key: keyof RemoteConfigDefaults,
  value: string,
): Promise<void> {
  const type =
    typeof REMOTE_CONFIG_DEFAULTS[key] === "boolean"
      ? "boolean"
      : typeof REMOTE_CONFIG_DEFAULTS[key] === "number"
        ? "number"
        : "string";
  await db.remoteConfig.upsert({
    where: { key: key as string },
    update: { value, type },
    create: { id: key as string, key: key as string, value, type },
  });
}
