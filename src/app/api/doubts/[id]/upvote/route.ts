// AGNI — Toggle an upvote on a doubt or one of its answers (one per user).
// Optional body { answerId } targets an answer instead of the doubt itself.

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const UpvoteBody = z.object({ answerId: z.string().max(64).optional() });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { id } = await ctx.params;
  let answerId: string | undefined;
  try {
    const parsed = UpvoteBody.safeParse(await req.json());
    if (parsed.success) answerId = parsed.data.answerId;
  } catch {
    /* empty body → doubt upvote */
  }

  if (answerId) {
    const answer = await db.doubtAnswer.findUnique({ where: { id: answerId } });
    if (!answer || answer.doubtId !== id)
      return NextResponse.json({ error: "not-found" }, { status: 404 });
    const voters = answer.upvoterIds ? answer.upvoterIds.split(",").filter(Boolean) : [];
    const has = voters.includes(userId);
    const next = has ? voters.filter((v) => v !== userId) : [...voters, userId];
    await db.doubtAnswer.update({ where: { id: answerId }, data: { upvoterIds: next.join(",") } });
    return NextResponse.json({ upvoted: !has, upvotes: next.length, target: "answer" });
  }

  const doubt = await db.doubt.findUnique({ where: { id } });
  if (!doubt) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const voters = doubt.upvoterIds ? doubt.upvoterIds.split(",").filter(Boolean) : [];
  const has = voters.includes(userId);
  const next = has ? voters.filter((v) => v !== userId) : [...voters, userId];
  await db.doubt.update({ where: { id }, data: { upvoterIds: next.join(",") } });
  return NextResponse.json({ upvoted: !has, upvotes: next.length, target: "doubt" });
}
