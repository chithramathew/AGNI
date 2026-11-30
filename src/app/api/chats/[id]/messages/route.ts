import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

// Append a CLOUD message to a chat session. On-device message content is NEVER
// sent here — it stays in the browser (localStorage) so the privacy claim holds.
const MsgBody = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(20000),
  modelSource: z.enum(["cloud"]),
  modelName: z.string().max(60),
  tokens: z.number().int().min(0).max(20000),
  latencyMs: z.number().int().min(0).max(300000),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = MsgBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const msg = await firestore.chats.addMessage(id, userId, parsed.data);
  if (!msg) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ message: msg });
}
