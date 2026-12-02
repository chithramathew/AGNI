// AGNI — AgniDB: a Firestore-compatible, offline-first document engine.
//
// REAL IndexedDB architecture (v2 of the offline layer):
//   • Persistence: every document lives in an IndexedDB object store
//     ("docs", keyPath [col, id]) — dynamic collections, no schema upgrades.
//   • Memory mirror: hydrated once from IndexedDB at boot; reads are
//     synchronous from memory so the UI never blocks, writes go through to
//     IndexedDB immediately (write-through cache).
//   • Outbox: every user-data write is enqueued in the `_outbox` collection
//     (persisted in the same store) and replayed to the cloud by SyncEngine.
//   • Cross-tab: BroadcastChannel ("agni-offline") — Firestore-style
//     onSnapshot across tabs.
//   • Migration: the legacy localStorage layer (agni:v1:*) is imported once
//     on first boot, then removed.
//   • Fallback: if IndexedDB is unavailable (Safari private mode), the engine
//     degrades to a volatile in-memory backend so the app keeps working.
//
// The API mirrors firebase/firestore semantics (collection → doc →
// set/get/onSnapshot, write-through outbox). Swapping in the firebase-js SDK
// only requires re-implementing `collection()`.

import { OutboxOp } from "@/lib/types";

const BASE_DB_NAME = "agni-offline";
let activeUidScope = "anon";
const getScopedDbName = () => activeUidScope === "anon"
  ? BASE_DB_NAME
  : `${BASE_DB_NAME}:account:${activeUidScope}`;
let scopeVersion = 0;
export const accountScopeVersion = () => scopeVersion;
export const hasActiveAccountScope = () => activeUidScope !== "anon";
const DB_VERSION = 1;
const STORE = "docs"; // { col, id, doc } — keyPath ["col", "id"]
const CHANNEL = "agni-offline";
const LEGACY_PREFIX = "agni:v1"; // pre-IndexedDB localStorage layer
const LEGACY_META_KEY = `${LEGACY_PREFIX}:meta`;

// ─── Memory mirror ─────────────────────────────────────────────────────────
// col → (id → doc). Hydrated from IndexedDB at boot; reads are sync.

const memory = new Map<string, Map<string, unknown>>();
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();
const versions = new Map<string, number>();

function notify(col: string, broadcast = true) {
  versions.set(col, (versions.get(col) ?? 0) + 1);
  listeners.get(col)?.forEach((cb) => cb());
  if (broadcast && !idb) broadcastCollection(col);
}

function broadcastCollection(col: string) {
  try {
    channel?.postMessage({ kind: "notify", col });
  } catch {
    // A tab may have closed the channel during sign-out.
  }
}

/** Monotonic per-collection version — stable snapshot for useSyncExternalStore. */
export function colVersion(col: string): number {
  return versions.get(col) ?? 0;
}

function memGetCol(col: string): Map<string, unknown> {
  let m = memory.get(col);
  if (!m) {
    m = new Map();
    memory.set(col, m);
  }
  return m;
}

// ─── SSR-safe localStorage handle (legacy migration only) ─────────────────

const ls = {
  getItem(k: string): string | null {
    return typeof window === "undefined" ? null : localStorage.getItem(k);
  },
  removeItem(k: string) {
    if (typeof window !== "undefined") localStorage.removeItem(k);
  },
};

// ─── IndexedDB handle ──────────────────────────────────────────────────────

let idb: IDBDatabase | null = null;
let backend: "indexeddb" | "memory" = "memory";
let channel: BroadcastChannel | null = null;
let writeQueue: Promise<void> = Promise.resolve(); // serialize txs to avoid aborts

/** Which persistence backend the engine is running on. */
export function dbBackend(): "indexeddb" | "memory" {
  return backend;
}

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(getScopedDbName(), DB_VERSION);
    } catch {
      return resolve(null);
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: ["col", "id"] });
        store.createIndex("byCol", "col", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
}

function idbPut(col: string, id: string, doc: unknown) {
  const db = idb;
  if (!db) return;
  writeQueue = writeQueue
    .then(
      () =>
        new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(STORE, "readwrite");
            tx.objectStore(STORE).put({ col, id, doc });
            tx.oncomplete = () => {
              if (db === idb) broadcastCollection(col);
              resolve();
            };
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          } catch {
            resolve();
          }
        }),
    )
    .catch(() => void 0);
}

