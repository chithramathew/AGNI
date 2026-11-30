// AGNI — AI tutor endpoint (the cloud half of the hybrid flow).
//
// Personalised with the education-resources matrix (reading level, grade
// band, teaching style, tone) and grounded in the lesson the learner is
// studying. Persists the conversation cloud-side.
//
// Hybrid mode: the browser first tries the on-device model (Chrome
// LanguageModel / Gemini Nano) via src/lib/hybrid-ai.ts; when unavailable it
// POSTs here with `messages` (the full hybrid prompt) — this endpoint passes
// it straight to the cloud model. The legacy `message/history/lesson/prefs`
// format is still accepted for older clients.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { llmChat, LLMMessage } from "@/lib/ai/llm";
import { buildTutorSystemPrompt } from "@/lib/ai/education";
import { verifyAppCheckToken } from "@/lib/server/firebase";
import { TutorPrefs } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface TutorPayload {
  deviceId?: string;
  // hybrid format
  messages?: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  topic?: string;
  // legacy format
  message?: string;
  history?: { role: "user" | "assistant"; content: string }[];
  lesson?: { title: string; content: string } | null;
  prefs?: Partial<TutorPrefs>;
}

async function persistPrefs(deviceId: string | undefined, prefs: TutorPrefs) {
  if (!deviceId) return;
  const learner = await db.learner.findUnique({ where: { deviceId } });
  if (learner) {
    await db.learner.update({
      where: { id: learner.id },
      data: {
        readingLevel: prefs.readingLevel,
        grade: prefs.grade,
        teachingStyle: prefs.teachingStyle,
        tone: prefs.tone,
      },
    });
  } else {
    await db.learner.create({
      data: {
        deviceId,
        readingLevel: prefs.readingLevel,
        grade: prefs.grade,
        teachingStyle: prefs.teachingStyle,
        tone: prefs.tone,
      },
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as TutorPayload;

    let messages: LLMMessage[];
    let userText = "";

    if (body.messages?.length) {
      // ── hybrid path: full prompt built client-side (on-device shape) ──
      // App Check guard (required by Firebase AI Logic; debug token accepted)
      const appCheck = request.headers.get("x-app-check");
      if (!(await verifyAppCheckToken(appCheck))) {
        return NextResponse.json({ error: "App Check verification failed" }, { status: 401 });
      }
      const sys = body.messages.find((m) => m.role === "system")?.content;
      const rest = body.messages.filter((m) => m.role !== "system");
      messages = [
        ...(sys ? [{ role: "assistant" as const, content: sys }] : []),
        ...rest.map((m) => ({ role: m.role, content: m.content }) as LLMMessage),
      ];
      userText = [...rest].reverse().find((m) => m.role === "user")?.content ?? "";
    } else if (body.message?.trim()) {
      // ── legacy path ──
      const prefs: TutorPrefs = {
        readingLevel: body.prefs?.readingLevel ?? "intermediate",
        grade: body.prefs?.grade ?? "merit",
        teachingStyle: body.prefs?.teachingStyle ?? "guided-discovery",
        tone: body.prefs?.tone ?? "encouraging",
      };
      await persistPrefs(body.deviceId, prefs);
      const system = buildTutorSystemPrompt(prefs, body.lesson ?? null);
      const history = (body.history ?? []).slice(-10);
      messages = [
        { role: "assistant", content: system },
        ...history.map((m) => ({ role: m.role, content: m.content }) as LLMMessage),
        { role: "user", content: body.message },
      ];
      userText = body.message;
    } else {
      return NextResponse.json({ error: "message is required" }, { status: 400 });
    }

    const reply = await llmChat(messages, { temperature: 0.5 });

    // journal the exchange (best-effort)
    if (body.deviceId && userText) {
      try {
        const learner = await db.learner.findUnique({ where: { deviceId: body.deviceId } });
        if (learner) {
          await db.chatMessage.createMany({
            data: [
              { learnerId: learner.id, role: "user", content: userText.slice(0, 4000) },
              { learnerId: learner.id, role: "assistant", content: reply.slice(0, 8000) },
            ],
          });
        }
      } catch (e) {
        console.error("chat journal failed", e);
      }
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("tutor failed", error);
    return NextResponse.json(
      { error: "AGNI could not think right now. Try again in a moment." },
      { status: 502 },
    );
  }
}
