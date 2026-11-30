import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

export async function GET() {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ chats: [] });
  const chats = await firestore.chats.list(userId);
  return NextResponse.json({ chats });
}

const CreateBody = z.object({
  title: z.string().min(1).max(200),
  topic: z.string().max(60).default("General"),
});

export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = CreateBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const chat = await firestore.chats.create(userId, parsed.data.title, parsed.data.topic);
  return NextResponse.json({ chat: { ...chat, messages: [] } });
}