function idbDelete(col: string, id: string) {
  const db = idb;
  if (!db) return;
  writeQueue = writeQueue
    .then(
      () =>
        new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(STORE, "readwrite");
            tx.objectStore(STORE).delete([col, id]);
            tx.oncomplete = () => {
              if (db === idb) broadcastCollection(col);
              resolve();
            };
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          } catch {
            resolve();
          }
        }),
    )
    .catch(() => void 0);
}

function idbClear(): Promise<void> {
  return new Promise((resolve) => {
    if (!idb) return resolve();
    try {
      const tx = idb.transaction(STORE, "readwrite");
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ─── Boot: hydrate from IndexedDB + migrate legacy localStorage ────────────

function migrateLegacyLocalStorage(storeEmpty: boolean): number {
  if (typeof window === "undefined") return 0;
  let imported = 0;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(`${LEGACY_PREFIX}:`)) keys.push(k);
  }
  if (keys.length === 0) return 0;
  for (const k of keys) {
    // key shape: agni:v1:<col>:<id>   or   agni:v1:meta:<key>
    const rest = k.slice(LEGACY_PREFIX.length + 1);
    const sep = rest.indexOf(":");
    if (sep <= 0) continue;
    const col = rest.slice(0, sep);
    const id = rest.slice(sep + 1);
    try {
      const doc = JSON.parse(localStorage.getItem(k) as string);
      if (k.startsWith(`${LEGACY_META_KEY}:`)) {
        // meta doc: agni:v1:meta:<key> → { col: "_meta", id: <key>, doc }
        if (storeEmpty || !memGetCol("_meta").has(id)) {
          memGetCol("_meta").set(id, doc);
          idbPut("_meta", id, doc);
        }
      } else if (storeEmpty || !memGetCol(col).has(id)) {
        memGetCol(col).set(id, doc);
        idbPut(col, id, doc);
      }
      imported++;
    } catch {
      /* skip corrupt legacy doc */
    }
    localStorage.removeItem(k);
  }
  return imported;
}

async function boot(): Promise<void> {
  if (typeof window === "undefined") return;

  // 1. open (or fall back to memory)
  const version = scopeVersion;
  const db = await openDatabase();
  if (version !== scopeVersion) {
    db?.close();
    return;
  }
  idb = db;
  backend = idb ? "indexeddb" : "memory";

  // 2. hydrate the memory mirror from IndexedDB
  let storeEmpty = true;
  if (idb) {
    await new Promise<void>((resolve) => {
      try {
        const tx = idb!.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => {
          if (version !== scopeVersion) { resolve(); return; }
          for (const row of req.result as Array<{ col: string; id: string; doc: unknown }>) {
            memGetCol(row.col).set(row.id, row.doc);
            if (row.col !== "_meta") storeEmpty = false;
          }
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  if (version !== scopeVersion) return;

  // 3. one-time migration from the legacy localStorage layer
  const imported = activeUidScope === "anon" && backend === "indexeddb"
    ? migrateLegacyLocalStorage(storeEmpty)
    : 0;
  if (imported > 0) {
    memGetCol("_meta").set("migratedFromLS", imported);
    idbPut("_meta", "migratedFromLS", imported);
  }

  if (activeUidScope === "anon" && backend === "indexeddb" && !getMeta("legacyWhiteboardsImported", false)) {
    try {
      const legacyBoards = ls.getItem("agni-boards");
      if (legacyBoards) {
        const boards: unknown = JSON.parse(legacyBoards);
        if (Array.isArray(boards)) {
          for (const board of boards) {
            if (typeof board?.id === "string" && !memGetCol("whiteboards").has(board.id)) {
              memGetCol("whiteboards").set(board.id, board);
              idbPut("whiteboards", board.id, board);
            }
          }
          setMeta("legacyWhiteboardsImported", true);
        }
      }
    } catch {
      // Keep invalid legacy data available for manual recovery.
    }
  }

  // 4. cross-tab channel (Firestore-style multi-tab snapshots)
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(`${CHANNEL}:${getScopedDbName()}`);
      channel.onmessage = (e) => {
        const msg = e.data as { kind: string; col?: string };
        if (msg?.kind === "notify" && msg.col) {
          // another tab wrote data — refresh that collection from IndexedDB
          void refreshCollection(msg.col);
        }
      };
    } catch {
      channel = null;
    }
  }

  // 5. wake every mounted subscriber: components that rendered before
  //    hydration (empty mirror) must re-read their collections now that
  //    the IndexedDB data is in memory.
  for (const col of Array.from(memory.keys())) notify(col, false);
}

async function refreshCollection(col: string) {
  const db = idb;
  if (!db) return;
  const tx = db.transaction(STORE, "readonly");
  const req = tx.objectStore(STORE).index("byCol").getAll(col);
  req.onsuccess = () => {
    if (idb !== db) return;
    const rows = req.result as Array<{ id: string; doc: unknown }>;
    memory.set(col, new Map(rows.map(({ id, doc }) => [id, doc])));
    notify(col, false);
  };
}

/** Resolves when the current account's mirror is hydrated. */
export let localdbReady: Promise<void> =
  typeof window === "undefined" ? Promise.resolve() : boot().catch(() => void 0);

// ─── Meta (small key/value docs, persisted like everything else) ──────────

export function getMeta<T>(key: string, fallback: T): T {
  const v = memGetCol("_meta").get(key);
  return v === undefined ? fallback : (v as T);
}

export function setMeta(key: string, value: unknown) {
  memGetCol("_meta").set(key, value);
  idbPut("_meta", key, value);
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// ─── Firestore-like collection handle ──────────────────────────────────────
// Writes are ALWAYS local-first: the document lands in the memory mirror +
// IndexedDB immediately (UI never blocks on network), then the op is enqueued
// in the `_outbox` collection for the SyncEngine to flush.

const INTERNAL_COLS = ["_outbox", "_content", "_meta", "_tombstones", "whiteboards"];

export function collection<T extends { id: string }>(col: string) {
  return {
    /** All documents in the collection (offline — served from the memory mirror). */
    get(): T[] {
      return Array.from(memGetCol(col).values())
        .map((d) => ({ ...(d as object) }) as T)
        .sort((a, b) => (a.id < b.id ? -1 : 1));
    },

    getDoc(id: string): T | null {
      const d = memGetCol(col).get(id);
      return d === undefined ? null : ({ ...(d as object) } as T);
    },

    /**
     * Merge-write set (Firestore set-with-merge semantics): patches the
     * existing document with `data`, then write-throughs to memory,
     * IndexedDB, the outbox and listeners. A full document is also valid.
     */
    set(id: string, data: Partial<Omit<T, "id">>, { sync = true } = {}): T {
      const existing = memGetCol(col).get(id) as T | undefined;
      const doc = { ...existing, ...data, id } as T;
      memGetCol(col).set(id, doc);
      idbPut(col, id, doc);
      if (sync && !INTERNAL_COLS.includes(col)) enqueueOutbox(col, id, doc);
      notify(col);
      return doc;
    },

    /** Add with a generated id. */
    add(data: Omit<T, "id">, { sync = true } = {}): T {
      return collection<T>(col).set(uuid(), data, { sync });
    },

    /**
     * Delete with tombstone: the removal is recorded in `_tombstones` and a
     * `delete` op is enqueued so the deletion propagates to the cloud and
     * other devices — and cloud pulls cannot resurrect the document.
     */
    remove(id: string, { sync = true } = {}) {
      const wasTracked = !INTERNAL_COLS.includes(col);
      memGetCol(col).delete(id);
      idbDelete(col, id);
      if (wasTracked) {
        const deletedAt = Date.now();
        recordTombstone(col, id, deletedAt);
        if (sync) enqueueOutbox(col, id, { deletedAt }, "delete");
      }
      notify(col);
    },

    /** onSnapshot-style subscription. Returns unsubscribe. */
    subscribe(cb: Listener): () => void {
      if (!listeners.has(col)) listeners.set(col, new Set());
      listeners.get(col)!.add(cb);
      return () => listeners.get(col)?.delete(cb);
    },

    /** Internal: replace whole doc from a cloud pull (no outbox, but persist).
     *  Respects tombstones — a cloud copy older than a local deletion cannot
     *  resurrect the document here. */
    _put(doc: T) {
      if (isTombstoned(col, doc.id)) return;
      memGetCol(col).set(doc.id, doc);
      idbPut(col, doc.id, doc);
      notify(col);
    },
  };
}

// ─── Outbox (pending sync operations — persisted in IndexedDB) ─────────────

interface OutboxDoc {
  id: string;
  col: string;
  docId: string;
  op: "set" | "delete";
  payload: unknown;
  queuedAt: number;
  tries: number;
  nextAttemptAt?: number;
  failed?: boolean;
  revision?: string;
  updatedAt?: number;
}

/** Max automatic attempts before an op is dead-lettered (manual retry after). */
export const MAX_OUTBOX_TRIES = 8;

function enqueueOutbox(col: string, docId: string, payload: unknown, op: "set" | "delete" = "set") {
  const id = `${col}:${docId}`;
  const existing = collection<OutboxDoc>("_outbox").getDoc(id);
  const patch: Partial<OutboxDoc> = {
    col,
    docId,
    op,
    payload,
    queuedAt: existing?.queuedAt ?? Date.now(),
    tries: 0,
    revision: uuid(),
    updatedAt: Date.now(),
  };
  // a fresh write cancels any prior backoff / dead-letter for the same doc
  if (existing) {
    patch.nextAttemptAt = undefined;
    patch.failed = false;
  }
  collection<OutboxDoc>("_outbox").set(id, patch, { sync: false });
}

export function getOutbox(): OutboxOp[] {
  return collection<OutboxDoc>("_outbox")
    .get()
    .map((d) => ({ ...d }) as OutboxOp)
    .sort((a, b) => a.queuedAt - b.queuedAt);
}

/** Only ops that are due (backoff elapsed) and not dead-lettered. */
export function takeOutboxBatch(limit = 50, excludedCollections: string[] = []): OutboxOp[] {
  const now = Date.now();
  return getOutbox()
    .filter((op) => !op.failed && (op.nextAttemptAt ?? 0) <= now && !excludedCollections.includes(op.col))
    .slice(0, limit);
}

export function ackOutbox(ops: OutboxOp[], serverTime: number) {
  for (const op of ops) {
    const outbox = collection<OutboxDoc>("_outbox");
    const current = outbox.getDoc(op.id);
    if (!current || current.revision !== op.revision) continue;
    outbox.remove(op.id, { sync: false });
    if (op.op === "set" && op.col !== "learner") {
      // stamp the source doc as synced (like Firestore's hasPendingWrites → false)
      const doc = collection<{ id: string; syncedAt?: number }>(op.col).getDoc(op.docId);
      if (doc)
        collection<{ id: string; syncedAt?: number }>(op.col).set(
          op.docId,
          { syncedAt: serverTime },
          { sync: false },
        );
    }
    if (op.op === "delete") {
      // the tombstone has propagated — mark it synced (retired by pruning)
      collection<{ id: string; syncedAt?: number }>("_tombstones").set(
        `${op.col}:${op.docId}`,
        { syncedAt: serverTime },
        { sync: false },
      );
    }
  }
}

/**
 * Record a failed flush: exponential backoff (20s · 2^(tries-1), capped at
 * 10 min) so a flaky network never hammers the server; after MAX_OUTBOX_TRIES
 * the op is dead-lettered (`failed`) and waits for a manual retry.
 */
export function bumpOutboxTries(ops: OutboxOp[]) {
  for (const op of ops) {
    const existing = collection<OutboxDoc>("_outbox").getDoc(op.id);
    if (!existing || existing.revision !== op.revision) continue;
    const tries = existing.tries + 1;
    const failed = tries >= MAX_OUTBOX_TRIES;
    collection<OutboxDoc>("_outbox").set(
      op.id,
      {
        tries,
        failed,
        nextAttemptAt: failed
          ? undefined
          : Date.now() + Math.min(20_000 * 2 ** (tries - 1), 600_000),
      },
      { sync: false },
    );
  }
}

/** Manually re-arm dead-lettered ops (Sync console “Retry failed”). */
export function resetFailedOps(): number {
  const failedOps = getOutbox().filter((op) => op.failed);
  for (const op of failedOps) {
    collection<OutboxDoc>("_outbox").set(
      op.id,
      { tries: 0, failed: false, nextAttemptAt: undefined },
      { sync: false },
    );
  }
  return failedOps.length;
}

export function outboxCount(): number {
  return getOutbox().length;
}

// ─── Tombstones (deletion log — prevents resurrection, drives sync) ────────

interface TombstoneDoc {
  id: string; // `${col}:${docId}`
  col: string;
  docId: string;
  deletedAt: number;
  syncedAt?: number;
}

function recordTombstone(col: string, docId: string, deletedAt: number) {
  collection<TombstoneDoc>("_tombstones").set(
    `${col}:${docId}`,
    { col, docId, deletedAt },
    { sync: false },
  );
}

/** True when a (col, id) was deleted locally and must not reappear from a pull. */
export function isTombstoned(col: string, docId: string): boolean {
  return memGetCol("_tombstones").has(`${col}:${docId}`);
}

export function getTombstones(): TombstoneDoc[] {
  return collection<TombstoneDoc>("_tombstones").get().map((d) => ({ ...d }));
}

/** Drop synced tombstones older than the grace window (default 7 days). */
export function pruneTombstones(graceMs = 7 * 24 * 60 * 60 * 1000): number {
  const cutoff = Date.now() - graceMs;
  const gone = getTombstones().filter((t) => t.syncedAt && t.syncedAt < cutoff);
  for (const t of gone) collection<TombstoneDoc>("_tombstones").remove(t.id, { sync: false });
  return gone.length;
}

export interface OutboxStats {
  pending: number;
  failed: number;
  tombstones: number;
  pendingDeletes: number;
}

export function outboxStats(): OutboxStats {
  const ops = getOutbox();
  return {
    pending: ops.filter((o) => !o.failed).length,
    failed: ops.filter((o) => o.failed).length,
    tombstones: getTombstones().length,
    pendingDeletes: ops.filter((o) => o.op === "delete" && !o.failed).length,
  };
}

// ─── Content cache (the offline catalog pulled from the cloud) ────────────

export function getCachedBundle<T>(): T | null {
  const d = memGetCol("_content").get("catalog") as { bundle: T } | undefined;
  return d?.bundle ?? null;
}

export function putCachedBundle<T>(bundle: T) {
  const doc = { id: "catalog", bundle };
  memGetCol("_content").set("catalog", doc);
  idbPut("_content", "catalog", doc);
  notify("_content");
}

// ─── Diagnostics ──────────────────────────────────────────────────────────

/** Synchronous stats from the memory mirror (doc count + approx bytes). */
export function storageStats() {
  let bytes = 0;
  let docs = 0;
  for (const [col, m] of memory) {
    if (col === "_outbox" || col === "_content" || col === "_meta") continue;
    for (const [id, doc] of m) {
      bytes += JSON.stringify(doc ?? null).length + col.length + id.length;
      docs++;
    }
  }
  return { bytes, docs, kb: Math.round(bytes / 102.4) / 10 };
}

/** Async quota info straight from the browser (IndexedDB + friends). */
export async function storageEstimate(): Promise<{
  usage: number;
  quota: number;
  persisted: boolean;
} | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    return { usage: est.usage ?? 0, quota: est.quota ?? 0, persisted };
  } catch {
    return null;
  }
}

export function wipeLocal() {
  memory.clear();
  listeners.clear();
  versions.clear();
  void idbClear();
  // also clear any legacy keys that reappeared
  if (typeof window !== "undefined") {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(`${LEGACY_PREFIX}:`)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  }
}

/** Isolate IndexedDB storage per authenticated account UID. */
export function setActiveAccountScope(uid: string | null | undefined): Promise<void> {
  const next = uid?.trim() || "anon";
  if (next === activeUidScope) return localdbReady;
  const version = ++scopeVersion;
  activeUidScope = next;
  channel?.close();
  channel = null;
  const previousDb = idb;
  idb = null;
  backend = "memory";
  void writeQueue.then(() => previousDb?.close());
  const oldCols = Array.from(memory.keys());
  memory.clear();
  for (const col of oldCols) notify(col, false);

  localdbReady = localdbReady.then(async () => {
    if (version !== scopeVersion) return;
    await writeQueue;
    if (version !== scopeVersion) return;
    idb?.close();
    idb = null;
    channel?.close();
    channel = null;
    memory.clear();
    await boot();
  }).catch(() => void 0);
  return localdbReady;
}
