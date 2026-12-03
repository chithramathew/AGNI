// AGNI — SyncEngine: bridges the local Firestore-like engine and the AGNI cloud.
//
// Offline-first protocol (real IndexedDB edition):
//   1. Every mutation is local-first (memory mirror + IndexedDB, see
//      localdb.ts) + queued in the persistent outbox.
//   2. When effectively online, `flush()` POSTs the outbox to /api/sync
//      (idempotent upserts, journaled in a Firestore-style oplog server-side).
//   3. `pull()` fetches the content bundle version; on change the whole
//      catalog is re-cached locally so lessons/quizzes work fully offline.
//   4. Auto mode: flush on `online` event + every 20s; pull every 60s.
//   5. Network simulator: a session-scoped "simulate offline" switch so the
//      offline-first guarantees can be demoed without touching devtools —
//      writes queue in the outbox exactly like a real outage.
//
// All operations await `localdbReady` so the IndexedDB memory mirror is fully
// hydrated before the first push/pull decides anything.

import {
  ackOutbox,
  bumpOutboxTries,
  getCachedBundle,
  getMeta,
  getOutbox,
  localdbReady,
  accountScopeVersion,
  hasActiveAccountScope,
  outboxStats,
  putCachedBundle,
  setMeta,
  takeOutboxBatch,
  uuid,
} from "./localdb";
import { useAgniStore } from "@/lib/store";
import { ContentBundle, OutboxOp, SyncResponse, SyncStatus } from "@/lib/types";
import { flushToFirestore, firestoreSyncAvailable, pullLearnerDocsFromFirestore } from "./firestore-sync";
import { sanitizeCloudSyncOps } from "./sanitize-sync";

type SyncListener = () => void;

class SyncEngine {
  private listeners = new Set<SyncListener>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private pullTimer: ReturnType<typeof setInterval> | null = null;
  private started = false;
  private versionCounter = 0;
  private simulatedOffline = false;
  syncing = false;

  /** Monotonic version — snapshot source for useSyncExternalStore. */
  get version(): number {
    return this.versionCounter;
  }

  get deviceId(): string {
    let id = getMeta<string | null>("deviceId", null);
    if (!id) {
      id = uuid();
      setMeta("deviceId", id);
    }
    return id;
  }

  /** True when the browser reports connectivity AND the simulator is off. */
  get effectiveOnline(): boolean {
    const online = typeof navigator === "undefined" ? true : navigator.onLine;
    return online && !this.simulatedOffline;
  }

  /** Network simulator: pretend the cloud is unreachable (session-scoped). */
  setSimulatedOffline(v: boolean) {
    this.simulatedOffline = v;
    this.notify();
  }

  get isSimulatedOffline(): boolean {
    return this.simulatedOffline;
  }

  start() {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    window.addEventListener("online", this.onOnline);
    window.addEventListener("offline", this.notify);
    this.timer = setInterval(() => {
      if (this.effectiveOnline && getOutbox().length > 0) void this.flush();
    }, 20000);
    this.pullTimer = setInterval(() => {
      if (this.effectiveOnline) void this.pull({ quiet: true });
    }, 60000);
    this.notify();
  }

  stop() {
    if (!this.started) return;
    this.started = false;
    window.removeEventListener("online", this.onOnline);
    window.removeEventListener("offline", this.notify);
    if (this.timer) clearInterval(this.timer);
    if (this.pullTimer) clearInterval(this.pullTimer);
  }

  private onOnline = () => {
    this.notify();
    if (this.effectiveOnline) {
      void this.flush();
      void this.pull({ quiet: true });
    }
  };

  private notify = () => {
    this.versionCounter++;
    this.listeners.forEach((cb) => cb());
  };

