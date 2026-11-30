// AGNI — bind a Firebase Authentication session to the AGNI session cookie.
//
// POST { idToken, name? } → verifies the Firebase ID token server-side and
// issues the HMAC-signed AGNI session cookie on success. This is the bridge
// that makes Firebase Auth the real sign-in lifecycle for the app.
//
// Verification (no firebase-admin dependency — Node's built-in crypto):
//   1. RS256 signature checked against Google's public x509 certificates
//      (https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com),
//      selected by the token's `kid`, with a 1-hour in-memory cache.
//   2. Standard Firebase claim checks: iss, aud (project id), exp / iat
//      (±5 min clock skew), non-empty `sub`, sane `auth_time`.
//   3. On success the token's email/sub maps to an AGNI user account
//      (getOrCreateUser) and the session cookie is set.
//
// Errors are 401 with a short reason — no partial sessions, no silent trust.

import { NextRequest, NextResponse } from "next/server";
import { createPublicKey, verify as cryptoVerify } from "crypto";
import { cookies } from "next/headers";
import { getOrCreateUserByFirebaseUid, isAdmin } from "@/lib/server/accounts";
import { signUid, COOKIE_NAME, cookieOptions } from "@/lib/session";

export const dynamic = "force-dynamic";

const CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const CLOCK_SKEW_MS = 5 * 60 * 1000;

interface CertCache {
  certs: Record<string, string>;
  fetchedAt: number;
}
let certCache: CertCache | null = null;

async function getPublicCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() - certCache.fetchedAt < 60 * 60 * 1000) return certCache.certs;
  const res = await fetch(CERTS_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`cert fetch failed: ${res.status}`);
  const certs = (await res.json()) as Record<string, string>;
  if (!certs || Object.keys(certs).length === 0) throw new Error("empty cert set");
  certCache = { certs, fetchedAt: Date.now() };
  return certs;
}

function b64urlToJson<T>(part: string): T {
  const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  return JSON.parse(json) as T;
}

interface FirebaseTokenClaims {
  iss: string;
  aud: string;
  sub: string;
  exp: number;
  iat: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  firebase?: { sign_in_provider?: string };
}

export type VerifyResult =
  | { ok: true; uid: string; email: string | null; emailVerified: boolean; name: string | null; provider: string | null }
  | { ok: false; reason: string };


async function verifyWithFirebaseAdmin(idToken: string): Promise<VerifyResult | null> {
  const rawCreds = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const useAdc = process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_CONFIG;
  if (!rawCreds && !useAdc) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, reason: "Firebase Admin credentials must be configured in production" };
    }
    return null;
  }
  try {
    const adminApp = await import("firebase-admin/app");
    const adminAuth = await import("firebase-admin/auth");
    const app =
      adminApp.getApps().length > 0
        ? adminApp.getApp()
        : adminApp.initializeApp({
            credential: rawCreds ? adminApp.cert(JSON.parse(rawCreds)) : adminApp.applicationDefault(),
          });
    const decoded = await adminAuth.getAuth(app).verifyIdToken(idToken, true);
    return {
      ok: true,
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: decoded.email_verified === true,
      name: (decoded.name as string | undefined) ?? null,
      provider: decoded.firebase?.sign_in_provider ?? null,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Firebase Admin verification failed";
    return { ok: false, reason: msg };
  }
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifyResult> {
  const adminResult = await verifyWithFirebaseAdmin(idToken);
  if (adminResult) return adminResult;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) {
    return { ok: false, reason: "Firebase is not configured (NEXT_PUBLIC_FIREBASE_PROJECT_ID missing)" };
  }
  if (typeof idToken !== "string" || idToken.length < 40) return { ok: false, reason: "malformed token" };

  const parts = idToken.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed token" };

  let header: { alg: string; kid?: string };
  let claims: FirebaseTokenClaims;
  try {
    header = b64urlToJson(parts[0]);
    claims = b64urlToJson(parts[1]);
  } catch {
    return { ok: false, reason: "malformed token" };
  }

  if (header.alg !== "RS256") return { ok: false, reason: "unsupported algorithm" };
  if (!header.kid) return { ok: false, reason: "missing kid" };

  // 1) Signature
  let certs: Record<string, string>;
  try {
    certs = await getPublicCerts();
  } catch {
    return { ok: false, reason: "could not fetch Google public certificates" };
  }
  const cert = certs[header.kid];
  if (!cert) return { ok: false, reason: "unknown token key id" };

  const signed = `${parts[0]}.${parts[1]}`;
  const sig = Buffer.from(parts[2].replace(/-/g, "+").replace(/_/g, "/"), "base64");
  try {
    const key = createPublicKey(cert); // Node accepts x509 PEM and extracts the key
    const valid = cryptoVerify("RSA-SHA256", Buffer.from(signed), key, sig);
    if (!valid) return { ok: false, reason: "signature verification failed" };
  } catch {
    return { ok: false, reason: "signature verification failed" };
  }

  // 2) Claim checks
  const now = Date.now();
  const expectedIss = `https://securetoken.google.com/${projectId}`;
  if (claims.iss !== expectedIss) return { ok: false, reason: "wrong issuer" };
  if (claims.aud !== projectId) return { ok: false, reason: "wrong audience" };
  if (!claims.sub || typeof claims.sub !== "string") return { ok: false, reason: "missing subject" };
  if (typeof claims.exp !== "number" || claims.exp * 1000 < now - CLOCK_SKEW_MS) return { ok: false, reason: "token expired" };
  if (typeof claims.iat !== "number") return { ok: false, reason: "missing iat" };
  if (claims.iat * 1000 > now + CLOCK_SKEW_MS) return { ok: false, reason: "token issued in the future" };
  if (claims.auth_time && claims.auth_time * 1000 > now + CLOCK_SKEW_MS) {
    return { ok: false, reason: "invalid auth_time" };
  }

  return {
    ok: true,
    uid: claims.sub,
    email: claims.email ?? null,
    emailVerified: claims.email_verified === true,
    name: claims.name ?? null,
    provider: claims.firebase?.sign_in_provider ?? null,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { idToken?: string; name?: string };
    if (!body?.idToken) {
      return NextResponse.json({ error: "idToken is required" }, { status: 400 });
    }

    const result = await verifyFirebaseIdToken(body.idToken);
    if (!result.ok) {
      return NextResponse.json({ error: `ID token rejected: ${result.reason}` }, { status: 401 });
    }

    if (result.email && !result.emailVerified && result.provider !== "anonymous") {
      return NextResponse.json({ error: "Verified email is required." }, { status: 403 });
    }
    const email = result.email ?? `${result.uid}@firebase.local`;
    const displayName =
      body.name?.trim() || result.name || email.split("@")[0] || "Agni Learner";
    const user = await getOrCreateUserByFirebaseUid(
      result.uid,
      email,
      displayName,
      result.emailVerified,
    );

    const c = await cookies();
    c.set(COOKIE_NAME, signUid(user.id), cookieOptions);

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      streak: user.streak,
      xp: user.xp,
      role: user.role,
      admin: isAdmin(user.email),
      firebaseUid: result.uid,
      provider: result.provider,
    });
  } catch (error) {
    console.error("firebase auth bind failed", error);
    return NextResponse.json({ error: "Could not bind the Firebase session" }, { status: 500 });
  }
}
