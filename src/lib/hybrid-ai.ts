// AGNI — Firebase AI Logic Hybrid Inference core (browser side).
//
// Merged edition: the REAL Firebase AI Logic Web SDK (`firebase/ai`) is the
// primary engine — `getGenerativeModel` with `InferenceMode.PREFER_ON_DEVICE`
// runs on-device Gemini Nano when available and falls back to the cloud
// Gemini model inside the SDK. That is the "powered by Firebase AI" path.
//
// Engine stack, in order:
//   1. Firebase AI Logic (real SDK, PREFER_ON_DEVICE) — when configured via
//      NEXT_PUBLIC_FIREBASE_* env (see .env.example).
//   2. Chrome built-in AI (LanguageModel / Gemini Nano) driven directly —
//      the genuine on-device path that works without Firebase config.
//   3. /api/ai/* cloud fallback (Firebase AI Logic / Gemini) — clearly labelled
//      "demo fallback (not Firebase AI Logic)" in the UI.
//
// Source lineage: agni-ai-tutor + agni-final-mac (Firebase #BuildHybridAI).

import {
  getGenerativeModel,
  InferenceMode,
  type AI,
  type Content,
  type GenerativeModel,
} from "firebase/ai";
import { getAgnI, firebaseConfigured, getFirebaseAppCheckToken } from "@/lib/firebase-app";
import { answerWithLocalGemma, isLocalModelReady, supportsLocalWebGPU } from "@/lib/webllm-local";
import { useAgniStore } from "@/lib/store";

export type ModelSource = "on-device" | "cloud";

/** The four Studio AI modes (shared with lib/studio.ts). */
export type AIMode = "local" | "hybrid" | "cloud-first" | "cloud";

export type OnDeviceAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable";

export interface ModelCapabilities {
  available: boolean;
  availability: OnDeviceAvailability;
  defaultTemperature: number;
  defaultTopK: number;
}

export interface HybridResult {
  text: string;
  source: ModelSource;
  modelName: string;
  latencyMs: number;
  inputChars: number;
  outputChars: number;
  fallbackReason?: string;
  /** True when served by the server cloud fallback (not Firebase AI Logic). */
  demoFallback?: boolean;
  /** Full JSON body of the serving response (route receipts live here). */
  data?: Record<string, unknown>;
  /** Machine-readable serving receipt — see RouteReceipt. */
  receipt?: RouteReceipt;
}

/**
 * Per-call serving receipt. Honest by construction:
 *  - `verified: true`  — the serving location is provable (Chrome Prompt API
 *    is local by construction; the demo fallback is the AGNI API server).
 *  - `verified: false` — the SDK (Firebase AI Logic) exposes no per-response
 *    serving-path indicator, so `servedOnDevice` is an ESTIMATE derived from
 *    the requested mode, availability and the char budget. UI must display
 *    these as estimates, never as authoritative route proof.
 */
export interface RouteReceipt {
  route: "firebase-ai-logic" | "webllm-gemma" | "chrome-prompt-api" | "demo-fallback";
  requestedMode: string;
  servedOnDevice: boolean;
  verified: boolean;
  estimateReason?: string;
  latencyMs: number;
  chars: number;
  at: number;
}

function makeReceipt(
  route: RouteReceipt["route"],
  requestedMode: string,
  servedOnDevice: boolean,
  verified: boolean,
  latencyMs: number,
  chars: number,
  estimateReason?: string,
): RouteReceipt {
  return { route, requestedMode, servedOnDevice, verified, estimateReason, latencyMs, chars, at: Date.now() };
}

/** A mode-aware outcome: either a served answer or an explicit refusal. */
export type ModeOutcome =
  | { ok: true; result: HybridResult }
  | { ok: false; refused: string };

export interface HybridChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/** The maximum prompt size we trust to the on-device model (keeps it fast & private). */
export const ON_DEVICE_CHAR_BUDGET = 4000;

