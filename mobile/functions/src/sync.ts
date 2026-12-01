import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db, requireAppCheck, requireCaller, userCollection, userDoc } from "./guards.js";
import { enforceWriteRate } from "./ratelimit.js";
import { syncOpSchema, syncPushSchema, syncPullSchema, validateDocumentPayload } from "./schemas.js";
import { resolveConflict, statusFor } from "./conflict.js";
import { LIMITS } from "./config.js";
import { AgniError, type SyncOp, type SyncResult } from "./types.js";

interface StoredDoc {
  payload: Record<string, unknown>;
  updatedAt: string;
  deviceId: string;
  deleted: boolean;
}

/**
 * Applies a batch of outbox operations for the calling learner.
 *
 * Guarantees:
 *  - ownership: documents live under `users/{uid}/…`, so one learner can never
 *    write into another's tree;
 *  - idempotency: a repeated opId is acknowledged instead of applied twice;
 *  - tombstones: a delete leaves `{ deleted: true, deletedAt }` and a later set
 *    with an older timestamp cannot resurrect the document;
 *  - determinism: conflicts resolve exactly as the clients predict.
 */
export async function pushOps(uid: string, rawOps: unknown, deviceIdHint?: string): Promise<SyncResult[]> {
  const parsed = syncPushSchema.parse({ ops: rawOps });
  if (Buffer.byteLength(JSON.stringify(parsed.ops), "utf8") > LIMITS.maxBatchBytes) {
    throw new AgniError("invalid_argument", "The sync batch is too large.");
  }
  await enforceWriteRate(uid);
  await ensureProfile(uid);

  const results: SyncResult[] = [];
  for (const op of parsed.ops as SyncOp[]) {
    results.push(await applyOp(uid, op, deviceIdHint));
  }
  return results;
}

async function applyOp(uid: string, op: SyncOp, deviceIdHint?: string): Promise<SyncResult> {
  if (deviceIdHint && op.deviceId !== deviceIdHint) {
    return { opId: op.opId, status: "rejected", detail: "device id does not match the session" };
  }
  if (op.kind === "set") {
    try {
      validateDocumentPayload(op.collection, op.payload);
    } catch (error) {
      return { opId: op.opId, status: "rejected", detail: (error as Error).message };
    }
  }

  const collection = userCollection(uid, op.collection);
  const docRef = collection.doc(op.docId);
  const journalRef = userDoc(uid).collection("opJournal").doc(op.opId);

  return db().runTransaction(async (tx) => {
    const journal = await tx.get(journalRef);
    if (journal.exists) {
      return { opId: op.opId, status: "applied", detail: "already applied" } satisfies SyncResult;
    }

    const snapshot = await tx.get(docRef);
    const remote = snapshot.exists ? (snapshot.data() as StoredDoc) : undefined;
    const payload = (op.payload ?? {}) as Record<string, unknown>;
    const incomingUpdatedAt =
      typeof payload.updatedAt === "string" ? payload.updatedAt : op.createdAt;

    if (op.kind === "delete") {
      if (remote?.deleted) {
        tx.set(journalRef, { opId: op.opId, at: FieldValue.serverTimestamp(), status: "tombstoned" });
        return { opId: op.opId, status: "tombstoned" } satisfies SyncResult;
      }
      tx.set(
        docRef,
        {
          payload: {},
          updatedAt: incomingUpdatedAt,
          deviceId: op.deviceId,
          deleted: true,
          deletedAt: incomingUpdatedAt,
        },
        { merge: true },
      );
      tx.set(journalRef, { opId: op.opId, at: FieldValue.serverTimestamp(), status: "applied" });
      return { opId: op.opId, status: "applied", serverUpdatedAt: incomingUpdatedAt } satisfies SyncResult;
    }

    if (remote) {
      const decision = resolveConflict(
        { updatedAt: incomingUpdatedAt, deviceId: op.deviceId, opId: op.opId },
        { updatedAt: remote.updatedAt, deviceId: remote.deviceId },
        remote.deleted ? { deletedAt: remote.updatedAt } : null,
      );
      const status = statusFor(decision, op.kind);
      if (status !== "applied") {
        tx.set(journalRef, { opId: op.opId, at: FieldValue.serverTimestamp(), status });
        return {
          opId: op.opId,
          status,
          serverUpdatedAt: remote.updatedAt,
          detail: `server copy is newer (${remote.updatedAt})`,
        } satisfies SyncResult;
      }
    }

    const stored: Record<string, unknown> = {
      payload,
      updatedAt: incomingUpdatedAt,
      deviceId: op.deviceId,
      deleted: false,
      schemaVersion: 1,
    };
    if (op.collection === "consents") stored.acceptedAt = FieldValue.serverTimestamp();
    tx.set(
      docRef,
      stored,
      { merge: false },
    );
    tx.set(journalRef, { opId: op.opId, at: FieldValue.serverTimestamp(), status: "applied" });

    // Do not derive shared XP/leaderboard counters from client-authored offline
    // records. Offline progress is intentionally private and can be edited by
    // its owner; a future trusted scoring system needs server-verifiable events.
    tx.set(userDoc(uid), { lastActiveAt: FieldValue.serverTimestamp() }, { merge: true });

    return { opId: op.opId, status: "applied", serverUpdatedAt: incomingUpdatedAt } satisfies SyncResult;
  });
}

/**
 * Returns the learner's documents changed after `cursor`, plus their tombstones.
 * The cursor is the server timestamp of the last page, encoded as milliseconds.
 */
export async function pullDocs(uid: string, cursor?: string | null) {
  const since = cursor ? Timestamp.fromMillis(Number(cursor)) : null;
  const documents: Record<string, Record<string, unknown>> = {};
  const tombstones: Record<string, Record<string, string>> = {};

  const collections = ["progress", "attempts", "notes", "decks", "cards", "tutorMessages", "sessions", "consents"];
  for (const name of collections) {
    let query = userCollection(uid, name).limit(LIMITS.maxPullDocs);
    if (since) query = query.where("updatedAt", ">", since.toDate().toISOString());
    const snapshot = await query.get();
    for (const doc of snapshot.docs) {
      const data = doc.data() as StoredDoc & { deletedAt?: string };
      if (data.deleted) {
        tombstones[name] ??= {};
        tombstones[name]![doc.id] = data.deletedAt ?? data.updatedAt;
      } else {
        documents[name] ??= {};
        documents[name]![doc.id] = JSON.stringify(data.payload);
      }
    }
  }

  return {
    documents,
    tombstones,
    cursor: String(Date.now()),
    serverTime: new Date().toISOString(),
  };
}

/** Creates the profile document on first write so rules and quotas have a target. */
export async function ensureProfile(uid: string): Promise<void> {
  const ref = userDoc(uid);
  const snapshot = await ref.get();
  if (snapshot.exists) return;
  await ref.set(
    {
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      xp: 0,
      streak: 0,
      schemaVersion: 1,
      consentVersion: null,
      deleted: false,
    },
    { merge: true },
  );
}

export function assertOwnership(uid: string, docUid: string): void {
  if (uid !== docUid) {
    throw new AgniError("forbidden", "You can only read your own documents.", "permission-denied");
  }
}
