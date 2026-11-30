// AGNI — live classrooms (open teaching rooms).
// Teachers create a room with a 6-char join code + module chips; students
// join by code, raise hands, and the whole room exports as JSON.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ClassroomDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

function code6(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

async function toDTOs(): Promise<ClassroomDTO[]> {
  const rooms = await db.classroom.findMany({
    orderBy: { createdAt: "desc" },
    include: { members: { orderBy: { joinedAt: "asc" } } },
  });
  return rooms.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    teacherName: r.teacherName,
    modules: JSON.parse(r.modules || "[]") as ClassroomDTO["modules"],
    members: r.members.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role as "teacher" | "student",
      handRaised: m.handRaised,
      joinedAt: m.joinedAt.toISOString(),
    })),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function GET() {
  try {
    return NextResponse.json({ classrooms: await toDTOs() });
  } catch (error) {
    console.error("classes list failed", error);
    return NextResponse.json({ error: "Could not load classrooms" }, { status: 500 });
  }
}

interface ClassPayload {
  action: "create" | "join" | "leave" | "toggle-hand";
  name?: string; // classroom name (create) OR member name (join/leave/toggle-hand)
  description?: string;
  teacherName?: string;
  code?: string;
  modules?: { title: string; kind: string }[];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ClassPayload;

    if (body.action === "create") {
      if (!body.name?.trim() || !body.teacherName?.trim()) {
        return NextResponse.json({ error: "Room name and teacher name are required" }, { status: 400 });
      }
      const code = code6();
      const room = await db.classroom.create({
        data: {
          code,
          name: body.name.trim().slice(0, 80),
          description: (body.description ?? "").slice(0, 200),
          teacherName: body.teacherName.trim().slice(0, 40),
          modules: JSON.stringify((body.modules ?? []).slice(0, 8)),
          members: {
            create: { name: body.teacherName.trim().slice(0, 40), role: "teacher" },
          },
        },
      });
      return NextResponse.json({ classroom: (await toDTOs()).find((c) => c.id === room.id) });
    }

    if (body.action === "join") {
      if (!body.code?.trim() || !body.name?.trim()) {
        return NextResponse.json({ error: "Code and your name are required" }, { status: 400 });
      }
      const room = await db.classroom.findUnique({ where: { code: body.code.trim().toUpperCase() } });
      if (!room) return NextResponse.json({ error: "No classroom with that code" }, { status: 404 });
      await db.classroomMember.upsert({
        where: { classroomId_name: { classroomId: room.id, name: body.name.trim().slice(0, 40) } },
        create: { classroomId: room.id, name: body.name.trim().slice(0, 40), role: "student" },
        update: {},
      });
      return NextResponse.json({ classroom: (await toDTOs()).find((c) => c.id === room.id) });
    }

    if (body.action === "leave") {
      if (!body.code?.trim() || !body.name?.trim()) {
        return NextResponse.json({ error: "Code and name required" }, { status: 400 });
      }
      const room = await db.classroom.findUnique({ where: { code: body.code.trim().toUpperCase() } });
      if (room) {
        await db.classroomMember.deleteMany({
          where: { classroomId: room.id, name: body.name.trim(), role: "student" },
        });
      }
      return NextResponse.json({ classroom: null });
    }

    if (body.action === "toggle-hand") {
      if (!body.code?.trim() || !body.name?.trim()) {
        return NextResponse.json({ error: "Code and name required" }, { status: 400 });
      }
      const room = await db.classroom.findUnique({ where: { code: body.code.trim().toUpperCase() } });
      if (!room) return NextResponse.json({ error: "No classroom with that code" }, { status: 404 });
      const member = await db.classroomMember.findUnique({
        where: { classroomId_name: { classroomId: room.id, name: body.name.trim() } },
      });
      if (!member) return NextResponse.json({ error: "Join the classroom first" }, { status: 404 });
      await db.classroomMember.update({
        where: { id: member.id },
        data: { handRaised: !member.handRaised },
      });
      return NextResponse.json({ classroom: (await toDTOs()).find((c) => c.id === room.id) });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("classes action failed", error);
    return NextResponse.json({ error: "Classroom action failed" }, { status: 500 });
  }
}
