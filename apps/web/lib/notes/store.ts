// TagWorks Notes: on-device storage (IndexedDB), browser only.
//
// Every app on tagworks.io shares one origin, so storage names carry the app
// prefix: database "tagworks-notes". The notes here are the working copy; when
// account sync is on (sync-client.ts), "pending" lists the edits and deletions
// not yet sent and "meta" keeps which account this device syncs with.
//
// The service worker (public/notes/sw.js) reads the "notes" store for reminder
// text; keep that store's name and shape.
//
// Boards (boards.ts) live in their own stores ("boards", "cards" and
// "boardPending"), apart from the notes' text and tags. Version 4 keys cards by
// [boardId, noteId]; version 3 (only on test branches) keyed them by note id.

import type { Note } from "./model";
import type { PendingChange, RemotePlan } from "./sync";
import { boardPending, cardKey, cardPending, type Board, type BoardCard, type BoardPending, type BoardRemotePlan } from "./boards";

export const NOTES_DB_NAME = "tagworks-notes";
const DB_VERSION = 4;
const NOTES = "notes";
const PENDING = "pending";
const META = "meta";
const BOARDS = "boards";
const CARDS = "cards";
const BOARD_PENDING = "boardPending";
const SYNC_KEY = "sync";
/** Highest revision pulled from the boards endpoint (its own sequence). */
const BOARD_CURSOR_KEY = "boards-cursor";

export interface SyncState {
  /** Account id this device's notes are synced with (kept after turning sync off). */
  owner: string | null;
  email: string | null;
  enabled: boolean;
  /** Highest server revision this device has pulled. */
  cursor: number;
  lastSyncedAt: string | null;
}

export const EMPTY_SYNC_STATE: SyncState = { owner: null, email: null, enabled: false, cursor: 0, lastSyncedAt: null };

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
      if (!db.objectStoreNames.contains(NOTES)) {
        const store = db.createObjectStore(NOTES, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
      if (!db.objectStoreNames.contains(PENDING)) db.createObjectStore(PENDING, { keyPath: "id" });
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      if (!db.objectStoreNames.contains(BOARDS)) db.createObjectStore(BOARDS, { keyPath: "id" });
      // Version 3 cards (one per note) do not fit per-board columns: start them over.
      if (db.objectStoreNames.contains(CARDS) && !Array.isArray(request.transaction?.objectStore(CARDS).keyPath)) {
        db.deleteObjectStore(CARDS);
        if (db.objectStoreNames.contains(BOARD_PENDING)) db.deleteObjectStore(BOARD_PENDING);
      }
      if (!db.objectStoreNames.contains(CARDS)) db.createObjectStore(CARDS, { keyPath: ["boardId", "noteId"] });
      if (!db.objectStoreNames.contains(BOARD_PENDING)) db.createObjectStore(BOARD_PENDING, { keyPath: "key" });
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
    // An older tab still has the database open; it closes on "versionchange" and then this open succeeds.
    request.onblocked = () => undefined;
  });
  return opening;
}

type Stores = Record<string, IDBObjectStore>;

/** Runs work in one transaction; resolves with what work returned once the transaction commits. */
async function transact<T>(names: string[], mode: IDBTransactionMode, work: (stores: Stores) => () => T): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(names, mode);
    const stores = Object.fromEntries(names.map((name) => [name, transaction.objectStore(name)]));
    const result = work(stores);
    transaction.oncomplete = () => resolve(result());
    transaction.onerror = () => reject(transaction.error ?? new Error("Notes storage error"));
    transaction.onabort = () => reject(transaction.error ?? new Error("Notes storage write was aborted"));
  });
}

function pendingFor(note: Note): PendingChange {
  return { id: note.id, updatedAt: note.updatedAt, deleted: false };
}

export async function loadNotes(): Promise<Note[]> {
  return transact([NOTES], "readonly", (s) => {
    const request = s[NOTES].getAll();
    return () => request.result as Note[];
  });
}

/** The most recently edited notes on this device, newest first (reads the updatedAt index backwards). */
export async function loadRecentNotes(limit: number): Promise<Note[]> {
  return transact([NOTES], "readonly", (s) => {
    const found: Note[] = [];
    const request = s[NOTES].index("updatedAt").openCursor(null, "prev");
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || found.length >= limit) return;
      found.push(cursor.value as Note);
      cursor.continue();
    };
    return () => found;
  });
}

