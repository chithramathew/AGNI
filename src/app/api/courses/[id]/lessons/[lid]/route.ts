import { NextResponse } from "next/server";
import { classroom } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";

// Mark a lesson complete (+XP server-side). Returns updated progress.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string; lid: string }> }) {
  const { id, lid } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const result = await classroom.completeLesson(userId, id, lid);
  if (!result) return NextResponse.json({ error: "could not complete" }, { status: 400 });
  return NextResponse.json(result);
}
