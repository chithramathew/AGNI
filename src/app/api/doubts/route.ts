// AGNI — Doubts Board API (community Q&A, migrated from AGNI EDU).
// List with filters + create. Answers, upvotes and accepts live under
// /api/doubts/[id]/…

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { firestore, touchUser, xpFor } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

function upvoters(csv: string): string[] {
  return csv ? csv.split(",").filter(Boolean) : [];
}

export async function GET() {
  const me = await uidFromCookies();
  const doubts = await db.doubt.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      author: { select: { id: true, name: true, role: true } },
      course: { select: { id: true, title: true, subject: true } },
      answers: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, name: true, role: true } } },
      },
    },
    take: 100,
  });
  return NextResponse.json({
    doubts: doubts.map((d) => ({
      id: d.id,
      title: d.title,
      body: d.body,
      status: d.status,
      views: d.views,
      upvotes: upvoters(d.upvoterIds).length,
      upvotedByMe: !!me && upvoters(d.upvoterIds).includes(me),
      createdAt: d.createdAt,
      author: d.author,
      course: d.course,
      answers: d.answers.map((a) => ({
        id: a.id,
        body: a.body,
        accepted: a.accepted,
        upvotes: upvoters(a.upvoterIds).length,
        upvotedByMe: !!me && upvoters(a.upvoterIds).includes(me),
        createdAt: a.createdAt,
        author: a.author,
      })),
    })),
  });
}

const CreateBody = z.object({
  title: z.string().min(3).max(200),
  body: z.string().max(4000).default(""),
  courseId: z.string().max(64).nullish(),
});

export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = CreateBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const { title, body, courseId } = parsed.data;
  const doubt = await db.doubt.create({
    data: {
      authorId: userId,
      title,
      body: body || title,
      courseId: courseId && courseId !== "" ? courseId : null,
    },
  });
  // XP is computed server-side, never trusted from the client (+5 for asking).
  await touchUser(userId, xpFor("doubt"));
  await firestore.sessions.log(userId, {
    type: "doubt",
    title: title.slice(0, 80),
    detail: "Asked a doubt on the Doubts Board",
    modelSource: "cloud",
  });
  return NextResponse.json({ doubt });
}