export async function saveNote(note: Note): Promise<void> {
  await saveNotes([note]);
}

export async function saveNotes(notes: readonly Note[]): Promise<void> {
  if (!notes.length) return;
  await transact([NOTES, PENDING], "readwrite", (s) => {
    for (const note of notes) {
      s[NOTES].put(note);
      s[PENDING].put(pendingFor(note));
    }
    return () => undefined;
  });
}

export async function deleteNote(id: string, at: Date = new Date()): Promise<void> {
  await transact([NOTES, PENDING], "readwrite", (s) => {
    s[NOTES].delete(id);
    s[PENDING].put({ id, updatedAt: at.toISOString(), deleted: true } satisfies PendingChange);
    return () => undefined;
  });
}

export async function loadPending(): Promise<PendingChange[]> {
  return transact([PENDING], "readonly", (s) => {
    const request = s[PENDING].getAll();
    return () => request.result as PendingChange[];
  });
}

export async function getSyncState(): Promise<SyncState> {
  return transact([META], "readonly", (s) => {
    const request = s[META].get(SYNC_KEY);
    return () => ({ ...EMPTY_SYNC_STATE, ...(request.result as Partial<SyncState> | undefined) });
  });
}

export async function setSyncState(patch: Partial<SyncState>): Promise<SyncState> {
  return transact([META], "readwrite", (s) => {
    let next: SyncState = EMPTY_SYNC_STATE;
    const request = s[META].get(SYNC_KEY);
    request.onsuccess = () => {
      next = { ...EMPTY_SYNC_STATE, ...(request.result as Partial<SyncState> | undefined), ...patch };
      s[META].put(next, SYNC_KEY);
    };
    return () => next;
  });
}

/** Drops pending entries the server has taken, unless they were edited again meanwhile. */
function settle(store: IDBObjectStore, items: readonly PendingChange[]) {
  for (const item of items) {
    const request = store.get(item.id);
    request.onsuccess = () => {
      const current = request.result as PendingChange | undefined;
      if (current && current.updatedAt === item.updatedAt && current.deleted === item.deleted) store.delete(item.id);
    };
  }
}

/** Marks sent changes as delivered (rejected ones for the plan limit stay pending). */
export async function settlePending(items: readonly PendingChange[]): Promise<void> {
  if (!items.length) return;
  await transact([PENDING], "readwrite", (s) => {
    settle(s[PENDING], items);
    return () => undefined;
  });
}

/**
 * Applies pulled rows and the new cursor in one transaction, so a crash never
 * leaves the cursor ahead of the notes. Notes edited again since the plan was
 * made are left alone (their pending entry is newer).
 */
export async function applyRemotePlan(plan: RemotePlan, state: Partial<SyncState>): Promise<void> {
  await transact([NOTES, PENDING, META], "readwrite", (s) => {
    for (const note of plan.save) {
      const pending = s[PENDING].get(note.id);
      pending.onsuccess = () => {
        const waiting = pending.result as PendingChange | undefined;
        if (!waiting || Date.parse(waiting.updatedAt) <= Date.parse(note.updatedAt)) s[NOTES].put(note);
      };
    }
    for (const id of plan.remove) {
      const pending = s[PENDING].get(id);
      pending.onsuccess = () => {
        const waiting = pending.result as PendingChange | undefined;
        if (!waiting || waiting.deleted || plan.settle.some((item) => item.id === id && item.updatedAt === waiting.updatedAt)) s[NOTES].delete(id);
      };
    }
    settle(s[PENDING], plan.settle);
    const meta = s[META].get(SYNC_KEY);
    meta.onsuccess = () => s[META].put({ ...EMPTY_SYNC_STATE, ...(meta.result as Partial<SyncState> | undefined), ...state }, SYNC_KEY);
    return () => undefined;
  });
}

/** First sync with an account: every note (and board and card) on this device is sent; old deletions are not. */
export async function markAllPending(): Promise<number> {
  return transact([NOTES, PENDING, BOARDS, CARDS, BOARD_PENDING, META], "readwrite", (s) => {
    let count = 0;
    s[PENDING].clear();
    const request = s[NOTES].getAll();
    request.onsuccess = () => {
      for (const note of request.result as Note[]) {
        s[PENDING].put(pendingFor(note));
        count += 1;
      }
    };
    s[BOARD_PENDING].clear();
    const boards = s[BOARDS].getAll();
    boards.onsuccess = () => { for (const board of boards.result as Board[]) s[BOARD_PENDING].put(boardPending(board)); };
    const cards = s[CARDS].getAll();
    cards.onsuccess = () => { for (const card of cards.result as BoardCard[]) s[BOARD_PENDING].put(cardPending(card)); };
    s[META].put(0, BOARD_CURSOR_KEY);
    return () => count;
  });
}

