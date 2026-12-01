// Exercise the security rule boundary against local Auth, Firestore, and Storage
// emulators. Run through `firebase emulators:exec --only auth,firestore,storage ...`.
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

const storageHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199";
async function upload(path, contentType) {
  const url = new URL(`http://${storageHost}/v0/b/${projectId}.appspot.com/o`);
  url.searchParams.set("uploadType", "media");
  url.searchParams.set("name", path);
  return fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${idToken}`, "content-type": contentType },
    body: new Uint8Array([65, 71, 78, 73]),
  });
}

const avatar = await upload(`users/${localId}/avatars/avatar.png`, "image/png");
const avatarBody = await avatar.text();
assert.equal(avatar.status, 200, `Owner image upload should be allowed: ${avatarBody}`);

const otherOwner = await upload("users/someone-else/avatars/avatar.png", "image/png");
const otherOwnerBody = await otherOwner.text();
assert.equal(otherOwner.status, 403, `Cross-user upload should be denied: ${otherOwnerBody}`);

const unsupported = await upload(`users/${localId}/avatars/payload.svg`, "image/svg+xml");
const unsupportedBody = await unsupported.text();
assert.equal(unsupported.status, 403, `SVG upload should be denied: ${unsupportedBody}`);

const arbitraryPath = await upload(`users/${localId}/misc/file.png`, "image/png");
const arbitraryBody = await arbitraryPath.text();
assert.equal(arbitraryPath.status, 403, `Unlisted storage path should be denied: ${arbitraryBody}`);
console.log("Storage emulator enforces owner paths and the image/PDF content-type allowlist.");