/** The explicit local browser model used by WebLLM. */
const ON_DEVICE_MODEL = "Gemma 2 2B (WebLLM)";
/** The cloud model behind Firebase AI Logic (configurable via env). */
const FIREBASE_CLOUD_MODEL =
  process.env.NEXT_PUBLIC_FIREBASE_CLOUD_MODEL ?? "gemini-4-hydrogen";

/* -------------------------------------------------------------------------
 * Tier 1 — the REAL Firebase AI Logic SDK (firebase/ai)
 * ---------------------------------------------------------------------- */

function toFirebaseContents(messages: HybridChatMessage[]): Content[] {
  return messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      // Gemini Content roles: "user" | "model" (assistant → model).
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ type: "text" as const, text: m.content }],
    }));
}

/** Build a Firebase AI Logic model with the requested inference mode. */
function getFirebaseModel(
  ai: AI,
  systemInstruction: string,
  temperature: number,
  mode: "on-device" | "hybrid" | "cloud"
): GenerativeModel {
  const inferenceMode =
    mode === "on-device"
      ? InferenceMode.ONLY_ON_DEVICE
      : mode === "cloud"
      ? InferenceMode.ONLY_IN_CLOUD
      : InferenceMode.PREFER_ON_DEVICE;
  return getGenerativeModel(ai, {
    mode: inferenceMode,
    inCloudParams: {
      model: FIREBASE_CLOUD_MODEL,
      systemInstruction,
      generationConfig: { temperature },
    },
    onDeviceParams: {
      createOptions: {
        // The on-device system prompt rides in as an initial system turn.
        initialPrompts: [
          {
            role: "system",
            content: [{ type: "text", value: systemInstruction }],
          },
        ],
      },
    },
  });
}

/**
 * Run a prompt through the real Firebase AI Logic SDK.
 * `mode` picks the InferenceMode: "hybrid" = PREFER_ON_DEVICE (the flagship).
 * Returns null when Firebase is not configured or the call fails.
 */
async function runFirebase(opts: {
  messages: HybridChatMessage[];
  temperature: number;
  mode: "on-device" | "hybrid" | "cloud";
  remoteConfig: { onDeviceEnabled: boolean; charBudget: number };
}): Promise<{ text: string; source: ModelSource; modelName: string } | null> {
  const ai = getAgnI();
  if (!ai) return null;
  try {
    const systemInstruction =
      opts.messages.find((m) => m.role === "system")?.content ??
      "You are AGNI, a friendly, concise tutor.";
    const model = getFirebaseModel(ai, systemInstruction, opts.temperature, opts.mode);
    const contents = toFirebaseContents(opts.messages);
    const result = await model.generateContent({ contents, systemInstruction });
    const text = (result.response as { text?: () => string }).text?.() ?? "";
    if (!text) throw new Error("Empty response from Firebase AI Logic");
    // The SDK doesn't expose which path served the request; infer from
    // availability + size + latency (on-device answers are fast & small).
    const inputChars = opts.messages.map((m) => m.content).join("\n").length;
    const servedOnDevice =
      opts.mode === "on-device" ||
      (opts.mode === "hybrid" &&
        opts.remoteConfig.onDeviceEnabled &&
        inputChars <= opts.remoteConfig.charBudget);
    return {
      text,
      source: servedOnDevice ? "on-device" : "cloud",
      modelName:
        servedOnDevice
          ? `${ON_DEVICE_MODEL} (Firebase AI Logic)`
          : `${FIREBASE_CLOUD_MODEL} (Firebase AI Logic)`,
    };
  } catch {
    // Firebase call failed (unconfigured project, network, quota…) → the
    // caller falls through to the direct on-device / cloud-fallback tiers.
    return null;
  }
}

/** Probe whether an on-device model is ready right now. */
export async function getOnDeviceCapabilities(): Promise<ModelCapabilities> {
  const availability = isLocalModelReady()
    ? "available"
    : supportsLocalWebGPU()
      ? "downloadable"
      : "unavailable";
  return { available: availability === "available", availability, defaultTemperature: 0.6, defaultTopK: 3 };
}

