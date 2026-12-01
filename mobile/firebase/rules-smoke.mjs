// Exercise the security rule boundary against the local Auth + Firestore
// emulators. Run through `firebase emulators:exec --only auth,firestore ...`.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const projectId = process.env.GCLOUD_PROJECT || "demo-agni";
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";

const authResponse = await fetch(
  `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`,
  {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  },
);
const authBody = await authResponse.text();
assert.equal(authResponse.ok, true, `Auth emulator sign-up failed: ${authBody}`);
const { idToken, localId } = JSON.parse(authBody);

const writeUrl = new URL(
  `http://${firestoreHost}/v1/projects/${projectId}/databases/(default)/documents/users/${localId}/notes`,
);
writeUrl.searchParams.set("documentId", `rule-smoke-${randomUUID()}`);
const writeResponse = await fetch(writeUrl, {
  method: "POST",
  headers: {
    authorization: `Bearer ${idToken}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    fields: {
      payload: { mapValue: { fields: { updatedAt: { stringValue: new Date().toISOString() } } } },
      updatedAt: { stringValue: new Date().toISOString() },
      deviceId: { stringValue: "rules-smoke" },
      deleted: { booleanValue: false },
    },
  }),
});
const writeBody = await writeResponse.text();
assert.equal(writeResponse.status, 403, `Direct Firestore write was not denied: ${writeBody}`);
console.log("Firestore emulator denies direct client writes to the user tree.");
