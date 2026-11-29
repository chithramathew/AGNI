import { openAgniDB, requestResult, type LocalNote, type OutboxEvent } from "./db";

import { nextMutationTime } from "./outbox-policy";

const makeId = () => crypto.randomUUID();
function queue(tx: IDBTransaction, event: Omit<OutboxEvent, "createdAt">) {
  const meta = tx.objectStore("meta");
  const clock = meta.get("mutationClock");
  clock.onsuccess = () => {
    const createdAt = nextMutationTime(clock.result?.value ?? 0, Date.now());
    meta.put({ key: "mutationClock", value: createdAt });
    tx.objectStore("outbox").put({ ...event, createdAt });
  };
}
function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}
export function createNotesRepository(userId: string) {
 return {
  async list(): Promise<LocalNote[]> {
    const db = await openAgniDB(userId);
    const values = await requestResult<LocalNote[]>(db.transaction("notes").objectStore("notes").getAll());
    return values.sort((a,b) => Number(b.pinned)-Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  },
  async get(id: string): Promise<LocalNote | undefined> {
    const db = await openAgniDB(userId);
    return requestResult<LocalNote | undefined>(db.transaction("notes").objectStore("notes").get(id));
  },
  async save(input: Partial<LocalNote> & { title: string; id?: string }): Promise<LocalNote> {
    const db = await openAgniDB(userId);
    const id = input.id ?? makeId();
    const tx = db.transaction(["notes", "outbox", "meta"], "readwrite");
    const store = tx.objectStore("notes");
    const done = committed(tx);
    let note: LocalNote;
    const req = store.get(id);
    req.onsuccess = () => {
      const prior = req.result as LocalNote | undefined;
      const content = input.content ?? prior?.content ?? "";
      note = {
        id, title: input.title, content,
        summary: input.summary === undefined ? prior?.summary ?? null : input.summary,
        subject: input.subject ?? prior?.subject ?? "General", pinned: input.pinned ?? prior?.pinned ?? false,
        charCount: content.length, updatedAt: new Date().toISOString(), revision: (prior?.revision ?? 0) + 1, syncState: "pending",
      };
      store.put(note);
      queue(tx, { id: makeId(), entity: "note", entityId: id, operation: "upsert", payload: { ...note }, attempts: 0, status: "pending" });
    };
    await done;
    return note!;
  },
  async remove(id: string): Promise<void> {
    const db = await openAgniDB(userId);
    const tx = db.transaction(["notes", "outbox", "meta"], "readwrite");
    const done = committed(tx);
    tx.objectStore("notes").delete(id);
    queue(tx, { id: makeId(), entity: "note", entityId: id, operation: "delete", attempts: 0, status: "pending" });
    await done;
  },
  async importServerNotes(notes: Array<Omit<LocalNote,"revision"|"syncState"> & Partial<Pick<LocalNote,"revision"|"syncState">>>) {
    const db = await openAgniDB(userId);
    const tx = db.transaction(["notes", "outbox"], "readwrite");
    const pending = tx.objectStore("outbox").getAll();
    const store = tx.objectStore("notes");
    pending.onsuccess = () => {
    const protectedIds = new Set((pending.result as OutboxEvent[]).map(e => e.entityId));
    for (const remote of notes) {
      if (protectedIds.has(remote.id)) continue;
      const req = store.get(remote.id);
      req.onsuccess = () => {
        const local = req.result as LocalNote | undefined;
        if (!local || local.syncState === "synced") store.put({ ...remote, revision: remote.revision ?? 1, syncState: "synced" });
      };
    }
    };
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
  },
};
}
