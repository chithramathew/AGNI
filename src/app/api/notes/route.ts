import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

export async function GET() {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ notes: [] });
  const notes = await firestore.notes.list(userId);
  return NextResponse.json({ notes });
}

const CreateBody = z.object({
  title: z.string().min(1).max(200),
  subject: z.string().max(60).default("General"),
  content: z.string().max(50000).default(""),
});

export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = CreateBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const note = await firestore.notes.create(userId, parsed.data);
  return NextResponse.json({ note });
}
