import { NextResponse } from "next/server";
import { firestore, getUser } from "@/lib/server/accounts";
import { db } from "@/lib/db";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const LogBody = z.object({
  type: z.enum(["chat", "summarize", "quiz", "flashcards", "lesson"]),
  title: z.string().max(200),
  detail: z.string().max(300).default(""),
  modelSource: z.enum(["on-device", "cloud"]).default("cloud"),
});

export async function GET() {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ sessions: [], usage: null, user: null, days: [] });
  const [sessions, usage, user] = await Promise.all([
    firestore.sessions.list(userId),
    firestore.usage.summary(userId),
    getUser(userId),
  ]);

  const since = new Date();
  since.setDate(since.getDate() - 20);
  since.setHours(0, 0, 0, 0);
  const recent = sessions.filter((s) => s.createdAt >= since);
  const dayMap = new Map<string, number>();
  for (const s of recent) {
    const key = s.createdAt.toISOString().slice(0, 10);
    dayMap.set(key, (dayMap.get(key) ?? 0) + 1);
  }
  const days = Array.from({ length: 21 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (20 - i));
    const key = d.toISOString().slice(0, 10);
    return { date: key, count: dayMap.get(key) ?? 0 };
  });

  return NextResponse.json({
    sessions,
    usage,
    days,
    user: user ? { streak: user.streak, xp: user.xp, name: user.name, lastActive: user.lastActive } : null,
  });
}

// Log a learning session + bump streak. XP is computed SERVER-SIDE (ignored
// from the client) so it can't be faked.
export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = LogBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { type, title, detail, modelSource } = parsed.data;

  await firestore.sessions.log(userId, { type, title, detail, modelSource });

  const user = await db.user.findUnique({ where: { id: userId } });
  if (user) {
    const now = new Date();
    const last = user.lastActive;
    let streak = user.streak;
    if (last) {
      const lastDay = new Date(last); lastDay.setHours(0, 0, 0, 0);
      const today = new Date(now); today.setHours(0, 0, 0, 0);
      const diff = Math.round((today.getTime() - lastDay.getTime()) / 86400000);
      if (diff === 1) streak += 1;
      else if (diff > 1) streak = 1;
    } else {
      streak = 1;
    }
    const xpGain = type === "quiz" ? 20 : type === "summarize" ? 12 : type === "flashcards" ? 8 : 5;
    await db.user.update({
      where: { id: userId },
      data: { streak, xp: user.xp + xpGain, lastActive: now },
    });
    return NextResponse.json({ ok: true, streak, xp: user.xp + xpGain });
  }
  return NextResponse.json({ ok: true });
}
