// AGNI — server-side cloud AI helpers (Gemini REST fallback).
// Primary hybrid inference runs client-side via Firebase AI Logic (src/lib/hybrid-ai.ts).

import { llmChat, extractJSON } from "@/lib/ai/llm";

export interface ChatMsg {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export async function cloudChat(
  messages: ChatMsg[],
  opts: { temperature?: number } = {},
): Promise<{ text: string; model: string }> {
  const mapped = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    }));
  const text = await llmChat(mapped, { temperature: opts.temperature ?? 0.4 });
  return { text, model: process.env.NEXT_PUBLIC_FIREBASE_CLOUD_MODEL || "gemini-4-hydrogen" };
}

export async function cloudSummarize(
  text: string,
  { mode = "brief" }: { mode?: "brief" | "detailed" } = {},
): Promise<{ summary: string; model: string }> {
  const summary = await llmChat(
    [{ role: "user", content: `Summarize the following study material clearly in ${mode === "detailed" ? "detailed bullets" : "concise bullets"}:\n\n${text.slice(0, 12000)}` }],
    { temperature: 0.3 },
  );
  return { summary, model: process.env.NEXT_PUBLIC_FIREBASE_CLOUD_MODEL || "gemini-4-hydrogen" };
}

export async function cloudQuiz(
  topic: string,
  count = 5,
  difficulty = "medium",
): Promise<{ questions: QuizQuestion[]; model: string }> {
  const raw = await llmChat(
    [
      {
        role: "user",
        content: `Generate ${count} ${difficulty} difficulty multiple-choice quiz questions on "${topic}". Return strict JSON: {"questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"..."}]}`,
      },
    ],
    { temperature: 0.4 },
  );
  const parsed = extractJSON<{ questions?: QuizQuestion[] }>(raw);
  return {
    questions: Array.isArray(parsed.questions) ? parsed.questions : [],
    model: process.env.NEXT_PUBLIC_FIREBASE_CLOUD_MODEL || "gemini-4-hydrogen",
  };
}