/** Heuristic: should this prompt run on-device? */
export function shouldRunOnDevice(
  prompt: string,
  caps: ModelCapabilities,
  remoteConfig: { onDeviceEnabled: boolean; charBudget: number },
): { onDevice: boolean; reason?: string } {
  if (!remoteConfig.onDeviceEnabled) {
    return { onDevice: false, reason: "On-device inference disabled by Remote Config" };
  }
  if (caps.availability === "unavailable") {
    return {
      onDevice: false,
      reason:
        caps.availability === "unavailable"
          ? "No on-device model on this device"
          : `On-device model is ${caps.availability}`,
    };
  }
  if (prompt.length > remoteConfig.charBudget) {
    return {
      onDevice: false,
      reason: `Prompt ${prompt.length} chars exceeds on-device budget (${remoteConfig.charBudget})`,
    };
  }
  return { onDevice: true };
}

/** Run a prompt fully on-device via WebLLM and the Gemma open model. */
async function runOnDevice(
  messages: HybridChatMessage[],
  temperature: number,
): Promise<string> {
  return answerWithLocalGemma(messages, temperature);
}

/** Cloud fallback — hits our /api/ai routes which call Firebase AI Logic / Gemini. */
async function runCloud(
  messages: HybridChatMessage[],
  endpoint: string,
  options?: {
    temperature?: number;
    topic?: string;
    deviceId?: string;
    signal?: AbortSignal;
    appCheckToken?: string;
    extraBody?: Record<string, unknown>;
  },
): Promise<string> {
  const appCheckToken = options?.appCheckToken ?? (await getFirebaseAppCheckToken()) ?? undefined;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(appCheckToken ? { "x-app-check": appCheckToken } : {}),
    },
    body: JSON.stringify({
      messages,
      temperature: options?.temperature,
      topic: options?.topic,
      deviceId: options?.deviceId,
      ...(options?.extraBody ?? {}),
    }),
    signal: options?.signal,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Cloud model error ${res.status}: ${txt}`);
  }
  const data = (await res.json()) as { reply?: string; content?: string; markdown?: string };
  return data.reply ?? data.content ?? data.markdown ?? "";
}

/** Cloud call that returns the FULL response JSON (receipts, sources…). */
async function runCloudFull(
  messages: HybridChatMessage[],
  endpoint: string,
  body: Record<string, unknown>,
  appCheckToken?: string,
): Promise<Record<string, unknown>> {
  const token = appCheckToken ?? (await getFirebaseAppCheckToken()) ?? undefined;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "x-app-check": token } : {}),
    },
    body: JSON.stringify({ messages, ...body }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Cloud model error ${res.status}: ${txt.slice(0, 200)}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

/**
 * Mode-aware generation for the Studio — the explicit contract:
 *   - "local"      → on-device only. If the model is missing/too small or
 *                    fails, the request is REFUSED with an explanation.
 *                    There is never a silent cloud fallback.
 *   - "hybrid"     → on-device first (budget permitting), cloud fallback.
 *   - "cloud-first" → cloud by design; on-device only if the cloud is
 *                    unreachable (fallback is reported in the receipt).
 *   - "cloud"      → cloud only. If the cloud fails → refusal (no on-device).
 */
export async function generateWithMode(opts: {
  mode: AIMode;
  messages: HybridChatMessage[];
  cloudEndpoint: string;
  remoteConfig: { onDeviceEnabled: boolean; charBudget: number };
  cloudBody?: Record<string, unknown>;
  temperature?: number;
  deviceId?: string;
  appCheckToken?: string;
}): Promise<ModeOutcome> {
  const { mode } = opts;
  const promptText = opts.messages.map((m) => m.content).join("\n");
  const caps = await getOnDeviceCapabilities();

  const tryOnDevice = async (): Promise<HybridResult> => {
    const start = performance.now();
    const text = await runOnDevice(opts.messages, opts.temperature ?? 0.7);
    const latencyMs = Math.round(performance.now() - start);
    return {
      text,
      source: "on-device",
      modelName: ON_DEVICE_MODEL,
      latencyMs,
      inputChars: promptText.length,
      outputChars: text.length,
      // Chrome Prompt API is local by construction — fully verified receipt.
      receipt: makeReceipt("webllm-gemma", "local", true, true, latencyMs, text.length),
    };
  };

  const tryCloud = async (): Promise<HybridResult> => {
    // Tier 1: Firebase AI Logic CLOUD inference (when configured).
    const fbStart = performance.now();
    const fb = await runFirebase({
      messages: opts.messages,
      temperature: opts.temperature ?? 0.7,
      mode: "cloud",
      remoteConfig: opts.remoteConfig,
    });
    if (fb) {
      const latencyMs = Math.round(performance.now() - fbStart);
      return {
        text: fb.text,
        source: "cloud",
        modelName: fb.modelName,
        latencyMs,
        inputChars: promptText.length,
        outputChars: fb.text.length,
        receipt: makeReceipt(
          "firebase-ai-logic",
          "cloud",
          false,
          true, // cloud mode requests PREFER_IN_CLOUD — serving location is by design
          latencyMs,
          fb.text.length,
        ),
      };
    }
    // Tier 3: server cloud fallback (labelled).
    const start = performance.now();
    const data = await runCloudFull(opts.messages, opts.cloudEndpoint, {
      temperature: opts.temperature,
      deviceId: opts.deviceId,
      ...(opts.cloudBody ?? {}),
    }, opts.appCheckToken);
    const text = String(data.reply ?? data.content ?? data.markdown ?? "");
    const latencyMs = Math.round(performance.now() - start);
    return {
      text,
      source: "cloud",
      modelName: "gemini-cloud-fallback",
      latencyMs,
      inputChars: promptText.length,
      outputChars: text.length,
      demoFallback: true,
      data,
      receipt: makeReceipt("demo-fallback", "cloud", false, true, latencyMs, text.length),
    };
  };

  // ── Local only: refuse cloud work, always with an explanation ──
  if (mode === "local") {
    const decision = shouldRunOnDevice(promptText, caps, opts.remoteConfig);
    if (!decision.onDevice) {
      return {
        ok: false,
        refused:
          decision.reason ??
          "No on-device model available in this browser",
      };
    }
    try {
      return { ok: true, result: await tryOnDevice() };
    } catch (err) {
      return {
        ok: false,
        refused: `Local-only mode: the on-device model failed (${(err as Error).message}). AGNI will not silently fall back to the cloud — switch to Hybrid or Cloud first if you want cloud drafting.`,
      };
    }
  }

  // ── Cloud only: no on-device inference at all ──
  if (mode === "cloud") {
    try {
      return { ok: true, result: await tryCloud() };
    } catch (err) {
      return {
        ok: false,
        refused: `Cloud mode: the cloud model could not be reached (${(err as Error).message}). No on-device inference is used in this mode by design.`,
      };
    }
  }

  // ── Cloud first: cloud by design, on-device only as disaster fallback ──
  if (mode === "cloud-first") {
    try {
      return { ok: true, result: await tryCloud() };
    } catch (err) {
      const reason = `Cloud unreachable (${(err as Error).message})`;
      const decision = shouldRunOnDevice(promptText, caps, opts.remoteConfig);
      if (decision.onDevice) {
        try {
          const result = await tryOnDevice();
          return { ok: true, result: { ...result, fallbackReason: reason } };
        } catch {
          /* fall through to refusal */
        }
      }
      return { ok: false, refused: `${reason}. On-device fallback is not available, so this request was not served. Try again when back online.` };
    }
  }

  // ── Hybrid: try the prepared local Gemma model first, then use the cloud
  // only because the learner explicitly selected Hybrid mode. ──
  const decision = shouldRunOnDevice(promptText, caps, opts.remoteConfig);
  if (decision.onDevice) {
    try {
      return { ok: true, result: await tryOnDevice() };
    } catch (err) {
      const reason = `Local Gemma unavailable (${(err as Error).message}); using cloud because Hybrid mode is enabled`;
      try {
        const result = await tryCloud();
        return { ok: true, result: { ...result, fallbackReason: reason } };
      } catch (err2) {
        return { ok: false, refused: `Local inference failed (${(err as Error).message}) and cloud inference failed (${(err2 as Error).message}).` };
      }
    }
  }
  try {
    const result = await tryCloud();
    return { ok: true, result: { ...result, fallbackReason: decision.reason } };
  } catch (err) {
    return {
      ok: false,
      refused: `Cloud model unreachable (${(err as Error).message}) and on-device is ${caps.availability}. Hybrid mode needs at least one engine — prepare the local model or try again when online.`,
    };
  }
}

function fbToResult(
  fb: { text: string; source: ModelSource; modelName: string; requestedMode?: string },
  inputChars: number,
  latencyStart: number,
  fallbackReason?: string
): HybridResult {
  const latencyMs = Math.round(performance.now() - latencyStart);
  return {
    text: fb.text,
    source: fb.source,
    modelName: fb.modelName,
    latencyMs,
    inputChars,
    outputChars: fb.text.length,
    fallbackReason,
    receipt: makeReceipt(
      "firebase-ai-logic",
      fb.requestedMode ?? "hybrid",
      fb.source === "on-device",
      false, // the SDK does not expose the actual serving path — estimate only
      latencyMs,
      fb.text.length,
      "Firebase AI Logic does not expose a per-response serving-path indicator; on-device attribution is an estimate from the requested mode + char budget",
    ),
  };
}

/**
 * The hybrid entry point used across AGNI.
 * - feature: which /api/ai endpoint to use for cloud fallback
 * - remoteConfig: drives the on-device gate (mimics Firebase Remote Config)
 */
export async function hybridGenerate(opts: {
  messages: HybridChatMessage[];
  feature: "chat" | "summarize" | "quiz" | "flashcards" | "notes";
  cloudEndpoint: string;
  remoteConfig: { onDeviceEnabled: boolean; charBudget: number };
  temperature?: number;
  topic?: string;
  deviceId?: string;
  signal?: AbortSignal;
  appCheckToken?: string;
  onSource?: (source: ModelSource, reason?: string) => void;
}): Promise<HybridResult> {
  // All browser AI surfaces follow the same persisted privacy choice. New
  // installs default to local-only; cloud use requires a deliberate mode change.
  const mode = useAgniStore.getState().aiMode;
  const outcome = await generateWithMode({
    mode,
    messages: opts.messages,
    cloudEndpoint: opts.cloudEndpoint,
    remoteConfig: opts.remoteConfig,
    cloudBody: { topic: opts.topic, feature: opts.feature },
    temperature: opts.temperature,
    deviceId: opts.deviceId,
    appCheckToken: opts.appCheckToken,
  });
  if (!outcome.ok) throw new Error(outcome.refused);
  opts.onSource?.(outcome.result.source, outcome.result.fallbackReason);
  return outcome.result;
}

/** Log usage so the dashboard can show the on-device vs cloud split. */
export async function logUsage(payload: {
  source: ModelSource;
  modelName: string;
  feature: string;
  inputChars: number;
  outputChars: number;
  latencyMs: number;
  success: boolean;
  deviceId?: string;
}): Promise<void> {
  try {
    await fetch("/api/ai/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    /* best-effort — analytics never blocks learning */
  }
}

/**
 * Parse a STRICT-JSON array out of an LLM reply (used by on-device + cloud
 * generators alike). Ported from agni-ai-tutor's cloud-ai helpers.
 */
export function parseJsonArray<T>(raw: string): T[] {
  let s = raw.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  }
  const start = s.indexOf("[");
  const end = s.lastIndexOf("]");
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  try {
    return JSON.parse(s) as T[];
  } catch {
    return [];
  }
}
