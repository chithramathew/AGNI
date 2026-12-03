import { z } from "zod";

const SyncCollections = ["progress", "attempts", "chats", "learner", "decks", "cards", "studioProjects", "explorations", "lesson-plans", "notes", "ai-quizzes", "whiteboards"] as const;
const smallText = z.string().max(16_000);
const GenericPayload = z.record(z.string().max(64), z.unknown()).refine((value) => Object.keys(value).length <= 32);
const PayloadByCollection: Record<(typeof SyncCollections)[number], z.ZodType> = {
  progress: z.object({ id: z.string().max(128).optional(), lessonId: z.string().min(1).max(128), completed: z.boolean(), progressPct: z.number().min(0).max(100), updatedAt: z.number().optional(), syncedAt: z.number().optional() }).strict(),
  attempts: z.object({ id: z.string().max(128).optional(), quizId: z.string().min(1).max(128), title: z.string().max(300), score: z.number().finite(), totalMarks: z.number().finite().nonnegative(), correctCount: z.number().int().nonnegative(), wrongCount: z.number().int().nonnegative(), skippedCount: z.number().int().nonnegative(), answers: z.array(z.object({ questionId: z.string().max(128), selected: z.number().int().nullable(), correct: z.boolean() }).strict()).max(100), passed: z.boolean(), createdAt: z.number().optional(), syncedAt: z.number().optional() }).strict(),
  chats: z.object({ id: z.string().max(128).optional(), role: z.enum(["user", "assistant"]), content: smallText, createdAt: z.number().optional(), syncedAt: z.number().optional(), offline: z.boolean().optional(), modelSource: z.enum(["on-device", "cloud"]).optional(), modelName: z.string().max(120).optional(), latencyMs: z.number().finite().optional() }).strict(),
  learner: z.object({ id: z.string().max(128).optional(), name: z.string().max(120).optional(), readingLevel: z.string().max(64).optional(), grade: z.string().max(64).optional(), teachingStyle: z.string().max(64).optional(), tone: z.string().max(64).optional() }).strict(),
  decks: z.object({ id: z.string().max(128).optional(), title: z.string().max(300).optional(), subject: z.string().max(120).optional(), source: z.string().max(80).optional(), sourceRef: z.string().max(1000).nullable().optional(), createdAt: z.number().optional(), updatedAt: z.number().optional(), syncedAt: z.number().optional() }).strict(),
  cards: z.object({ id: z.string().max(128).optional(), deckId: z.string().min(1).max(128), front: z.string().max(4000), back: z.string().max(8000), stability: z.number().finite().min(0).optional(), difficulty: z.number().finite().min(0).max(10).optional(), reps: z.number().int().min(0).optional(), lapses: z.number().int().min(0).optional(), state: z.number().int().min(0).max(3).optional(), scheduledDays: z.number().finite().min(0).optional(), dueAt: z.number().finite().optional(), lastReview: z.number().finite().nullable().optional(), createdAt: z.number().optional(), updatedAt: z.number().optional(), syncedAt: z.number().optional() }).strict(),
  studioProjects: z.object({ id: z.string().max(128).optional(), title: z.string().max(300).optional(), org: z.string().max(300).optional(), community: z.string().max(300).optional(), needs: z.string().max(6000).optional(), activities: z.string().max(6000).optional(), budget: z.string().max(3000).optional(), timeline: z.string().max(3000).optional(), files: z.array(z.object({ id: z.string().max(128), name: z.string().max(300), include: z.boolean() }).strict()).max(100).optional(), drafts: z.array(z.unknown()).max(20).optional(), createdAt: z.number().optional(), updatedAt: z.number().optional(), syncedAt: z.number().nullable().optional() }).strict(),
  explorations: GenericPayload,
  "lesson-plans": GenericPayload,
  notes: GenericPayload,
  "ai-quizzes": GenericPayload,
  whiteboards: GenericPayload,
};
const SyncOpSchema = z.object({
  col: z.enum(SyncCollections),
  docId: z.string().min(1).max(128),
  op: z.enum(["set", "delete"]).optional(),
  updatedAt: z.number().finite().optional(),
  payload: z.unknown().optional(),
}).superRefine((op, ctx) => {
  if (op.op === "delete") return;
  const parsed = PayloadByCollection[op.col].safeParse(op.payload ?? {});
  if (!parsed.success) ctx.addIssue({ code: "custom", path: ["payload"], message: "invalid collection payload" });
  if (op.payload !== undefined && JSON.stringify(op.payload).length > 24_000) ctx.addIssue({ code: "custom", path: ["payload"], message: "payload too large" });
});

export const SyncBodySchema = z.object({
  accountId: z.string().min(1).max(128).optional(),
  deviceId: z.string().min(1).max(128),
  ops: z.array(SyncOpSchema).max(100),
  cloudChatSyncConsent: z.boolean().optional().default(false),
  learner: z.object({
    name: z.string().max(120).optional(),
    readingLevel: z.string().max(64).optional(),
    grade: z.string().max(64).optional(),
    teachingStyle: z.string().max(64).optional(),
    tone: z.string().max(64).optional(),
  }).optional(),
});
