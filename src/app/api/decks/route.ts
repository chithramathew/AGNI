import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

export async function GET() {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ decks: [] });
  const decks = await firestore.decks.list(userId);
  return NextResponse.json({ decks });
}

const CreateBody = z.object({
  title: z.string().min(1).max(200),
  subject: z.string().max(60).default("General"),
  source: z.enum(["manual", "ai"]).default("manual"),
});

export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = CreateBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const deck = await firestore.decks.create(userId, parsed.data);
  return NextResponse.json({ deck: { ...deck, _count: { cards: 0 } } });
}
