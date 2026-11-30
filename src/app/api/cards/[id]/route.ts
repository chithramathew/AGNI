import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const PatchBody = z.object({
  stability: z.number().min(0).max(365),
  difficulty: z.number().min(0).max(20),
  reps: z.number().int().min(0).max(100000),
  lapses: z.number().int().min(0).max(100000),
  state: z.number().int().min(0).max(3),
  scheduledDays: z.number().min(0).max(36500),
  dueAt: z.string().datetime(),
  lastReview: z.string().datetime(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = PatchBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const card = await firestore.decks.reviewCard(id, userId, {
    stability: parsed.data.stability,
    difficulty: parsed.data.difficulty,
    reps: parsed.data.reps,
    lapses: parsed.data.lapses,
    state: parsed.data.state,
    scheduledDays: parsed.data.scheduledDays,
    dueAt: new Date(parsed.data.dueAt),
    lastReview: new Date(parsed.data.lastReview),
  });
  if (!card) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ card });
}
