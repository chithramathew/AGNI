// AGNI — Leaderboard: every learner ranked by XP with level, streak and
// activity counts. Levels use the shared formula: floor(xp / 100) + 1.

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const users = await db.user.findMany({
    orderBy: [{ xp: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      xp: true,
      streak: true,
      createdAt: true,
      _count: { select: { sessions: true, doubts: true, doubtAnswers: true } },
    },
    take: 50,
  });
  return NextResponse.json({
    leaders: users.map((u, i) => ({
      rank: i + 1,
      id: u.id,
      name: u.name,
      role: u.role,
      xp: u.xp,
      streak: u.streak,
      level: Math.floor(u.xp / 100) + 1,
      actions: u._count.sessions,
      doubtsAsked: u._count.doubts,
      answersGiven: u._count.doubtAnswers,
      memberSince: u.createdAt,
    })),
  });
}
