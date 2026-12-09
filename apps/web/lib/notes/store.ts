// TagWorks Notes: on-device storage (IndexedDB), browser only.
//
// Every app on tagworks.io shares one origin, so storage names carry the app
// prefix: database "tagworks-notes". When accounts arrive (/account/), this
// stays as the offline copy and a sync layer is added beside it.

import type { Note } from "./model";

export const NOTES_DB_NAME = "tagworks-notes";
const DB_VERSION = 1;
const STORE = "notes";

let opening: Promise<IDBDatabase> | null = null;

export function isStorageAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  if (!isStorageAvailable()) return Promise.reject(new Error("IndexedDB is not available"));
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NOTES_DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Another tab upgraded the schema: close so it can proceed, reopen next time.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error ?? new Error("Could not open notes storage"));
    };
    request.onblocked = () => {
      opening = null;
      reject(new Error("Notes storage is blocked by another tab"));
    };
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  return new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request ? request.result : undefined);
    transaction.onerror = () => reject(transaction.error ?? new Error("Notes storage error"));
    transaction.onabort = () => reject(transaction.error ?? new Error("Notes storage write was aborted"));
  });
}

export async function loadNotes(): Promise<Note[]> {
  return ((await run<Note[]>("readonly", (store) => store.getAll())) ?? []);
}

export async function saveNote(note: Note): Promise<void> {
  await run("readwrite", (store) => store.put(note));
}

export async function saveNotes(notes: readonly Note[]): Promise<void> {
  if (!notes.length) return;
  await run("readwrite", (store) => {
    for (const note of notes) store.put(note);
  });
}

export async function deleteNote(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id));
}

/**
 * Asks the browser not to evict our data under storage pressure.
 * Returns true when persisted, false when refused, null when unsupported.
 */
export async function requestPersistentStorage(): Promise<boolean | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return null;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