/** Switching this device to another account: notes, boards, pending edits and sync state are cleared. */
export async function clearForAccount(state: Partial<SyncState>): Promise<void> {
  await transact([NOTES, PENDING, META, BOARDS, CARDS, BOARD_PENDING], "readwrite", (s) => {
    s[NOTES].clear();
    s[PENDING].clear();
    s[BOARDS].clear();
    s[CARDS].clear();
    s[BOARD_PENDING].clear();
    s[META].put({ ...EMPTY_SYNC_STATE, ...state }, SYNC_KEY);
    s[META].put(0, BOARD_CURSOR_KEY);
    return () => undefined;
  });
}

// ---- Boards -------------------------------------------------------------------

export async function loadBoards(): Promise<{ boards: Board[]; cards: BoardCard[] }> {
  return transact([BOARDS, CARDS], "readonly", (s) => {
    const boards = s[BOARDS].getAll();
    const cards = s[CARDS].getAll();
    return () => ({ boards: boards.result as Board[], cards: cards.result as BoardCard[] });
  });
}

/** Saves a board (new or renamed) and queues it for sync. */
export async function saveBoard(board: Board): Promise<void> {
  await transact([BOARDS, BOARD_PENDING], "readwrite", (s) => {
    s[BOARDS].put(board);
    s[BOARD_PENDING].put(boardPending(board));
    return () => undefined;
  });
}

/** Saves a card (a note moved to another column) and queues it for sync. */
export async function saveCard(card: BoardCard): Promise<void> {
  await transact([CARDS, BOARD_PENDING], "readwrite", (s) => {
    s[CARDS].put(card);
    s[BOARD_PENDING].put(cardPending(card));
    return () => undefined;
  });
}

export async function loadBoardPending(): Promise<BoardPending[]> {
  return transact([BOARD_PENDING], "readonly", (s) => {
    const request = s[BOARD_PENDING].getAll();
    return () => request.result as BoardPending[];
  });
}

export async function getBoardCursor(): Promise<number> {
  return transact([META], "readonly", (s) => {
    const request = s[META].get(BOARD_CURSOR_KEY);
    return () => (typeof request.result === "number" ? request.result : 0);
  });
}

function settleBoards(store: IDBObjectStore, items: readonly BoardPending[]) {
  for (const item of items) {
    const request = store.get(item.key);
    request.onsuccess = () => {
      const current = request.result as BoardPending | undefined;
      if (current && current.updatedAt === item.updatedAt) store.delete(item.key);
    };
  }
}

/** Marks sent board changes as delivered (unless changed again meanwhile). */
export async function settleBoardPending(items: readonly BoardPending[]): Promise<void> {
  if (!items.length) return;
  await transact([BOARD_PENDING], "readwrite", (s) => {
    settleBoards(s[BOARD_PENDING], items);
    return () => undefined;
  });
}

/** Applies pulled boards and cards and the new cursor in one transaction; newer local changes are kept. */
export async function applyRemoteBoards(plan: BoardRemotePlan, cursor: number): Promise<void> {
  await transact([BOARDS, CARDS, BOARD_PENDING, META], "readwrite", (s) => {
    const keep = (key: string, updatedAt: string, write: () => void) => {
      const pending = s[BOARD_PENDING].get(key);
      pending.onsuccess = () => {
        const waiting = pending.result as BoardPending | undefined;
        if (!waiting || Date.parse(waiting.updatedAt) <= Date.parse(updatedAt)) write();
      };
    };
    for (const board of plan.boards) keep(`board:${board.id}`, board.updatedAt, () => s[BOARDS].put(board));
    for (const card of plan.cards) keep(cardKey(card.boardId, card.noteId), card.updatedAt, () => s[CARDS].put(card));
    settleBoards(s[BOARD_PENDING], plan.settle);
    s[META].put(cursor, BOARD_CURSOR_KEY);
    return () => undefined;
  });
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
