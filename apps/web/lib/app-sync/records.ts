// Opt-in account sync for the small everyday apps (Account Book, Health Routine, Subscriptions):
// pure rules shared by the browser and the server, kept free of React and storage.
//
// Each app keeps its whole state in the browser as before. For sync, the state is
// split into small records (one entry, one routine, one day's weight…) by the app's
// adapter (app/<app>/records.ts). A device sends the records it changed since its
// last sync and pulls every record newer than the last revision it saw. For the
// same record the newer edit wins, judged by updatedAt (the time it changed on the
// device); a deletion counts as an edit at the moment of deleting and stays on the
// server as a tombstone, so an older copy cannot bring the record back.
//
// Notes keeps its own sync (lib/notes/sync.ts); these apps never share its data,
// endpoint or tables, nor each other's. The database side is
// supabase/migrations/202612170001_accountbook_healthroutine_sync.sql and
// 202701010001_subscriptions_sync.sql.

export const SYNC_APPS = ["accountbook", "healthroutine", "subscriptions"] as const;
export type SyncApp = (typeof SYNC_APPS)[number];

/** Changes per request (the database function refuses more than 200). */
export const SYNC_BATCH_MAX_CHANGES = 200;
/** Request body limit on the server; the client keeps batches well under it. */
export const SYNC_BODY_LIMIT = 1024 * 1024;
export const SYNC_BATCH_TARGET_BYTES = 600 * 1024;
/** Records pulled per response. */
export const SYNC_PAGE_LIMIT = 500;
/** Live (not deleted) records an account may keep, per app. */
export const SYNC_RECORD_LIMIT = 50_000;
/** One record's JSON (the table refuses more than 4000 bytes). */
export const MAX_RECORD_BYTES = 3000;
export const MAX_RECORD_ID = 120;

/**
 * The stamp given to records imported from a device on its first sync. It is older
 * than any real edit, so where the account already has the same record (the
 * settings, a day's weight), the account's copy is kept; records only this device
 * has (entries, routines… with their own ids) are added.
 */
export const IMPORT_STAMP = "2000-01-01T00:00:00.000Z";

/** A record's data: any JSON object the app's adapter accepts. */
export type RecordData = Record<string, unknown>;
export type Records = Map<string, RecordData>;

export interface RecordChange {
  id: string;
  data: RecordData | null;
  updatedAt: string;
  deleted?: boolean;
}

export interface RemoteRecord {
  id: string;
  data: RecordData | null;
  updatedAt: string;
  deleted: boolean;
}

export interface SyncResponse {
  applied: number;
  rejected: { id: string; reason: "invalid" | "limit" }[];
  changes: RemoteRecord[];
  /** The account's copy of records this request sent an older edit of. */
  current: RemoteRecord[];
  cursor: number;
  more: boolean;
}

/** A local change waiting to be sent: when the record changed, and whether it was deleted. */
export interface PendingChange {
  updatedAt: string;
  deleted: boolean;
}
export type Pending = Record<string, PendingChange>;

/** What an app tells the sync layer about its state. */
export interface RecordAdapter<S> {
  /** The state as records (keys are stable across devices). */
  toRecords(state: S): Records;
  /** The state from records; `previous` keeps the order things were added in on this device. */
  fromRecords(records: Records, previous: S): S;
  /** Checks one record from another device or a request; null when it is not valid. */
  validate(id: string, data: unknown): RecordData | null;
  /** The stamp for a record this device just created, when it should not be "now" (see Account Book's monthly misc entry). */
  createdStamp?(id: string, data: RecordData): string | undefined;
  /** Records the person made (for "import N records?"), leaving out settings. */
  countUserRecords(records: Records): number;
}

export class InvalidSyncRequest extends Error {}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Compares ISO times by instant ("…:00Z" equals "…:00.000Z", which the server sends back). */
export function compareStamps(a: string, b: string): number {
  return Math.sign(Date.parse(a) - Date.parse(b));
}

/** A stable text form of a record, for telling whether it changed (keys sorted). */
export function recordKey(data: unknown): string {
  return JSON.stringify(data, (_key, value) => (value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : value));
}

export function isRecordId(id: unknown): id is string {
  return typeof id === "string" && id.length >= 1 && id.length <= MAX_RECORD_ID && !CONTROL.test(id);
}

/**
 * The records that differ between two states: added or changed ones, and removed
 * ones. Only what this screen changed is marked, so a stale copy in another tab
 * cannot delete records it never touched.
 */
export function diffRecords(before: Records, after: Records): { changed: string[]; removed: string[]; created: string[] } {
  const changed: string[] = [];
  const created: string[] = [];
  const removed: string[] = [];
  for (const [id, data] of after) {
    const old = before.get(id);
    if (!old) { changed.push(id); created.push(id); }
    else if (recordKey(old) !== recordKey(data)) changed.push(id);
  }
  for (const id of before.keys()) if (!after.has(id)) removed.push(id);
  return { changed, removed, created };
}

/** Adds a diff to the pending list, stamped `now` (or the adapter's stamp for new records). */
export function addPending<S>(
  pending: Pending, diff: ReturnType<typeof diffRecords>, after: Records, now: string, adapter?: Pick<RecordAdapter<S>, "createdStamp">,
): Pending {
  const next: Pending = { ...pending };
  const created = new Set(diff.created);
  for (const id of diff.changed) {
    const special = created.has(id) && !pending[id] ? adapter?.createdStamp?.(id, after.get(id)!) : undefined;
    next[id] = { updatedAt: special ?? now, deleted: false };
  }
  for (const id of diff.removed) next[id] = { updatedAt: now, deleted: true };
  return next;
}

