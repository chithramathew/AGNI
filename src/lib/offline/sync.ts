import { openAgniDB, requestResult, type OutboxEvent } from "./db";

import { planBatch, matchedAcknowledgements } from "./outbox-policy";

const running = new Map<string, Promise<{ synced: number; pending: number }>>();
export async function getOutboxCount(userId: string): Promise<number> {
  const db = await openAgniDB(userId);
  return requestResult(db.transaction("outbox").objectStore("outbox").count());
}
export function syncOutbox(userId: string) {
  const current = running.get(userId);
  if (current) return current;
  const promise = (async () => {
    // Do not send from multiple tabs at once. A crashed tab releases its lock.
    if (!navigator.onLine || !navigator.locks) return { synced: 0, pending: await getOutboxCount(userId) };
    return navigator.locks.request(`agni-sync:${userId}`, () => runSync(userId));
  })().finally(() => running.delete(userId));
  running.set(userId, promise);
  return promise;
}
async function runSync(userId: string) {
  const db = await openAgniDB(userId);
  const all = await requestResult<OutboxEvent[]>(db.transaction("outbox").objectStore("outbox").getAll());
  // Include old 'syncing' events: server receipts make interrupted sends retryable.
  const batch = planBatch(all);
  if (!batch.length) return { synced: 0, pending: 0 };
  try {
    const response = await fetch("/api/sync", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: userId, events: batch }),
      signal: AbortSignal.timeout(15000), cache: "no-store",
    });
    if (!response.ok) throw new Error(`Sync failed (${response.status})`);
    const result = await response.json() as { accepted: string[] };
    const accepted = matchedAcknowledgements(batch, result.accepted);
    const finish = db.transaction(["outbox", "notes"], "readwrite");
    for (const event of batch) {
      if (!accepted.has(event.id)) continue;
      finish.objectStore("outbox").delete(event.id);
      if (event.operation === "upsert") {
        const req = finish.objectStore("notes").get(event.entityId);
        req.onsuccess = () => {
          const note = req.result;
          if (note && note.revision === event.payload?.revision) finish.objectStore("notes").put({ ...note, syncState: "synced" });
        };
      }
    }
    await new Promise<void>((resolve, reject) => { finish.oncomplete = () => resolve(); finish.onerror = () => reject(finish.error); finish.onabort = () => reject(finish.error); });
    return { synced: accepted.size, pending: await getOutboxCount(userId) };
  } catch {
    // Keep all unacknowledged mutations durable, including lost responses.
    return { synced: 0, pending: await getOutboxCount(userId) };
  }
}
