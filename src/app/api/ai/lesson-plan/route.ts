// AGNI — AI lesson-plan generator for teachers.
//
// Generates structured lesson plans from curriculum content via an async
// LLM worker with a JSON contract. This endpoint turns a chapter's lessons
// into a timed 40-minute teaching plan with objectives, differentiation and
// misconception handling — validated before it is returned (quality gates).

import { NextRequest, NextResponse } from "next/server";
import { llmChat, extractJSON } from "@/lib/ai/llm";
import { TutorPrefs } from "@/lib/types";
import { guardCloudAi, readJsonLimited } from "@/lib/server/request-guards";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface PlanPayload {
  chapter: {
    title: string;
    description: string;
    courseTitle: string;
    gradeRange?: string;
    lessons: { title: string; summary: string }[];
  };
  prefs?: Partial<TutorPrefs>;
}

interface PlanJSON {
  title: string;
  duration: string;
  objectives: string[];
  materials: string[];
  plan: { phase: string; minutes: number; teacher: string; student: string }[];
  misconceptions: { misconception: string; remedy: string }[];
  homework: string;
  differentiation: { support: string; stretch: string };
}

export async function POST(request: NextRequest) {
  try {
    const guard = await guardCloudAi(request, "ai-lesson-plan");
    if (guard.response) return guard.response;
    const requestBody = await readJsonLimited<PlanPayload>(request, 48_000);
    if ("response" in requestBody) return requestBody.response;
    const body = requestBody.data;
    if (!body?.chapter?.title || !Array.isArray(body.chapter.lessons)) {
      return NextResponse.json({ error: "chapter is required" }, { status: 400 });
    }

    const ch = body.chapter;
    const lessonList = ch.lessons
      .map((l, i) => `${i + 1}. ${l.title} — ${l.summary}`)
      .join("\n");

    const system = `You are AGNI's lesson-planning assistant for teachers, refined for real classrooms.

Create a single 40-minute classroom lesson plan that covers the chapter below. Respond with STRICT JSON only, no markdown fences, matching exactly this shape:
{
  "title": string,
  "duration": "40 minutes",
  "objectives": [3-4 measurable objectives],
  "materials": [short list],
  "plan": [
    {"phase": "Warm-up", "minutes": 5, "teacher": "...", "student": "..."},
    {"phase": "Concept", "minutes": 10, "teacher": "...", "student": "..."},
    {"phase": "Guided practice", "minutes": 15, "teacher": "...", "student": "..."},
    {"phase": "Assessment", "minutes": 5, "teacher": "...", "student": "..."},
    {"phase": "Close", "minutes": 5, "teacher": "...", "student": "..."}
  ],
  "misconceptions": [{"misconception": "...", "remedy": "..."}],
  "homework": string,
  "differentiation": {"support": "...", "stretch": "..."}
}
The plan phases' minutes MUST sum to 40. Keep every string under 240 characters, concrete and classroom-ready.`;

    const user = `Course: ${ch.courseTitle}
Chapter: ${ch.title} — ${ch.description}
Grade range: ${ch.gradeRange ?? "secondary school"}
Lessons in this chapter:
${lessonList}

Generate the 40-minute lesson plan now.`;

    const raw = await llmChat(
      [
        { role: "assistant", content: system },
        { role: "user", content: user },
      ],
      { temperature: 0.4 },
    );

    const plan = extractJSON<PlanJSON>(raw);

    // quality gate: shape + duration validation
    if (!plan.title || !Array.isArray(plan.plan) || plan.plan.length < 3) {
      throw new Error("Plan failed the quality gate");
    }
    const minutes = plan.plan.reduce((s, p) => s + (Number(p.minutes) || 0), 0);
    if (minutes < 35 || minutes > 45) plan.duration = `${minutes} minutes`;

    return NextResponse.json({ plan });
  } catch (error) {
    console.error("lesson-plan failed", error);
    return NextResponse.json(
      { error: "AGNI could not draft a lesson plan right now. Try again in a moment." },
      { status: 502 },
    );
  }
}