/** Every record of the state, queued as an import (first sync with "bring these records"). */
export function importPending(records: Records): Pending {
  return Object.fromEntries([...records.keys()].map((id) => [id, { updatedAt: IMPORT_STAMP, deleted: false }]));
}

/**
 * The changes to send for the pending list: the current record, or a deletion.
 * Entries whose record vanished without a recorded deletion are skipped (and dropped by the caller).
 */
export function pendingToChanges(pending: Pending, records: Records): { changes: RecordChange[]; orphaned: string[] } {
  const changes: RecordChange[] = [];
  const orphaned: string[] = [];
  for (const [id, item] of Object.entries(pending)) {
    const data = records.get(id);
    if (data && !item.deleted) changes.push({ id, data, updatedAt: item.updatedAt });
    else if (item.deleted && !data) changes.push({ id, data: null, updatedAt: item.updatedAt, deleted: true });
    else if (item.deleted && data) changes.push({ id, data, updatedAt: item.updatedAt }); // brought back after deleting
    else orphaned.push(id);
  }
  return { changes, orphaned };
}

/** Splits changes into requests of at most 200 items and about 600 KB each. */
export function batchChanges(changes: readonly RecordChange[], maxBytes = SYNC_BATCH_TARGET_BYTES, maxCount = SYNC_BATCH_MAX_CHANGES): RecordChange[][] {
  const batches: RecordChange[][] = [];
  let current: RecordChange[] = [];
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

/** Drops pending entries the server has taken, unless the record changed again since (a newer stamp). */
export function settlePending(pending: Pending, sent: readonly RecordChange[], keep: ReadonlySet<string> = new Set()): Pending {
  const next: Pending = { ...pending };
  for (const change of sent) {
    if (keep.has(change.id)) continue;
    const item = next[change.id];
    if (item && compareStamps(item.updatedAt, change.updatedAt) === 0) delete next[change.id];
  }
  return next;
}

export interface RemotePlan {
  /** Records to write locally. */
  save: Map<string, RecordData>;
  /** Record ids to delete locally. */
  remove: string[];
  /** Pending ids settled by the server's copy (it is as new or newer). */
  settle: string[];
}

/**
 * Decides what pulled records do on this device. A record replaces the local copy
 * unless this device holds a newer edit that is still waiting to be sent (it will
 * win on the server when sent). Records the adapter rejects are left alone.
 */
export function planRemote(rows: readonly RemoteRecord[], records: Records, pending: Pending, validate: (id: string, data: unknown) => RecordData | null): RemotePlan {
  const plan: RemotePlan = { save: new Map(), remove: [], settle: [] };
  for (const row of rows) {
    if (!isRecordId(row.id)) continue;
    const waiting = pending[row.id];
    if (waiting && compareStamps(waiting.updatedAt, row.updatedAt) > 0) continue;
    if (row.deleted) {
      if (waiting) plan.settle.push(row.id);
      if (records.has(row.id)) plan.remove.push(row.id);
      plan.save.delete(row.id);
      continue;
    }
    const data = validate(row.id, row.data);
    if (!data) continue;
    if (waiting) plan.settle.push(row.id);
    const local = records.get(row.id);
    if (!local || recordKey(local) !== recordKey(data)) plan.save.set(row.id, data);
    plan.remove = plan.remove.filter((id) => id !== row.id);
  }
  return plan;
}

/** Records after a plan. */
export function applyPlan(records: Records, plan: RemotePlan): Records {
  const next = new Map(records);
  for (const id of plan.remove) next.delete(id);
  for (const [id, data] of plan.save) next.set(id, data);
  return next;
}

// ---- Server-side validation ---------------------------------------------------

function readChange(value: unknown): RecordChange {
  const item = value as Partial<RecordChange> | null;
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new InvalidSyncRequest("Each change must be an object.");
  if (!isRecordId(item.id)) throw new InvalidSyncRequest("Invalid record id.");
  if (typeof item.updatedAt !== "string" || !ISO.test(item.updatedAt) || Number.isNaN(Date.parse(item.updatedAt))) throw new InvalidSyncRequest("Invalid updatedAt.");
  if (item.deleted === true) return { id: item.id, data: null, updatedAt: item.updatedAt, deleted: true };
  return { id: item.id, data: (item.data ?? null) as RecordData | null, updatedAt: item.updatedAt };
}

/**
 * Validates a POST /api/<app>/sync body: { cursor, changes }. The request shape must be
 * right (else 400); a record the app does not accept is only rejected on its own.
 */
export function parseSyncPush(value: unknown, validate: (id: string, data: unknown) => RecordData | null): {
  cursor: number; changes: RecordChange[]; invalid: string[];
} {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidSyncRequest("Expected an object.");
  const body = value as { cursor?: unknown; changes?: unknown };
  const cursor = body.cursor ?? 0;
  if (typeof cursor !== "number" || !Number.isSafeInteger(cursor) || cursor < 0) throw new InvalidSyncRequest("Invalid cursor.");
  const raw = body.changes ?? [];
  if (!Array.isArray(raw) || raw.length > SYNC_BATCH_MAX_CHANGES) throw new InvalidSyncRequest("Invalid changes.");
  const changes: RecordChange[] = [];
  const invalid: string[] = [];
  for (const item of raw.map(readChange)) {
    if (item.deleted) { changes.push(item); continue; }
    const data = validate(item.id, item.data);
    if (!data || new TextEncoder().encode(JSON.stringify(data)).byteLength > MAX_RECORD_BYTES) invalid.push(item.id);
    else changes.push({ ...item, data });
  }
  return { cursor, changes, invalid };
}
