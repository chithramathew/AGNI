// Backend-side algorithm tests. These cover the parts of the contract that are
// implemented twice (server and client) and would otherwise drift silently.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveConflict, statusFor } from "../src/conflict.js";
import { redactServerSide } from "../src/ai.js";
import { acceptAnswerSchema, answerSchema, syncOpSchema, tutorSchema, validateDocumentPayload } from "../src/schemas.js";

// Tests run from the compiled output (functions/lib/test), so resolve the
// repository contract relative to the package root instead of the file.
const vectors = (name: string) =>
  JSON.parse(readFileSync(join(process.cwd(), "..", "contracts", "vectors", `${name}.json`), "utf8"));

test("conflict resolution matches the shared vectors", () => {
  const v = vectors("conflict");
  for (const c of v.cases) {
    const decision = resolveConflict(
      { updatedAt: c.local.updatedAt, deviceId: c.local.deviceId ?? "", opId: c.local.opId ?? "" },
      { updatedAt: c.remote.updatedAt, deviceId: c.remote.deviceId ?? "" },
      c.tombstone,
    );
    assert.equal(decision, c.expected, c.name);
  }
});

test("status mapping never resurrects a tombstoned document", () => {
  assert.equal(statusFor("tombstoned", "set"), "tombstoned");
  assert.equal(statusFor("remote_wins", "set"), "conflict_server_won");
  assert.equal(statusFor("remote_wins", "delete"), "stale_ignored");
  assert.equal(statusFor("local_wins", "set"), "applied");
});

test("server redaction matches the shared vectors", () => {
  const v = vectors("redaction");
  for (const c of v.cases) {
    const actual = redactServerSide(c.input);
    if (c.keepUrls) {
      // The gateway always strips URLs, even where the client keeps them.
      assert.ok(!actual.includes("http"), `${c.name}: URL survived server redaction`);
      continue;
    }
    if (c.input.includes("http")) {
      // Client keeps a [URL] token, the server removes it entirely.
      assert.ok(!actual.includes("http"), `${c.name}: URL survived server redaction`);
      assert.ok(actual.includes("[EMAIL]") || actual.includes("[PHONE]") || actual.includes("[IP]") ||
                actual.includes("[SECRET]") || actual.includes("[CARD]"), `${c.name}: nothing redacted`);
      continue;
    }
    assert.equal(actual, c.expected, c.name);
  }
});

test("server redaction removes the sensitive tokens the vectors contain", () => {
  assert.equal(redactServerSide("mail priya.sharma@example.com"), "mail [EMAIL]");
  assert.equal(redactServerSide("call 9876543210"), "call [PHONE]");
  assert.equal(redactServerSide("card 4111 1111 1111 1111"), "card [CARD]");
  assert.equal(redactServerSide("key sk-live-abcdef123456"), "key [SECRET]");
  assert.ok(!redactServerSide("server 10.0.4.19").includes("10.0.4.19"));
});

test("sync op schema rejects unknown fields and bad ids", () => {
  const base = {
    opId: "op-1",
    collection: "notes",
    docId: "note-1",
    kind: "set",
    payload: { updatedAt: new Date().toISOString() },
    deviceId: "device-1",
    createdAt: new Date().toISOString(),
  };
  assert.ok(syncOpSchema.safeParse(base).success);
  assert.ok(!syncOpSchema.safeParse({ ...base, extra: true }).success, "unknown key must be rejected");
  assert.ok(!syncOpSchema.safeParse({ ...base, collection: "secrets" }).success, "unknown collection");
  assert.ok(!syncOpSchema.safeParse({ ...base, docId: "bad id with spaces" }).success);
  assert.ok(!syncOpSchema.safeParse({ ...base, collection: "usage" }).success, "usage is server-only");
  assert.ok(!syncOpSchema.safeParse({ ...base, collection: "doubts" }).success, "community writes use callables");
});

test("consent payload validation is strict and accepts the mobile contract", () => {
  const record = {
    id: "consent-1",
    policyVersion: "2026-12-01",
    policyHash: "sha256:policy-2026-12-01",
    purposes: { core_local: true, cloud_ai: false, analytics: false, crash: false, personalisation: false },
    action: "grant",
    appVersion: "1.0.0",
    createdAt: new Date().toISOString(),
  };
  assert.doesNotThrow(() => validateDocumentPayload("consents", record));
  assert.throws(() => validateDocumentPayload("consents", { ...record, purposes: { cloud_ai: true } }));
  assert.throws(() => validateDocumentPayload("consents", { ...record, cloud_ai: true }));
  assert.throws(() => validateDocumentPayload("consents", {
    ...record,
    action: "withdraw",
    purposes: { ...record.purposes, cloud_ai: true },
  }), "withdrawal cannot leave cloud AI enabled");
});

test("community answers validate identifiers and non-empty bounded text", () => {
  assert.ok(answerSchema.safeParse({ doubtId: "doubt-1", body: "Answer" }).success);
  assert.ok(!answerSchema.safeParse({ doubtId: "../other", body: "Answer" }).success);
  assert.ok(!answerSchema.safeParse({ doubtId: "doubt-1", body: "   " }).success);
  assert.ok(acceptAnswerSchema.safeParse({ doubtId: "doubt-1", answerId: "answer_2" }).success);
  assert.ok(!acceptAnswerSchema.safeParse({ doubtId: "doubt-1", answerId: "../../answer" }).success);
});

test("tutor schema bounds the prompt length", () => {
  const ok = { prompt: "Explain photosynthesis", mode: "PREFER_CLOUD" };
  assert.ok(tutorSchema.safeParse(ok).success);
  assert.ok(!tutorSchema.safeParse({ ...ok, prompt: "x".repeat(4001) }).success);
  assert.ok(!tutorSchema.safeParse({ ...ok, mode: "ALWAYS_CLOUD" }).success);
});
