import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const CardBody = z.object({
  front: z.string().min(1).max(300),
  back: z.string().min(1).max(600),
});
const CardsBody = z.object({
  cards: z.array(CardBody).max(50),
});
const SingleBody = z.object({
  card: CardBody,
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const body = await req.json();
  if (Array.isArray(body.cards)) {
    const parsed = CardsBody.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const res = await firestore.decks.addCards(id, userId, parsed.data.cards);
    if (!res) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({ added: parsed.data.cards.length });
  }
  const parsed = SingleBody.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const card = await firestore.decks.addCard(id, userId, parsed.data.card.front, parsed.data.card.back);
  if (!card) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ card });
}
