import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const chat = await firestore.chats.get(id, userId);
  if (!chat) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ chat });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const chat = await firestore.chats.remove(id, userId);
  if (!chat) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
