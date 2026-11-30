// AGNI — The doubt author accepts the best explanation (+15 XP to the
// answerer, server-computed). Teachers may also accept on any doubt.

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { touchUser } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const AcceptBody = z.object({ answerId: z.string().min(1).max(64) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = AcceptBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const { id } = await ctx.params;
  const doubt = await db.doubt.findUnique({
    where: { id },
    include: { answers: true },
  });
  if (!doubt) return NextResponse.json({ error: "not-found" }, { status: 404 });

  const me = await db.user.findUnique({ where: { id: userId } });
  if (doubt.authorId !== userId && me?.role !== "educator" && me?.role !== "teacher") {
    return NextResponse.json({ error: "only the author or a teacher can accept" }, { status: 403 });
  }

  const answer = doubt.answers.find((a) => a.id === parsed.data.answerId);
  if (!answer) return NextResponse.json({ error: "answer-not-found" }, { status: 404 });

  // un-accept any previous answer, then accept the chosen one
  await db.doubtAnswer.updateMany({ where: { doubtId: id, accepted: true }, data: { accepted: false } });
  await db.doubtAnswer.update({ where: { id: answer.id }, data: { accepted: true } });
  await db.doubt.update({ where: { id }, data: { status: "answered" } });

  // +15 XP to the answerer (never the acceptor)
  if (answer.authorId !== userId) {
    await touchUser(answer.authorId, 15);
  }
  return NextResponse.json({ ok: true, answerId: answer.id });
}
