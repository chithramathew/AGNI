/** Native IndexedDB persistence for AGNI's browser-first learning workspace. */
export const AGNI_DB_NAME = "agni-local-v1";
export const AGNI_DB_VERSION = 1;

export type OutboxStatus = "pending" | "syncing" | "failed";
export interface OutboxEvent {
  id: string;
  entity: "note";
  entityId: string;
  operation: "upsert" | "delete";
  payload?: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  status: OutboxStatus;
  lastError?: string;
}
export interface LocalNote {
  id: string;
  title: string;
  content: string;
  summary?: string | null;
  subject: string;
  pinned: boolean;
  charCount: number;
  updatedAt: string;
  revision: number;
  syncState: "local" | "pending" | "synced" | "conflict";
}

const openings = new Map<string, Promise<IDBDatabase>>();
export function openAgniDB(userId: string): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  if (!userId) return Promise.reject(new Error("Account required for local storage."));
  const existing = openings.get(userId);
  if (existing) return existing;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(`${AGNI_DB_NAME}:${encodeURIComponent(userId)}`, AGNI_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("notes")) db.createObjectStore("notes", { keyPath: "id" });
      if (!db.objectStoreNames.contains("outbox")) {
        const store = db.createObjectStore("outbox", { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
        store.createIndex("status", "status");
      }
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); openings.delete(userId); };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error("Could not open AGNI local database."));
    request.onblocked = () => reject(new Error("AGNI local database upgrade is blocked by another tab."));
  });
  openings.set(userId, opening);
  void opening.catch(() => openings.delete(userId));
  return opening;
}

export async function withStores<T>(userId: string, names: string[], mode: IDBTransactionMode, run: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openAgniDB(userId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(names, mode);
    let result: T | undefined;
    try {
      const request = run(tx);
      if (request) request.onsuccess = () => { result = request.result; };
    } catch (error) { tx.abort(); reject(error); return; }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
  });
}

export const requestResult = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
});
