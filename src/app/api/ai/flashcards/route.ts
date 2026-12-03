// AGNI — AI flashcard generator (the cloud half of the hybrid flow).
//
// The browser first tries the on-device model (Chrome LanguageModel / Gemini
// Nano) via src/lib/hybrid-ai.ts; when it is unavailable, too small for the
// prompt, or errors, the hybrid layer calls this endpoint. Generates FSRS-
// ready {front, back} pairs from a topic or from lesson content.

import { NextRequest, NextResponse } from "next/server";
import { llmChat, extractJSONArray } from "@/lib/ai/llm";
import { guardCloudAi, readJsonLimited } from "@/lib/server/request-guards";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export interface FlashcardPair {
  front: string;
  back: string;
}

interface FlashcardsPayload {
  messages?: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  topic?: string;
  deviceId?: string;
  count?: number;
}

export async function POST(request: NextRequest) {
  try {
    const guard = await guardCloudAi(request, "ai-flashcards");
    if (guard.response) return guard.response;
    const requestBody = await readJsonLimited<FlashcardsPayload>(request, 48_000);
    if ("response" in requestBody) return requestBody.response;
    const body = requestBody.data;
    if (body.messages && (body.messages.length > 22 || body.messages.some((m) => typeof m.content !== "string" || m.content.length > 12_000))) {
      return NextResponse.json({ error: "invalid messages" }, { status: 400 });
    }
    const count = Math.min(Math.max(body.count ?? 8, 3), 20);

    // Hybrid layer may send a full message list (on-device style prompt) or a topic.
    let topic: string;
    if (body.messages?.length) {
      topic = body.messages.map((m) => m.content).join("\n").slice(0, 6000);
    } else if (body.topic) {
      topic = body.topic;
    } else {
      return NextResponse.json({ error: "topic or messages required" }, { status: 400 });
    }

    const system =
      "You generate concise study flashcards for a learning app. Return STRICT JSON only: an array of objects " +
      "{front, back}. The front is a short prompt/question; the back is a tight answer (1-2 sentences). " +
      "No markdown, no prose, no code fences.";
    const userMsg = `Create ${count} flashcards from this material:\n\n${topic}\n\nReturn the JSON array now.`;

    const raw = await llmChat(
      [
        { role: "assistant", content: system },
        { role: "user", content: userMsg },
      ],
      { temperature: 0.6 },
    );

    const cards = extractJSONArray<FlashcardPair>(raw)
      .filter((c) => c && typeof c.front === "string" && typeof c.back === "string")
      .map((c) => ({
        front: String(c.front).slice(0, 300),
        back: String(c.back).slice(0, 600),
      }));

    return NextResponse.json({ content: "", reply: "", cards });
  } catch (error) {
    console.error("flashcard generation failed", error);
    return NextResponse.json(
      { error: "AGNI could not generate flashcards right now." },
      { status: 502 },
    );
  }
}
