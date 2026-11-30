// AGNI — Post an answer on a doubt (+10 XP, server-computed).

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { firestore, touchUser, xpFor } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const AnswerBody = z.object({ body: z.string().min(1).max(4000) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = AnswerBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const { id } = await ctx.params;
  const doubt = await db.doubt.findUnique({ where: { id } });
  if (!doubt) return NextResponse.json({ error: "not-found" }, { status: 404 });

  const answer = await db.doubtAnswer.create({
    data: { doubtId: id, authorId: userId, body: parsed.data.body },
  });
  await db.doubt.update({ where: { id }, data: { status: "answered" } });
  await touchUser(userId, xpFor("answer"));
  await firestore.sessions.log(userId, {
    type: "answer",
    title: doubt.title.slice(0, 80),
    detail: "Answered a doubt on the Doubts Board",
    modelSource: "cloud",
  });
  return NextResponse.json({ answer });
}
