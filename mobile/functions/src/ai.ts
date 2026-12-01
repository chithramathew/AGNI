import { FieldValue } from "firebase-admin/firestore";
import { db, userCollection, userDoc } from "./guards.js";
import { consumeAiQuota } from "./ratelimit.js";
import { tutorSchema } from "./schemas.js";
import { LIMITS } from "./config.js";
import { AgniError, type TutorReply, type TutorRequest } from "./types.js";
import { defineSecret } from "firebase-functions/params";

export const geminiApiKey = defineSecret("GEMINI_API_KEY");

const SYSTEM_PROMPT = `You are AGNI, a study tutor for higher-education learners in India.
Answer in the learner's language. Be concrete, short and encouraging.
Use plain language, give one worked example when it helps, and never invent citations.
If the question is not study-related, say so briefly and steer back to learning.`;

/**
 * Cloud inference gateway.
 *
 * This function is the *only* path a client may use to reach a cloud model. It
 * enforces the daily quota, redacts again server-side (never trust the client's
 * redaction), records a usage row for the learner's own dashboard, and returns a
 * receipt the client can display.
 */
export async function tutor(uid: string, raw: unknown): Promise<TutorReply> {
  const request = tutorSchema.parse(raw) as TutorRequest;

  const consent = await readConsent(uid);
  if (!consent.cloud_ai) {
    throw new AgniError(
      "consent_required",
      "Cloud AI consent has not been granted, so this prompt was not sent to a model.",
      "permission-denied",
    );
  }

  const quota = await consumeAiQuota(uid);
  if (!quota.allowed) {
    throw new AgniError(
      "quota_exhausted",
      "Daily cloud AI budget reached. On-device and offline answers still work.",
      "resource-exhausted",
    );
  }

  const prompt = redactServerSide(request.prompt);
  const started = Date.now();
  const text = await callModel(prompt, request.context);
  const latencyMs = Date.now() - started;

  const usage = {
    feature: request.feature ?? "tutor",
    route: "cloud",
    model: LIMITS.model,
    inputChars: prompt.length,
    outputChars: text.length,
    latencyMs,
    success: true,
    createdAt: new Date().toISOString(),
  };
  await userCollection(uid, "usage").add(usage);
  await userDoc(uid).set(
    { lastAiAt: FieldValue.serverTimestamp(), aiCalls: FieldValue.increment(1) },
    { merge: true },
  );

  return {
    text,
    model: LIMITS.model,
    route: "cloud",
    verified: true,
    reason: "cloud_consent_granted",
    latencyMs,
    budgetRemaining: quota.remaining,
  };
}

async function readConsent(uid: string): Promise<Record<string, boolean>> {
  // Order by server receipt time: client clocks and payload timestamps are not
  // authoritative for a privacy choice. Invalid/legacy rows fail closed.
  const snapshot = await userDoc(uid).collection("consents").orderBy("acceptedAt", "desc").limit(1).get();
  const latest = snapshot.docs[0]?.data() as { purposes?: Record<string, boolean> } | undefined;
  const purposes = latest?.purposes;
  if (!purposes || typeof purposes.cloud_ai !== "boolean") return {};
  return purposes;
}

/**
 * Server-side redaction. Mirrors docs/ALGORITHMS.md §A6 so a client that skipped
 * its own redaction still cannot leak a phone number or an API key.
 */
export function redactServerSide(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, "[EMAIL]")
    .replace(
      /\b(?:sk-[A-Za-z0-9_\-]{8,}|AIza[0-9A-Za-z_\-]{20,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9._\-]{20,}|Bearer\s+[A-Za-z0-9._\-]{10,})\b/g,
      "[SECRET]",
    )
    .replace(/\b\d(?:[ -]?\d){12,18}\b/g, "[CARD]")
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[AADHAAR]")
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, "[PAN]")
    .replace(/\b(?:\+\d{1,3}[ -]?)?(?:\d{10}|\d{5}[ -]\d{5})\b/g, "[PHONE]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[IP]")
    // The gateway is stricter than the client: URLs never reach the model.
    .replace(/https?:\/\/[^\s<>"']+/g, "[URL]");
}

/**
 * Calls the Gemini API through the REST endpoint using the project's API key
 * from Secret Manager (`GEMINI_API_KEY`). Kept behind one function so the
 * provider can be swapped without touching the gateway.
 */
async function callModel(prompt: string, context?: string): Promise<string> {
  const apiKey = geminiApiKey.value();
  if (!apiKey) {
    throw new AgniError("ai_not_configured", "Cloud AI is not configured for this project.", "failed-precondition");
  }

  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [
      {
        role: "user",
        parts: [{ text: context ? `${prompt}\n\nContext:\n${redactServerSide(context).slice(0, 4000)}` : prompt }],
      },
    ],
    // Current Gemini 3.x models reject the legacy sampling parameters; keep
    // only the output bound supported across the stable model family.
    generationConfig: { maxOutputTokens: 1024 },
  };

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${LIMITS.model}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
    },
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new AgniError("ai_upstream_error", `Model call failed (${response.status}): ${detail.slice(0, 200)}`, "internal");
  }

  const json = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new AgniError("ai_empty", "The model returned no text.", "internal");
  return text;
}

/** Records that a learner read their usage dashboard (keeps the doc warm). */
export async function usageSummary(uid: string) {
  const snapshot = await userCollection(uid, "usage").orderBy("createdAt", "desc").limit(200).get();
  const rows = snapshot.docs.map((doc) => doc.data() as { route?: string; feature?: string; createdAt?: string });
  const byRoute: Record<string, number> = {};
  const byFeature: Record<string, number> = {};
  for (const row of rows) {
    byRoute[row.route ?? "unknown"] = (byRoute[row.route ?? "unknown"] ?? 0) + 1;
    byFeature[row.feature ?? "unknown"] = (byFeature[row.feature ?? "unknown"] ?? 0) + 1;
  }
  return { total: rows.length, byRoute, byFeature };
}

export const _internal = { readConsent, callModel };
