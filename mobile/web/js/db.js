// IndexedDB document store + outbox. The browser twin of the Android Room store
// and the iOS file store: same collections, same outbox semantics.

const DB_NAME = "agni";
const DB_VERSION = 1;

export function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("documents")) {
        const store = db.createObjectStore("documents", { keyPath: ["collection", "docId"] });
        store.createIndex("byCollection", "collection");
      }
      if (!db.objectStoreNames.contains("outbox")) {
        db.createObjectStore("outbox", { keyPath: "opId" });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const tx = (db, stores, mode) => db.transaction(stores, mode);
const done = (transaction) =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });

export async function putDocument(db, doc, op) {
  const transaction = tx(db, ["documents", "outbox"], "readwrite");
  transaction.objectStore("documents").put(doc);
  transaction.objectStore("outbox").put(op);
  await done(transaction);
}

export async function allDocuments(db, collection) {
  return new Promise((resolve, reject) => {
    const request = tx(db, ["documents"], "readonly")
      .objectStore("documents")
      .index("byCollection")
      .getAll(collection);
    request.onsuccess = () => resolve(request.result.filter((doc) => !doc.deleted));
    request.onerror = () => reject(request.error);
  });
}

export async function allOps(db) {
  return new Promise((resolve, reject) => {
    const request = tx(db, ["outbox"], "readonly").objectStore("outbox").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function removeOp(db, opId) {
  const transaction = tx(db, ["outbox"], "readwrite");
  transaction.objectStore("outbox").delete(opId);
  await done(transaction);
}

export async function saveOp(db, op) {
  const transaction = tx(db, ["outbox"], "readwrite");
  transaction.objectStore("outbox").put(op);
  await done(transaction);
}

export async function getMeta(db, key) {
  return new Promise((resolve, reject) => {
    const request = tx(db, ["meta"], "readonly").objectStore("meta").get(key);
    request.onsuccess = () => resolve(request.result?.value);
    request.onerror = () => reject(request.error);
  });
}

export async function setMeta(db, key, value) {
  const transaction = tx(db, ["meta"], "readwrite");
  transaction.objectStore("meta").put({ key, value });
  await done(transaction);
}

export async function wipe(db) {
  const transaction = tx(db, ["documents", "outbox", "meta"], "readwrite");
  for (const name of ["documents", "outbox", "meta"]) transaction.objectStore(name).clear();
  await done(transaction);
}
