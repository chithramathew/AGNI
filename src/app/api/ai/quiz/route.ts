// AGNI — AI quiz generator (merged edition).
//  • topic mode (Quiz Arena, account lineage): session-gated + rate-limited,
//    generates MCQs from any topic via the cloud-fallback cloud fallback.
//  • lesson mode (Library lineage): turns any cached lesson into a +3/−1
//    marked MCQ quiz. The client stores them in the local AI-quiz collection
//    so generated quizzes also work offline.

import { NextRequest, NextResponse } from "next/server";
import { extractJSON, llmChat } from "@/lib/ai/llm";
import { buildQuizSystemPrompt } from "@/lib/ai/education";
import { cloudQuiz } from "@/lib/cloud-ai";
import { firestore } from "@/lib/server/accounts";
import { getRemoteConfig } from "@/lib/server/firebase";
import { guardCloudAi, readJsonLimited } from "@/lib/server/request-guards";
import { QuestionDTO } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface QuizGenPayload {
  lesson: { title: string; content: string };
  count?: number;
  topic?: string;
  difficulty?: string;
  messages?: Array<{ role: string; content: string }>;
}

interface GeneratedQuiz {
  title: string;
  description: string;
  durationMin: number;
  questions: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    marks?: number;
    negativeMarks?: number;
  }[];
}

function validate(gq: GeneratedQuiz, lessonTitle: string): QuestionDTO[] {
  const questions: QuestionDTO[] = [];
  for (const q of (gq.questions ?? []).slice(0, 8)) {
    if (
      typeof q.prompt !== "string" ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      typeof q.correctIndex !== "number" ||
      q.correctIndex < 0 ||
      q.correctIndex > 3 ||
      typeof q.explanation !== "string"
    ) {
      continue;
    }
    questions.push({
      id: `ai-${Date.now().toString(36)}-${questions.length}`,
      prompt: q.prompt,
      options: q.options.map((o) => String(o)),
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      marks: 3,
      negativeMarks: 1,
    });
  }
  if (questions.length < 3) throw new Error("Generated quiz too small");
  void lessonTitle;
  return questions;
}

export async function POST(request: NextRequest) {
  try {
    const guard = await guardCloudAi(request, "ai-quiz");
    if (guard.response) return guard.response;
    const requestBody = await readJsonLimited<QuizGenPayload>(request, 48_000);
    if ("response" in requestBody) return requestBody.response;
    const body = requestBody.data;
    if (body.messages && (body.messages.length > 22 || body.messages.some((m) => typeof m.content !== "string" || m.content.length > 12_000))) {
      return NextResponse.json({ error: "invalid messages" }, { status: 400 });
    }

    // ---- Topic mode (Quiz Arena): requires a signed-in account ----
    if (!body?.lesson && (body.topic || body.messages?.length)) {
      const userId = guard.userId;
      if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

      const rc = await getRemoteConfig();
      let topic = body.topic;
      let count = body.count ?? rc.quizQuestionsPerQuiz;
      let difficulty = body.difficulty ?? "medium";

      if (!topic && body.messages?.length) {
        const user = [...body.messages].reverse().find((m) => m.role === "user")?.content ?? "";
        const tm = user.match(/topic:\s*(.+)/i);
        const nm = user.match(/number of (?:questions|cards):\s*(\d+)/i);
        const dm = user.match(/difficulty:\s*(\w+)/i);
        topic = tm?.[1]?.trim();
        if (nm) count = Math.min(10, Math.max(3, Number(nm[1])));
        if (dm) difficulty = dm[1].trim().toLowerCase();
      }
      if (!topic) return NextResponse.json({ error: "topic required" }, { status: 400 });
      if (count > 10) count = 10; // size cap

      const start = performance.now();
      try {
        const { questions, model } = await cloudQuiz(topic, count, difficulty);
        const latencyMs = Math.round(performance.now() - start);
        await firestore.usage.log({
          userId, source: "cloud", modelName: model, feature: "quiz",
          inputChars: topic.length, outputChars: JSON.stringify(questions).length, latencyMs, success: true,
        });
        return NextResponse.json({
          content: JSON.stringify(questions), questions, latencyMs, source: "cloud",
          modelName: model, demoFallback: true,
        });
      } catch (err) {
        const latencyMs = Math.round(performance.now() - start);
        await firestore.usage.log({
          userId, source: "cloud", modelName: "gemini-cloud-fallback", feature: "quiz",
          inputChars: topic.length, outputChars: 0, latencyMs, success: false,
        });
        return NextResponse.json({ error: (err as Error).message ?? "quiz failed" }, { status: 500 });
      }
    }

    // ---- Lesson mode (Library) ----
    if (!body?.lesson?.title || !body?.lesson?.content) {
      return NextResponse.json({ error: "lesson is required" }, { status: 400 });
    }
    const count = Math.min(Math.max(body.count ?? 5, 3), 8);

    const raw = await llmChat(
      [
        { role: "assistant", content: buildQuizSystemPrompt() },
        {
          role: "user",
          content: `Create exactly ${count} questions from this lesson.\n\nTitle: ${body.lesson.title}\n\n${body.lesson.content}`,
        },
      ],
      { temperature: 0.4 },
    );

    const gq = extractJSON<GeneratedQuiz>(raw);
    const questions = validate(gq, body.lesson.title);

    return NextResponse.json({
      quiz: {
        title: gq.title || `AGNI AI Quiz — ${body.lesson.title}`,
        description: gq.description || `AI-generated practice from "${body.lesson.title}" (+3 / −1 marking).`,
        durationMin: Math.max(5, Math.min(20, gq.durationMin || questions.length * 2)),
        questions,
      },
    });
  } catch (error) {
    console.error("quiz gen failed", error);
    return NextResponse.json(
      { error: "Could not generate a quiz from this lesson. Try again." },
      { status: 502 },
    );
  }
}
