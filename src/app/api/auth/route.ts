import { NextResponse } from "next/server";
import { getOrCreateUser, isAdmin } from "@/lib/firebase";
import { cookies } from "next/headers";
import { signUid, COOKIE_NAME, cookieOptions } from "@/lib/session";
import { z } from "zod";

const Body = z.object({ idToken: z.string().min(1).max(12000) });

// Verify identity with the configured Firebase project's Identity Toolkit API.
// Never accept caller-supplied email, name or role as proof of identity.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Firebase ID token required" }, { status: 400 });
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!key || !projectId) return NextResponse.json({ error: "Authentication not configured" }, { status: 503 });
  let identity: { email?: string; emailVerified?: boolean; displayName?: string; disabled?: boolean } | undefined;
  try {
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: parsed.data.idToken }), cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return NextResponse.json({ error: "Identity verification failed" }, { status: 401 });
    identity = (await response.json()).users?.[0];
    // Identity Toolkit has validated the token; also require our configured issuer/audience.
    const claims = JSON.parse(Buffer.from(parsed.data.idToken.split(".")[1], "base64url").toString("utf8"));
    if (claims.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}` || claims.exp <= Date.now()/1000) {
      return NextResponse.json({ error: "Invalid identity project or expiry" }, { status: 401 });
    }
  } catch { return NextResponse.json({ error: "Identity provider unavailable" }, { status: 503 }); }
  if (!identity?.email || identity.emailVerified !== true || identity.disabled) {
    return NextResponse.json({ error: "Verified email required" }, { status: 403 });
  }
  const email = identity.email.trim().toLowerCase();
  const user = await getOrCreateUser(email, (identity.displayName || email.split("@")[0]).slice(0, 100));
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
  });
}

export async function GET() {
  const { verifySession } = await import("@/lib/session");
  const c = await cookies();
  const uid = verifySession(c.get(COOKIE_NAME)?.value);
  if (!uid) return NextResponse.json({ user: null });
  const { getUser } = await import("@/lib/firebase");
  const user = await getUser(uid);
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      streak: user.streak,
      xp: user.xp,
      role: user.role,
      admin: isAdmin(user.email),
    },
  });
}

export async function DELETE() {
  const c = await cookies();
  c.delete(COOKIE_NAME);
  return NextResponse.json({ ok: true });
}
