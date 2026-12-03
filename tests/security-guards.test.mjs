import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { matchesAppCheckProject } from "../src/lib/server/app-check-claims.ts";
import { SyncBodySchema } from "../src/lib/server/sync-schema.ts";
import { sanitizeCloudSyncOps } from "../src/lib/offline/sanitize-sync.ts";

const port = Number(process.env.AGNI_TEST_PORT || 3099);
const baseUrl = process.env.TEST_BASE_URL || `http://127.0.0.1:${port}`;
let server;

before(async () => {
  if (process.env.TEST_BASE_URL) return;
  server = spawn(process.execPath, ["scripts/start-standalone.mjs"], {
    env: { ...process.env, NODE_ENV: "production", PORT: String(port), HOSTNAME: "127.0.0.1" },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i += 1) {
    if (server.exitCode !== null) throw new Error(`Production server exited with code ${server.exitCode}`);
    try {
      const response = await fetch(baseUrl);
      await response.body?.cancel();
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Production server did not become ready at ${baseUrl}`);
});

after(() => {
  if (server && server.exitCode === null) server.kill("SIGTERM");
});

test("App Check requires this Firebase project's exact issuer and audience", () => {
  const project = "422596414618";
  assert.equal(matchesAppCheckProject({
    iss: `https://firebaseappcheck.googleapis.com/${project}`,
    aud: [`projects/${project}`],
  }, project), true);
  assert.equal(matchesAppCheckProject({
    iss: "https://firebaseappcheck.googleapis.com/other-project",
    aud: [`projects/${project}`],
  }, project), false);
  assert.equal(matchesAppCheckProject({
    iss: `https://firebaseappcheck.googleapis.com/${project}`,
    aud: ["projects/another-project"],
  }, project), false);
  assert.equal(matchesAppCheckProject({ iss: "https://firebaseappcheck.googleapis.com.evil/" + project, aud: [`projects/${project}`] }, project), false);
});

test("sync validates collection-specific payloads and operation limits", () => {
  const base = { deviceId: "device-1", ops: [] };
  const good = {
    ...base,
    ops: [{ col: "progress", docId: "lesson-1", op: "set", payload: { id: "lesson-1", lessonId: "lesson-1", completed: true, progressPct: 100, updatedAt: Date.now() } }],
  };
  assert.equal(SyncBodySchema.safeParse(good).success, true);
  assert.equal(SyncBodySchema.safeParse({ ...base, ops: [{ col: "unknown", docId: "x", payload: {} }] }).success, false);
  assert.equal(SyncBodySchema.safeParse({ ...base, ops: Array.from({ length: 101 }, (_, i) => ({ col: "notes", docId: String(i), payload: {} })) }).success, false);
  assert.equal(SyncBodySchema.safeParse({ ...base, ops: [{ col: "notes", docId: "n1", payload: { content: "x".repeat(25_000) } }] }).success, false);
  const privateStudio = { ...base, ops: [{ col: "studioProjects", docId: "p1", payload: { files: [{ id: "f1", name: "private.txt", include: true, content: "private body" }] } }] };
  assert.equal(SyncBodySchema.safeParse(privateStudio).success, false);
});

test("Studio attachment bodies are stripped before sync", () => {
  const [op] = sanitizeCloudSyncOps([{ col: "studioProjects", docId: "p1", op: "set", payload: { title: "Project", files: [{ id: "f1", name: "private.txt", include: true, content: "private body" }] } }]);
  assert.deepEqual(op.payload.files, [{ id: "f1", name: "private.txt", include: true }]);
  assert.equal(JSON.stringify(op).includes("private body"), false);
});

test("unauthenticated cloud AI requests fail with 401", async () => {
  for (const path of [
    "/api/ai/chat", "/api/ai/flashcards", "/api/ai/lesson-plan", "/api/ai/notes",
    "/api/ai/quiz", "/api/ai/summarize", "/api/ai/tutor", "/api/studio/draft", "/api/studio/funding",
  ]) {
    const response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "security check" }),
    });
    assert.equal(response.status, 401, `${path} should reject an anonymous request`);
    await response.body?.cancel();
  }
});

test("Remote Config writes and sync fail closed without a session", async () => {
  for (const method of ["POST", "PATCH"]) {
    const response = await fetch(`${baseUrl}/api/remote-config`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "onDeviceEnabled", value: "false" }),
    });
    assert.ok([401, 403].includes(response.status), `Remote Config ${method} returned ${response.status}`);
    await response.body?.cancel();
  }
  const sync = await fetch(`${baseUrl}/api/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deviceId: "d", ops: [] }),
  });
  assert.equal(sync.status, 401);
  await sync.body?.cancel();
});

test("release archive is not exposed as a public static download", async () => {
  const response = await fetch(`${baseUrl}/agni-master.zip`);
  const body = Buffer.from(await response.arrayBuffer());
  const isZip = body.length >= 4 && body[0] === 0x50 && body[1] === 0x4b;
  assert.equal(isZip, false, "public URL must not return the AGNI source archive");
});
