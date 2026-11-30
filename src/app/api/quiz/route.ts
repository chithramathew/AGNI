import { NextResponse } from "next/server";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

export async function GET() {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ quizzes: [] });
  const quizzes = await firestore.quizzes.list(userId);
  return NextResponse.json({ quizzes });
}

const CreateBody = z.object({
  title: z.string().min(1).max(200),
  topic: z.string().min(1).max(200),
  source: z.enum(["topic", "note"]).default("topic"),
  sourceId: z.string().max(100).nullable().default(null),
  questionsJson: z.string().max(100000),
  modelSource: z.enum(["on-device", "cloud"]).default("cloud"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = CreateBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const quiz = await firestore.quizzes.create(userId, parsed.data);
  return NextResponse.json({ quiz });
}
