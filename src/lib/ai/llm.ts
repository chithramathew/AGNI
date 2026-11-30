// AGNI — server-side Gemini REST helper (replaces legacy Firebase AI Logic / Gemini).
// Primary AI inference runs client-side via Firebase AI Logic (firebase/ai).

export interface LLMMessage {
  role: "user" | "assistant";
  content: string;
}

const DEFAULT_CLOUD_MODEL = process.env.NEXT_PUBLIC_FIREBASE_CLOUD_MODEL || "gemini-4-hydrogen";

/** Chat completion via Gemini Developer API with retry + empty-response guard. */
export async function llmChat(
  messages: LLMMessage[],
  opts: { retries?: number; temperature?: number; model?: string } = {},
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("Server cloud fallback is not configured (set GEMINI_API_KEY or use client Firebase AI Logic).");
  }

  const { retries = 2, temperature = 0.4, model = DEFAULT_CLOUD_MODEL } = opts;
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          generationConfig: { temperature },
        }),
      });
      if (!res.ok) {
        throw new Error(`Gemini API HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const content = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
      if (!content) throw new Error("Empty AI response");
      return content;
    } catch (error) {
      lastError = error;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI request failed");
}

/** Robust JSON extraction from an LLM response. */
export function extractJSON<T>(raw: string): T {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) throw new Error("No JSON found in AI response");
  return JSON.parse(text.slice(start, end + 1)) as T;
}

/** Robust JSON-array extraction from an LLM response. */
export function extractJSONArray<T>(raw: string): T[] {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) throw new Error("No JSON array found in AI response");
  const arr = JSON.parse(text.slice(start, end + 1)) as T[];
  return Array.isArray(arr) ? arr : [];
}
