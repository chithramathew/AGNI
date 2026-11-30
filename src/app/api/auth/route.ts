import { NextResponse } from "next/server";
import { getOrCreateUser, getUser, isAdmin } from "@/lib/server/accounts";
import { cookies } from "next/headers";
import { signUid, verifySession, revokeSession, COOKIE_NAME, cookieOptions } from "@/lib/session";
import { z } from "zod";

const Body = z.object({
  email: z.string().email().max(200),
  name: z.string().min(1).max(100),
});

export async function POST(req: Request) {
  const allowDevMirror =
    process.env.NODE_ENV !== "production" && process.env.AGNI_ALLOW_DEV_AUTH === "true";
  if (!allowDevMirror) {
    return NextResponse.json(
      { error: "Passwordless mirror sign-in is disabled. Authenticate via /api/auth/firebase with a Firebase ID token." },
      { status: 403 },
    );
  }

  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid email or name" }, { status: 400 });
  }
  const { email, name } = parsed.data;
  const user = await getOrCreateUser(email, name);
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
  const c = await cookies();
  const uid = await verifySession(c.get(COOKIE_NAME)?.value);
  if (!uid) return NextResponse.json({ user: null });
  const user = await getUser(uid);
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({
    user: {
      id: user.id,
      firebaseUid: user.firebaseUid,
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
  await revokeSession(c.get(COOKIE_NAME)?.value);
  c.delete(COOKIE_NAME);
  return NextResponse.json({ ok: true });
}
