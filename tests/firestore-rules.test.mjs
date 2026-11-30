// AGNI — Firestore security rules unit tests (run under firebase emulators:exec --only firestore)
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";

const projectId = "agni-rules-test";
const rules = readFileSync("firestore.rules", "utf8");

const testEnv = await initializeTestEnvironment({
  projectId,
  firestore: { rules, host: "127.0.0.1", port: 8080 },
});

try {
  const aliceDb = testEnv.authenticatedContext("alice").firestore();
  const bobDb = testEnv.authenticatedContext("bob").firestore();
  const anonDb = testEnv.unauthenticatedContext().firestore();

  // 1. Unauthenticated writes/reads are denied
  await assertFails(anonDb.collection("notes").doc("n1").set({ ownerUid: "alice", text: "hi" }));
  await assertFails(anonDb.collection("notes").doc("n1").get());

  // 2. Owner can create, cross-account user cannot read, update, or delete
  await assertSucceeds(aliceDb.collection("notes").doc("n1").set({ ownerUid: "alice", text: "study note" }));
  await assertFails(bobDb.collection("notes").doc("n1").get());
  await assertFails(bobDb.collection("notes").doc("n1").update({ ownerUid: "bob", text: "hijack" }));
  await assertFails(bobDb.collection("notes").doc("n1").delete());

  // 3. Owner cannot transfer ownerUid on update
  await assertFails(aliceDb.collection("notes").doc("n1").update({ ownerUid: "bob" }));

  // 4. Attempts are strictly append-only (no update, no delete, valid score 0..100)
  await assertFails(aliceDb.collection("attempts").doc("a_bad").set({ ownerUid: "alice", quizId: "q1", score: 150 }));
  await assertSucceeds(aliceDb.collection("attempts").doc("a1").set({ ownerUid: "alice", quizId: "q1", score: 80 }));
  await assertFails(aliceDb.collection("attempts").doc("a1").update({ score: 100 }));
  await assertFails(aliceDb.collection("attempts").doc("a1").delete());

  // 5. Chats and Studio projects require explicit consentToCloudSync == true
  await assertFails(aliceDb.collection("chats").doc("c1").set({ ownerUid: "alice", consentToCloudSync: false, content: "private" }));
  await assertSucceeds(aliceDb.collection("chats").doc("c1").set({ ownerUid: "alice", consentToCloudSync: true, content: "ok" }));
  await assertFails(aliceDb.collection("studioProjects").doc("s1").set({ ownerUid: "alice", consentToCloudSync: false, title: "Draft" }));
  await assertSucceeds(aliceDb.collection("studioProjects").doc("s1").set({ ownerUid: "alice", consentToCloudSync: true, title: "Shared" }));

  console.log("All Firestore security rule assertions passed.");
} finally {
  await testEnv.cleanup();
}
