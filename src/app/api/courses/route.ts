import { NextResponse } from "next/server";
import { classroom, getUser } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { seedClassroomIfNeeded } from "@/lib/seed-classroom";
import { z } from "zod";

export async function GET() {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ courses: [] });
  // Seed inbuilt courses against the first signed-in user if none exist.
  // (In production these would be authored by an admin/system account.)
  const any = await getUser(userId);
  if (any) await seedClassroomIfNeeded(any.id);
  const courses = await classroom.list(userId);
  return NextResponse.json({ courses });
}

const CreateBody = z.object({
  title: z.string().min(1).max(200),
  subject: z.string().max(60).default("General"),
  description: z.string().max(2000).default(""),
});

export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = CreateBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const course = await classroom.create(userId, parsed.data);
  return NextResponse.json({ course });
}
