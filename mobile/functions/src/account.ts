import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";
import { db, userDoc } from "./guards.js";

const SUBCOLLECTIONS = [
  "progress",
  "attempts",
  "notes",
  "decks",
  "cards",
  "tutorMessages",
  "sessions",
  "usage",
  "consents",
  "opJournal",
  "doubts",
];

/**
 * Erasure for a DPDP/GDPR delete request.
 *
 * Order matters: the cloud copy goes first, the Auth record last. If the Auth
 * deletion fails the learner can retry; if it succeeded first and the data
 * deletion failed, the data would be orphaned with no owner able to remove it.
 */
export async function deleteAccount(uid: string): Promise<{ deleted: number; storageObjects: number }> {
  let deleted = 0;

  for (const name of SUBCOLLECTIONS) {
    deleted += await deleteCollection(userDoc(uid).collection(name));
  }

  // Community content is detached, not deleted: a doubt thread belongs to the
  // people who answered it, so the author reference is anonymised.
  const doubts = await db().collection("doubts").where("authorId", "==", uid).get();
  for (const doc of doubts.docs) {
    await doc.ref.set({ authorId: "deleted-user", authorName: "Deleted learner" }, { merge: true });
  }

  const authoredAnswers = await db().collectionGroup("answers").where("authorId", "==", uid).get();
  for (let offset = 0; offset < authoredAnswers.docs.length; offset += 400) {
    const batch = db().batch();
    for (const answer of authoredAnswers.docs.slice(offset, offset + 400)) {
      batch.update(answer.ref, { authorId: "deleted-user", authorName: "Deleted learner" });
    }
    await batch.commit();
  }

  const leaderboard = await db().collection("leaderboard").doc(uid).get();
  if (leaderboard.exists) {
    await leaderboard.ref.delete();
    deleted += 1;
  }

  await db().collection("quotas").doc(uid).delete().catch(() => undefined);
  await userDoc(uid).delete();
  deleted += 1;

  const storageObjects = await deleteStoragePrefix(`users/${uid}/`);
  await getAuth().deleteUser(uid);

  return { deleted, storageObjects };
}

async function deleteCollection(ref: FirebaseFirestore.CollectionReference, batchSize = 200): Promise<number> {
  let total = 0;
  for (;;) {
    const snapshot = await ref.limit(batchSize).get();
    if (snapshot.empty) return total;
    const batch = db().batch();
    for (const doc of snapshot.docs) {
      for (const nested of await doc.ref.listCollections()) {
        total += await deleteCollection(nested, batchSize);
      }
      batch.delete(doc.ref);
      total += 1;
    }
    await batch.commit();
  }
}

async function deleteStoragePrefix(prefix: string): Promise<number> {
  const bucket = getStorage().bucket();
  const [files] = await bucket.getFiles({ prefix });
  await Promise.all(files.map((file) => file.delete()));
  return files.length;
}

/** Full export of everything AGNI holds about a learner. */
export async function exportData(uid: string) {
  const payload: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    profile: (await userDoc(uid).get()).data() ?? {},
    collections: {},
  };
  const collections: Record<string, unknown[]> = {};
  for (const name of SUBCOLLECTIONS) {
    const snapshot = await userDoc(uid).collection(name).limit(1000).get();
    collections[name] = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
  payload.collections = collections;
  return payload;
}
