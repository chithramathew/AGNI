import { createPublicKey, verify as cryptoVerify } from "crypto";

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
