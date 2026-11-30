// AGNI — AI notes endpoint. Condenses a lesson into structured revision notes
// following the notes output contract (# Summary, ## Concept N, Definition /
// Explanation / Example, ## Quick quiz). The client caches the result locally
// so notes are readable offline forever.

import { NextRequest, NextResponse } from "next/server";
import { llmChat } from "@/lib/ai/llm";
import { buildNotesSystemPrompt } from "@/lib/ai/education";
import { TutorPrefs } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface NotesPayload {
  lesson: { title: string; content: string };
  prefs?: Partial<TutorPrefs>;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as NotesPayload;
    if (!body?.lesson?.title || !body?.lesson?.content) {
      return NextResponse.json({ error: "lesson is required" }, { status: 400 });
    }

    const prefs: TutorPrefs = {
      readingLevel: body.prefs?.readingLevel ?? "intermediate",
      grade: body.prefs?.grade ?? "merit",
      teachingStyle: body.prefs?.teachingStyle ?? "guided-discovery",
      tone: body.prefs?.tone ?? "encouraging",
    };

    const notes = await llmChat(
      [
        { role: "assistant", content: buildNotesSystemPrompt(prefs) },
        {
          role: "user",
          content: `Condense this lesson into revision notes.\n\nTitle: ${body.lesson.title}\n\n${body.lesson.content}`,
        },
      ],
      { temperature: 0.3 },
    );

    return NextResponse.json({ notes });
  } catch (error) {
    console.error("notes failed", error);
    return NextResponse.json({ error: "Could not generate notes. Try again." }, { status: 502 });
  }
}
