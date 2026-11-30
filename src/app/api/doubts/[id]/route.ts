// AGNI — Doubt detail: view (increments views). Answers, upvote and accept
// live in their own subroutes.

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { uidFromCookies } from "@/lib/session";

function upvoters(csv: string): string[] {
  return csv ? csv.split(",").filter(Boolean) : [];
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await uidFromCookies();
  const doubt = await db.doubt.findUnique({
    where: { id },
    include: {
      author: { select: { id: true, name: true, role: true } },
      course: { select: { id: true, title: true, subject: true } },
      answers: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, name: true, role: true } } },
      },
    },
  });
  if (!doubt) return NextResponse.json({ error: "not-found" }, { status: 404 });
  // view count is metadata; increment best-effort
  await db.doubt.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => void 0);
  return NextResponse.json({
    doubt: {
      id: doubt.id,
      title: doubt.title,
      body: doubt.body,
      status: doubt.status,
      views: doubt.views + 1,
      upvotes: upvoters(doubt.upvoterIds).length,
      upvotedByMe: !!me && upvoters(doubt.upvoterIds).includes(me),
      createdAt: doubt.createdAt,
      author: doubt.author,
      course: doubt.course,
      answers: doubt.answers.map((a) => ({
        id: a.id,
        body: a.body,
        accepted: a.accepted,
        upvotes: upvoters(a.upvoterIds).length,
        upvotedByMe: !!me && upvoters(a.upvoterIds).includes(me),
        createdAt: a.createdAt,
        author: a.author,
      })),
    },
  });
}
