import { NextResponse } from "next/server";
import { classroom } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const Body = z.object({ body: z.string().min(1).max(10000) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string; aid: string }> }) {
  const { aid } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sub = await classroom.submit(userId, aid, parsed.data.body);
  if (!sub) return NextResponse.json({ error: "assignment not found" }, { status: 404 });
  return NextResponse.json({ submission: sub });
}