  subscribe(cb: SyncListener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  status() {
    const stats = outboxStats();
    return {
      online: this.effectiveOnline,
      pending: getOutbox().length,
      syncing: this.syncing,
      lastSyncAt: getMeta<number | null>("lastSyncAt", null),
      lastPullAt: getMeta<number | null>("lastPullAt", null),
      contentVersion: getMeta<number | null>("contentVersion", null),
      backend: (getMeta<string>("syncBackend", "agni-api") as SyncStatus["backend"]) ?? "agni-api",
      failed: stats.failed,
      tombstones: stats.tombstones,
      conflicts: getMeta<number>("lastFlushConflicts", 0),
    };
  }

  /** Switch the cloud sync backend (Sync console). "firestore" requires the
   *  Firebase Web SDK config; falls back to the AGNI API when unavailable. */
  setBackend(backend: "agni-api" | "firestore"): boolean {
    if (backend === "firestore" && !firestoreSyncAvailable()) return false;
    setMeta("syncBackend", backend);
    this.notify();
    return true;
  }

  /** Push the outbox to the cloud (Firestore-like idempotent writes + deletes). */
  async flush(): Promise<{ applied: number; failed: number; conflicts: number }> {
    await localdbReady; // IndexedDB mirror hydrated before deviceId / outbox reads
    if (this.syncing || !this.effectiveOnline || !hasActiveAccountScope()) return { applied: 0, failed: 0, conflicts: 0 };
    const account = useAgniStore.getState().user;
    if (!account) return { applied: 0, failed: 0, conflicts: 0 };
    const scope = accountScopeVersion();
    const allowChatSync = useAgniStore.getState().cloudChatSync;
    const batch = takeOutboxBatch(50, allowChatSync ? [] : ["chats"]);
    if (batch.length === 0) {
      setMeta("lastSyncAt", Date.now());
      return { applied: 0, failed: 0, conflicts: 0 };
    }
    this.syncing = true;
    this.notify();
    try {
      const safeBatch = sanitizeCloudSyncOps(batch);
      let data: SyncResponse;
      if (this.status().backend === "firestore") {
        // Real Firestore path: writeBatch with merge semantics + deleteDoc.
        const applied = await flushToFirestore(safeBatch, account.firebaseUid);
        data = { ok: true, applied, serverTime: Date.now(), conflicts: 0 };
      } else {
        const res = await fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accountId: account.id, deviceId: this.deviceId, ops: safeBatch, cloudChatSyncConsent: allowChatSync }),
        });
        if (!res.ok) throw new Error(`sync failed: ${res.status}`);
        data = (await res.json()) as SyncResponse;
      }
      if (scope !== accountScopeVersion()) return { applied: data.applied, failed: 0, conflicts: data.conflicts ?? 0 };
      ackOutbox(batch, data.serverTime);
      setMeta("lastSyncAt", Date.now());
      if (data.conflicts) setMeta("lastFlushConflicts", data.conflicts);
      this.notify();
      // if more ops remain (batch > 50), keep going
      if (getOutbox().length > 0) {
        this.syncing = false;
        return this.flush();
      }
      return { applied: data.applied, failed: 0, conflicts: data.conflicts ?? 0 };
    } catch {
      if (scope === accountScopeVersion()) bumpOutboxTries(batch);
      return { applied: 0, failed: batch.length, conflicts: 0 };
    } finally {
      this.syncing = false;
      this.notify();
    }
  }

  /** Pull the content catalog; re-cache when the version changed. */
  async pull({ quiet = false } = {}): Promise<boolean> {
    await localdbReady; // don't race the hydration getAll
    if (typeof navigator !== "undefined" && !this.effectiveOnline) return false;
    const scope = accountScopeVersion();
    const accountUid = useAgniStore.getState().user?.firebaseUid;
    const local = getCachedBundle<ContentBundle>();
    const v = local?.version ?? -1;
    try {
      const res = await fetch(`/api/bootstrap?v=${v}`);
      if (!res.ok) throw new Error(`pull failed: ${res.status}`);
      const data = await res.json();
      if (scope !== accountScopeVersion()) return false;
      if (accountUid && this.status().backend === "firestore") {
        await pullLearnerDocsFromFirestore(accountUid);
        if (scope !== accountScopeVersion()) return false;
      }
      if (data.unchanged) {
        setMeta("lastPullAt", Date.now());
        this.notify();
        return false;
      }
      putCachedBundle<ContentBundle>(data as ContentBundle);
      setMeta("contentVersion", (data as ContentBundle).version);
      setMeta("lastPullAt", Date.now());
      this.notify();
      return true;
    } catch {
      if (!quiet) throw new Error("Could not reach the AGNI cloud");
      return false;
    }
  }

  /** Ensure the catalog is available offline (first run seeds the cloud too). */
  async ensureContent(): Promise<ContentBundle> {
    await localdbReady; // the cache lives in IndexedDB now
    const cached = getCachedBundle<ContentBundle>();
    if (cached) {
      // refresh in background, never block the UI
      void this.pull({ quiet: true });
      return cached;
    }
    await this.pull();
    const fresh = getCachedBundle<ContentBundle>();
    if (!fresh) throw new Error("No content available offline");
    return fresh;
  }
}

export const syncEngine = new SyncEngine();
