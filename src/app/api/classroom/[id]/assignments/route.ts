import { NextResponse } from "next/server";
import { classroom } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const Body = z.object({
  title: z.string().min(1).max(200),
  prompt: z.string().max(2000).default(""),
  points: z.number().int().min(1).max(1000).default(100),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const assignment = await classroom.addAssignment(id, userId, parsed.data);
  if (!assignment) return NextResponse.json({ error: "not found or not your course" }, { status: 404 });
  return NextResponse.json({ assignment });
}
