import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const AttemptBody = z.object({
  score: z.number().int().min(0).max(100),
  total: z.number().int().min(1).max(100),
  answersJson: z.string().max(50000),
  durationSec: z.number().int().min(0).max(7200),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = AttemptBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const attempt = await firestore.attempts.create(userId, { quizId: id, ...parsed.data });
  if (!attempt) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ attempt });
}
