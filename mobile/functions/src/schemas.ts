import { z } from "zod";
import { LIMITS, WRITABLE_COLLECTIONS } from "./config.js";

const isoDate = z.string().datetime({ offset: true });

/** Every field a client may send. Unknown keys are rejected, not ignored. */
export const syncOpSchema = z
  .object({
    opId: z.string().min(1).max(128),
    collection: z.enum(WRITABLE_COLLECTIONS),
    docId: z.string().min(1).max(128).regex(/^[A-Za-z0-9_.:-]+$/),
    kind: z.enum(["set", "delete"]),
    payload: z.record(z.string(), z.unknown()).nullable().optional(),
    baseUpdatedAt: isoDate.nullable().optional(),
    deviceId: z.string().min(1).max(128),
    createdAt: isoDate,
  })
  .strict();

export const syncPushSchema = z
  .object({
    ops: z.array(syncOpSchema).min(1).max(LIMITS.maxOpsPerBatch),
  })
  .strict();

export const syncPullSchema = z
  .object({
    cursor: z.string().max(256).nullable().optional(),
  })
  .strict();

export const tutorSchema = z
  .object({
    feature: z.enum(["tutor", "summarize", "quiz_gen", "flashcard_gen", "notes"]).optional(),
    prompt: z.string().min(1).max(LIMITS.maxPromptChars),
    mode: z.enum(["LOCAL_ONLY", "PREFER_LOCAL", "PREFER_CLOUD", "CLOUD_ONLY"]),
    context: z.string().max(8000).optional(),
  })
  .strict();

export const doubtSchema = z
  .object({
    title: z.string().min(8).max(160),
    body: z.string().max(4000),
    subject: z.string().max(60).optional(),
  })
  .strict();

export const answerSchema = z
  .object({
    doubtId: z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/),
    body: z.string().trim().min(1).max(4000),
  })
  .strict();

export const acceptAnswerSchema = z
  .object({
    doubtId: z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/),
    answerId: z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

const consentRecordSchema = z.object({
  id: z.string().min(1).max(128),
  policyVersion: z.string().min(1).max(32),
  policyHash: z.string().max(64).optional(),
  purposes: z.object({
    core_local: z.boolean(),
    cloud_ai: z.boolean(),
    analytics: z.boolean(),
    crash: z.boolean(),
    personalisation: z.boolean(),
  }).strict(),
  action: z.enum(["grant", "update", "withdraw"]),
  appVersion: z.string().max(32).optional(),
  createdAt: isoDate,
})
  .strict()
  .superRefine((record, context) => {
    if (record.action === "withdraw" && Object.values(record.purposes).some(Boolean)) {
      context.addIssue({ code: "custom", message: "A withdrawal must turn off every consent purpose.", path: ["purposes"] });
    }
  });

/** Refuse documents that would be rejected by contracts/schema.json anyway. */
export function validateDocumentPayload(collection: string, payload: unknown): void {
  if (payload === null || payload === undefined) return;
  if (typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("payload must be an object");
  }
  const record = payload as Record<string, unknown>;
  if (collection !== "doubts" && collection !== "consents" && !("updatedAt" in record)) {
    throw new Error("payload.updatedAt is required");
  }
  if (collection === "consents") consentRecordSchema.parse(record);
  for (const key of Object.keys(record)) {
    if (key.startsWith("__")) throw new Error(`reserved field ${key}`);
  }
  if (JSON.stringify(payload).length > LIMITS.maxPayloadBytes) {
    throw new Error("payload too large");
  }
}
