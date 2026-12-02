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
import { cookies } from "next/headers";
import { getOrCreateUserByFirebaseUid, isAdmin } from "@/lib/server/accounts";
import { signUid, COOKIE_NAME, cookieOptions } from "@/lib/session";
import { verifyFirebaseIdToken } from "@/lib/server/firebase-id-token";

export const dynamic = "force-dynamic";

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
