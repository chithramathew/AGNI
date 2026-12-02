"use client";

import type { MLCEngine } from "@mlc-ai/web-llm";

/** Gemma is Google's open model family; it is not the proprietary Gemini service. */
export const LOCAL_MODEL_ID = "gemma-2-2b-it-q4f16_1-MLC";
export const LOCAL_MODEL_LABEL = "Gemma 2 2B (WebLLM)";
export const LOCAL_MODEL_DOWNLOAD_NOTE = "First setup downloads large model files and needs compatible GPU memory. The model stays in this browser cache when storage permits.";

let engine: MLCEngine | null = null;
let pendingEngine: Promise<MLCEngine> | null = null;

export function supportsLocalWebGPU(): boolean {
  return typeof window !== "undefined" && "gpu" in navigator;
}

export function isLocalModelReady(): boolean {
  return engine !== null;
}

/** Call only from a learner's explicit click; loading downloads the model. */
export async function prepareLocalGemmaModel(
  onProgress?: (progress: number, message: string) => void,
): Promise<void> {
  if (engine) return;
  if (!supportsLocalWebGPU()) {
    throw new Error("This browser does not expose WebGPU. Use a supported desktop browser or choose an explicitly cloud-enabled AI mode.");
  }
  if (!pendingEngine) {
    pendingEngine = import("@mlc-ai/web-llm").then(({ CreateMLCEngine }) =>
      CreateMLCEngine(LOCAL_MODEL_ID, {
        initProgressCallback: (report) => onProgress?.(report.progress, report.text),
        logLevel: "WARN",
      }),
    ).then((created) => {
      engine = created;
      return created;
    }).finally(() => {
      pendingEngine = null;
    });
  }
  await pendingEngine;
}

export async function answerWithLocalGemma(
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>,
  temperature = 0.5,
): Promise<string> {
  if (!engine) {
    throw new Error(`The local model is not prepared. Select “Prepare local model” first. ${LOCAL_MODEL_DOWNLOAD_NOTE}`);
  }
  const result = await engine.chat.completions.create({
    model: LOCAL_MODEL_ID,
    messages,
    temperature: Math.min(1, Math.max(0, temperature)),
    max_tokens: 384,
  });
  const text = result.choices[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("The local model returned an empty response.");
  return text.trim();
}
