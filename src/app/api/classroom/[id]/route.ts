import { NextResponse } from "next/server";
import { classroom } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const course = await classroom.get(id);
  if (!course) return NextResponse.json({ error: "not found" }, { status: 404 });
  // attach the viewer's enrollment progress
  const enrollment = await classroom.enrollment(userId, id);
  return NextResponse.json({
    course,
    completedLessonIds: enrollment?.completedLessonIds ?? "",
    finishedAt: enrollment?.finishedAt ?? null,
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const course = await classroom.remove(id, userId);
  if (!course) return NextResponse.json({ error: "not found or not yours" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
