// TagWorks Notes account sync: pure rules shared by the browser and the server.
//
// A device sends the notes it changed (or deleted) since its last sync and
// pulls every row newer than the last revision it saw. For the same note the
// newer edit wins, judged by updatedAt (the time it was edited on the device);
// a deletion counts as an edit at the moment of deleting. Storage and network
// live in store.ts and sync-client.ts; the database side is
// supabase/migrations/202612090004_notes_sync.sql.

import { MAX_BODY_LENGTH, MAX_TAGS, type Note } from "./model";

/** Changes per request (the database function refuses more than 200). */
export const SYNC_BATCH_MAX_CHANGES = 200;
/** Request body limit on the server; the client keeps batches well under it. */
export const SYNC_BODY_LIMIT = 1024 * 1024;
export const SYNC_BATCH_TARGET_BYTES = 700 * 1024;
/** Rows pulled per response. */
export const SYNC_PAGE_LIMIT = 500;
/** Live (not deleted) notes an account may keep in sync, by Notes plan. */
export const SYNC_NOTE_LIMITS: Record<string, number> = { free: 5000 };

export interface SyncChange {
  id: string;
  body: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface SyncResponse {
  applied: number;
  rejected: { id: string; reason: "invalid" | "limit" }[];
  changes: (SyncChange & { deleted: boolean })[];
  cursor: number;
  more: boolean;
}

/** A local change waiting to be sent: the note's updatedAt, or the moment it was deleted. */
export interface PendingChange {
  id: string;
  updatedAt: string;
  deleted: boolean;
}

export class InvalidSyncRequest extends Error {}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

export function noteToChange(note: Note): SyncChange {
  return { id: note.id, body: note.body, tags: note.tags, createdAt: note.createdAt, updatedAt: note.updatedAt };
}

export function changeToNote(change: SyncChange): Note {
  return { id: change.id, body: change.body, tags: [...change.tags], createdAt: change.createdAt, updatedAt: change.updatedAt };
}

/**
 * The changes to send for the pending list: the current note, or a deletion.
 * Pending entries whose note has vanished without a recorded deletion are skipped.
 */
export function pendingToChanges(pending: readonly PendingChange[], notes: ReadonlyMap<string, Note>): SyncChange[] {
  const changes: SyncChange[] = [];
  for (const item of pending) {
    const note = notes.get(item.id);
    if (note) changes.push(noteToChange(note));
    else if (item.deleted) changes.push({ id: item.id, body: "", tags: [], createdAt: item.updatedAt, updatedAt: item.updatedAt, deleted: true });
  }
  return changes;
}

/** Splits changes into requests of at most 200 items and about 700 KB each. */
export function batchChanges(changes: readonly SyncChange[], maxBytes = SYNC_BATCH_TARGET_BYTES, maxCount = SYNC_BATCH_MAX_CHANGES): SyncChange[][] {
  const batches: SyncChange[][] = [];
  let current: SyncChange[] = [];
  let size = 0;
  for (const change of changes) {
    const bytes = new TextEncoder().encode(JSON.stringify(change)).byteLength + 1;
    if (current.length && (current.length >= maxCount || size + bytes > maxBytes)) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(change);
    size += bytes;
  }
  if (current.length) batches.push(current);
  return batches;
}

/** Compares ISO times by instant ("…:00Z" equals "…:00.000Z", which the server sends back). */
export function compareStamps(a: string, b: string): number {
  return Math.sign(Date.parse(a) - Date.parse(b));
}

export interface RemotePlan {
  /** Notes to write locally. */
  save: Note[];
  /** Note ids to delete locally. */
  remove: string[];
  /** Pending entries settled by the server's copy: drop them if still at this updatedAt. */
  settle: PendingChange[];
}

/**
 * Decides what pulled rows do on this device. A row replaces the local copy
 * unless this device holds a newer edit (that edit is still pending and will
 * win on the server when sent).
 */
export function planRemoteChanges(
  rows: readonly (SyncChange & { deleted?: boolean })[],
  notes: ReadonlyMap<string, Note>,
  pending: ReadonlyMap<string, PendingChange>,
): RemotePlan {
  const plan: RemotePlan = { save: [], remove: [], settle: [] };
  for (const row of rows) {
    const local = notes.get(row.id);
    const waiting = pending.get(row.id);
    const localStamp = waiting?.updatedAt ?? local?.updatedAt;
    if (localStamp && compareStamps(localStamp, row.updatedAt) > 0) continue;
    if (waiting) plan.settle.push(waiting);
    if (row.deleted) {
      if (local) plan.remove.push(row.id);
    } else if (!local || compareStamps(local.updatedAt, row.updatedAt) !== 0 || local.body !== row.body || local.tags.join("\n") !== row.tags.join("\n")) {
      plan.save.push(changeToNote(row));
    }
  }
  return plan;
}

// ---- Server-side validation ---------------------------------------------------

function readChange(value: unknown): SyncChange {
  const item = value as Partial<SyncChange> | null;
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new InvalidSyncRequest("Each change must be an object.");
  if (typeof item.id !== "string" || item.id.length < 1 || item.id.length > 100 || CONTROL.test(item.id)) throw new InvalidSyncRequest("Invalid note id.");
  if (typeof item.updatedAt !== "string" || !ISO.test(item.updatedAt)) throw new InvalidSyncRequest("Invalid updatedAt.");
  const createdAt = typeof item.createdAt === "string" && ISO.test(item.createdAt) ? item.createdAt : item.updatedAt;
  if (item.deleted === true) return { id: item.id, body: "", tags: [], createdAt, updatedAt: item.updatedAt, deleted: true };
  if (typeof item.body !== "string" || item.body.length > MAX_BODY_LENGTH) throw new InvalidSyncRequest("Invalid body.");
  if (!Array.isArray(item.tags) || item.tags.length > MAX_TAGS
    || !item.tags.every((tag) => typeof tag === "string" && tag.length >= 1 && tag.length <= 60)) {
    throw new InvalidSyncRequest("Invalid tags.");
  }
  return { id: item.id, body: item.body, tags: [...new Set(item.tags as string[])], createdAt, updatedAt: item.updatedAt };
}

/** Validates a POST /api/notes/sync body: { cursor, changes }. */
export function parseSyncPush(value: unknown): { cursor: number; changes: SyncChange[] } {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidSyncRequest("Expected an object.");
  const body = value as { cursor?: unknown; changes?: unknown };
  const cursor = body.cursor ?? 0;
  if (typeof cursor !== "number" || !Number.isSafeInteger(cursor) || cursor < 0) throw new InvalidSyncRequest("Invalid cursor.");
  const changes = body.changes ?? [];
  if (!Array.isArray(changes) || changes.length > SYNC_BATCH_MAX_CHANGES) throw new InvalidSyncRequest("Invalid changes.");
  return { cursor, changes: changes.map(readChange) };
}

export function syncNoteLimit(plan: string): number {
  return SYNC_NOTE_LIMITS[plan] ?? SYNC_NOTE_LIMITS.free;
}
