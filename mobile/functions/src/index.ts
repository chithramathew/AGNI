import { initializeApp } from "firebase-admin/app";
import { onCall, HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import type { SecretParam } from "firebase-functions/params";
import { setGlobalOptions } from "firebase-functions/v2";
import { REGION, LIMITS } from "./config.js";
import { requireAppCheck, requireCaller, userDoc } from "./guards.js";
import { pushOps, pullDocs } from "./sync.js";
import { geminiApiKey, tutor, usageSummary } from "./ai.js";
import { deleteAccount as eraseAccount, exportData as exportAllData } from "./account.js";
import { syncPullSchema, doubtSchema, answerSchema, acceptAnswerSchema } from "./schemas.js";
import { db } from "./guards.js";
import { FieldValue } from "firebase-admin/firestore";
import { AgniError } from "./types.js";
import { ZodError } from "zod";
import { enforceWriteRate } from "./ratelimit.js";

initializeApp();

setGlobalOptions({
  region: REGION,
  maxInstances: 20,
  concurrency: 40,
  memory: "512MiB",
  timeoutSeconds: 60,
});

/** Every callable enforces App Check, then identity, then the schema. */
function guarded<T>(
  name: string,
  handler: (caller: { uid: string }, request: CallableRequest) => Promise<T>,
  options: { enforceAppCheck?: boolean; secrets?: SecretParam[] } = {},
) {
  const callableOptions = {
    enforceAppCheck: options.enforceAppCheck ?? true,
    cors: true,
    region: REGION,
    ...(options.secrets ? { secrets: options.secrets } : {}),
  };
  return onCall(
    callableOptions,
    async (request) => {
      try {
        requireAppCheck(request as unknown as { app?: { appId?: string } });
        const caller = requireCaller(request);
        return await handler(caller, request);
      } catch (error) {
        if (error instanceof AgniError) {
          throw new HttpsError(error.status as never, error.message, { code: error.code });
        }
        if (error instanceof HttpsError) throw error;
        if (error instanceof ZodError) {
          throw new HttpsError("invalid-argument", "The request did not match the expected format.");
        }
        console.error(`[${name}]`, error);
        throw new HttpsError("internal", "Something went wrong. Nothing was lost — the client will retry.");
      }
    },
  );
}

export const syncPush = guarded("syncPush", async (caller, request) => {
  const ops = (request.data as { ops?: unknown })?.ops;
  const deviceId = (request.data as { deviceId?: string })?.deviceId;
  if (!Array.isArray(ops)) throw new AgniError("invalid_argument", "ops must be an array.");
  if (ops.length > LIMITS.maxOpsPerBatch) {
    throw new AgniError("invalid_argument", `At most ${LIMITS.maxOpsPerBatch} operations per batch.`);
  }
  const results = await pushOps(caller.uid, ops, deviceId);
  return { results, serverTime: new Date().toISOString() };
});

export const syncPull = guarded("syncPull", async (caller, request) => {
  const parsed = syncPullSchema.parse(request.data ?? {});
  return pullDocs(caller.uid, parsed.cursor ?? null);
});

export const aiTutor = guarded(
  "aiTutor",
  async (caller, request) => tutor(caller.uid, request.data),
  { enforceAppCheck: true, secrets: [geminiApiKey] },
);

export const aiUsage = guarded("aiUsage", async (caller) => usageSummary(caller.uid));

export const exportData = guarded("exportData", async (caller) => exportAllData(caller.uid));

export const deleteAccount = guarded("deleteAccount", async (caller) => eraseAccount(caller.uid));

// ── community doubts (online-only by design) ──────────────────────────────
export const postDoubt = guarded("postDoubt", async (caller, request) => {
  const parsed = doubtSchema.parse(request.data);
  await enforceWriteRate(caller.uid, 20);
  const now = new Date().toISOString();
  const ref = db().collection("doubts").doc();
  const profile = (await userDoc(caller.uid).get()).data() as { displayName?: string } | undefined;
  await ref.set({
    title: parsed.title,
    body: parsed.body,
    subject: parsed.subject ?? "General",
    authorId: caller.uid,
    authorName: profile?.displayName ?? "Learner",
    upvotes: 0,
    answerCount: 0,
    acceptedAnswerId: null,
    createdAt: now,
    updatedAt: now,
  });
  return { id: ref.id };
});

export const answerDoubt = guarded("answerDoubt", async (caller, request) => {
  const { doubtId, body } = answerSchema.parse(request.data);
  await enforceWriteRate(caller.uid, 20);
  const doubtRef = db().collection("doubts").doc(doubtId);
  const doubt = await doubtRef.get();
  if (!doubt.exists) throw new AgniError("not_found", "That doubt no longer exists.", "not-found");

  const profile = (await userDoc(caller.uid).get()).data() as { displayName?: string } | undefined;
  await doubtRef.collection("answers").add({
    body: body.slice(0, 4000),
    authorId: caller.uid,
    authorName: profile?.displayName ?? "Learner",
    accepted: false,
    createdAt: new Date().toISOString(),
  });
  await doubtRef.set({ answerCount: FieldValue.increment(1), updatedAt: new Date().toISOString() }, { merge: true });
  return { ok: true };
});

export const acceptAnswer = guarded("acceptAnswer", async (caller, request) => {
  const { doubtId, answerId } = acceptAnswerSchema.parse(request.data);
  const doubtRef = db().collection("doubts").doc(doubtId);
  const answerRef = doubtRef.collection("answers").doc(answerId);
  await db().runTransaction(async (tx) => {
    const doubt = await tx.get(doubtRef);
    if (!doubt.exists) throw new AgniError("not_found", "That doubt no longer exists.", "not-found");
    if ((doubt.data() as { authorId?: string }).authorId !== caller.uid) {
      throw new AgniError("forbidden", "Only the person who asked can accept an answer.", "permission-denied");
    }
    const answer = await tx.get(answerRef);
    if (!answer.exists) throw new AgniError("not_found", "That answer no longer exists.", "not-found");
    tx.update(answerRef, { accepted: true });
    tx.update(doubtRef, { acceptedAnswerId: answerId, updatedAt: new Date().toISOString() });
  });
  return { ok: true };
});
