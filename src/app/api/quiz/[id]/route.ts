import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const quiz = await firestore.quizzes.get(id, userId);
  if (!quiz) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ quiz });
}
