// AGNI — server-side Gemini helper using Genkit.
// Primary hybrid inference remains client-side via Firebase AI Logic (firebase/ai).

import { googleAI } from "@genkit-ai/google-genai";
import { genkit } from "genkit";
import { getGeminiCredential } from "@/lib/ai/oci-secret";

export interface LLMMessage {
  role: "user" | "assistant";
  content: string;
}

const DEFAULT_CLOUD_MODEL = process.env.AGNI_GENKIT_MODEL || "googleai/gemini-flash-latest";
let genkitInstance: ReturnType<typeof genkit> | undefined;
let genkitCredentialGeneration: string | undefined;

async function getGenkit() {
  const { apiKey, generation } = await getGeminiCredential();
  if (!genkitInstance || genkitCredentialGeneration !== generation) {
    genkitCredentialGeneration = generation;
    genkitInstance = genkit({ plugins: [googleAI({ apiKey })] });
  }
  return genkitInstance;
}

/** Chat completion via Genkit's Google GenAI plugin with retry + empty-response guard. */
export async function llmChat(
  messages: LLMMessage[],
  opts: { retries?: number; temperature?: number; model?: string } = {},
): Promise<string> {
  const { retries = 2, temperature = 0.4, model = DEFAULT_CLOUD_MODEL } = opts;
  const prompt = messages
    .map((message) => `${message.role === "assistant" ? "AGNI" : "Learner"}:\n${message.content}`)
    .join("\n\n");
  const ai = await getGenkit();

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await ai.generate({ model, prompt, config: { temperature } });
      const content = result.text.trim();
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
