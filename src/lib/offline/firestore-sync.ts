// AGNI — real Firestore cloud synchronization.
//
// When the Firebase Web SDK is configured (NEXT_PUBLIC_FIREBASE_* env), the
// SyncEngine can replay its outbox straight into Firestore:
//   - "set" ops    → writeBatch.set(doc, data, { merge: true })  (idempotent)
//   - "delete" ops → writeBatch.delete(doc)                      (tombstone done)
// and pull learner documents back for multi-device consistency.
//
// When Firebase is NOT configured (sandbox / self-hosted), the engine uses the
// AGNI API (Prisma mirror) instead — same client contract, same outbox, no
// data loss. Selection happens in sync.ts (meta key "syncBackend").
//
// Security: firestore.rules in the repo root restricts every collection to
// request.auth.uid ownership and requires App Check. Sign in with Firebase
// Auth first (src/lib/firebase-auth.ts) before enabling the Firestore backend.

import {
  collection as fsCollection,
  doc as fsDoc,
  getDocs,
  query,
  where,
  Timestamp,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { firebaseConfigured, getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase-app";
import type { OutboxOp } from "@/lib/types";
import { accountScopeVersion, collection, getOutbox } from "./localdb";

/** Learner-owned collections that can round-trip through Firestore. */
const FIRESTORE_SYNCABLE_COLS = new Set([
  "progress",
  "attempts",
  "chats",
  "notes",
  "decks",
  "cards",
  "lesson-plans",
  "explorations",
  "studioProjects",
]);

export function firestoreSyncAvailable(): boolean {
  return firebaseConfigured && typeof window !== "undefined" && getFirebaseFirestore() !== null;
}

function stripUndefined(data: DocumentData): DocumentData {
  // Firestore rejects `undefined` values — mirror writes may carry them.
  const out: DocumentData = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/**
 * Apply a batch of outbox ops to Firestore atomically (one writeBatch).
 * Returns the number of ops applied. Throws on failure — the SyncEngine
 * keeps the ops queued and applies its retry/backoff policy.
 */
export async function flushToFirestore(ops: OutboxOp[], accountUid?: string | null): Promise<number> {
  const db: Firestore | null = getFirebaseFirestore();
  if (!db) throw new Error("Firestore not configured");
  const auth = getFirebaseAuth();
  const uid = auth?.currentUser?.uid;
  if (!uid || uid !== accountUid) throw new Error("Firestore session does not match the active account");

  let applied = 0;
  // Firestore writeBatch limit is 500; the outbox batch is 50 — one batch is enough,
  // but chunk defensively anyway.
  const CHUNK = 450;
  for (let i = 0; i < ops.length; i += CHUNK) {
    const chunk = ops.slice(i, i + CHUNK);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (!FIRESTORE_SYNCABLE_COLS.has(op.col)) continue; // internal/meta cols stay local
      const ref = fsDoc(db, op.col, op.docId);
      if (op.op === "delete") {
        batch.delete(ref);
      } else {
        const payload = stripUndefined((op.payload as DocumentData) ?? {});
        batch.set(
          ref,
          { ...payload, ...(op.col === "chats" ? { consentToCloudSync: true } : {}), deviceId: payload.deviceId ?? null, ownerUid: uid, updatedAt: new Date() },
          { merge: true },
        );
      }
      applied++;
    }
    if (auth?.currentUser?.uid !== uid) throw new Error("Firestore account changed during sync");
    await batch.commit();
  }
  return applied;
}

/**
 * Pull learner documents from Firestore into the local engine (multi-device).
 * Tombstones are respected by localdb's _put. Returns docs applied per col.
 */
export async function pullLearnerDocsFromFirestore(
  accountUid: string,
  cols: string[] = [...FIRESTORE_SYNCABLE_COLS],
): Promise<Record<string, number>> {
  const db = getFirebaseFirestore();
  if (!db) return {};
  const auth = getFirebaseAuth();
  const uid = auth?.currentUser?.uid;
  if (!uid || uid !== accountUid) return {};
  const scope = accountScopeVersion();
  const result: Record<string, number> = {};
  for (const col of cols) {
    try {
      const snap = await getDocs(query(fsCollection(db, col), where("ownerUid", "==", uid)));
      if (scope !== accountScopeVersion() || auth?.currentUser?.uid !== uid) break;
      const pending = new Set(getOutbox().filter((op) => op.col === col).map((op) => op.docId));
      let n = 0;
      for (const d of snap.docs) {
        if (pending.has(d.id)) continue;
        const data = d.data();
        const updatedAt = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : data.updatedAt;
        collection<{ id: string; updatedAt?: number }>(col)._put({
          ...data,
          id: d.id,
          updatedAt: typeof updatedAt === "number" ? updatedAt : undefined,
        });
        n++;
      }
      if (n) result[col] = n;
    } catch {
      // per-collection failure is non-fatal; next pull retries
    }
  }
  return result;
}
