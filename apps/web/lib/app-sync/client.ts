// Opt-in account sync for the everyday apps: browser side (see records.ts for the rules).
//
// What this device knows about sync is kept next to the app's own data in
// localStorage under "tagworks-<app>-sync": which account the device's records
// belong to, whether sync is on, the last revision pulled, and the changes still
// waiting to be sent. The app's own data stays where it always was.

import {
  addPending, batchChanges, diffRecords, importPending, pendingToChanges, planRemote, settlePending,
  type Pending, type RecordAdapter, type RecordChange, type RemotePlan, type Records, type SyncApp, type SyncResponse,
} from "./records";

const MAX_ROUNDS = 1000;
const OWNER_HEADER = "x-tagworks-sync-owner";

export interface SyncUser { id: string; email: string | null }

export interface SyncMeta {
  owner: string | null;
  email: string | null;
  enabled: boolean;
  cursor: number;
  lastSyncedAt: string | null;
  pending: Pending;
}

export type SyncOutcome =
  | { status: "ok"; changed: boolean; limited: number; invalid: number }
  | { status: "signed-out" | "other-account" | "offline" | "error" };

const EMPTY: SyncMeta = { owner: null, email: null, enabled: false, cursor: 0, lastSyncedAt: null, pending: {} };

export const endpointFor = (app: SyncApp) => `/api/${app}/sync`;
export const metaKeyFor = (app: SyncApp) => `tagworks-${app}-sync`;

export function readMeta(app: SyncApp): SyncMeta {
  try {
    const raw = window.localStorage.getItem(metaKeyFor(app));
    if (!raw) return { ...EMPTY, pending: {} };
    const data = JSON.parse(raw) as Partial<SyncMeta>;
    return {
      owner: typeof data.owner === "string" ? data.owner : null,
      email: typeof data.email === "string" ? data.email : null,
      enabled: data.enabled === true && typeof data.owner === "string",
      cursor: typeof data.cursor === "number" && Number.isSafeInteger(data.cursor) && data.cursor >= 0 ? data.cursor : 0,
      lastSyncedAt: typeof data.lastSyncedAt === "string" ? data.lastSyncedAt : null,
      pending: data.pending && typeof data.pending === "object" ? data.pending : {},
    };
  } catch {
    return { ...EMPTY, pending: {} };
  }
}

/** Read-modify-write, so two tabs of the app do not undo each other's pending changes. */
export function updateMeta(app: SyncApp, change: (meta: SyncMeta) => SyncMeta): SyncMeta {
  const next = change(readMeta(app));
  try { window.localStorage.setItem(metaKeyFor(app), JSON.stringify(next)); } catch { /* storage full or blocked */ }
  return next;
}

/** Forgets every sync setting on this device (the app's own data is not touched). */
export function forgetMeta(app: SyncApp): void {
  try { window.localStorage.removeItem(metaKeyFor(app)); } catch { /* ignore */ }
}

/**
 * Notes what this screen changed between two states as pending changes, when the
 * device's records belong to an account (sync on, or paused while logged out).
 */
export function recordLocalChange<S>(app: SyncApp, adapter: RecordAdapter<S>, before: S, after: S): boolean {
  const meta = readMeta(app);
  if (!meta.owner) return false;
  const diff = diffRecords(adapter.toRecords(before), adapter.toRecords(after));
  if (!diff.changed.length && !diff.removed.length) return false;
  const afterRecords = adapter.toRecords(after);
  updateMeta(app, (current) => (current.owner === meta.owner
    ? { ...current, pending: addPending(current.pending, diff, afterRecords, new Date().toISOString(), adapter) }
    : current));
  return true;
}

/** Copies the app's saved data to a new key before the screen shows another account's records. Nothing is deleted. */
export function keepAside(storageKey: string): string | null {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return null;
    const key = `${storageKey}-kept-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    window.localStorage.setItem(key, saved);
    return key;
  } catch {
    return null;
  }
}

/** The signed-in account, null when signed out, "offline" when the server cannot be reached. */
export async function fetchSyncUser(app: SyncApp): Promise<SyncUser | null | "offline"> {
  let response: Response;
  try {
    response = await fetch(endpointFor(app), { credentials: "same-origin", cache: "no-store" });
  } catch {
    return "offline";
  }
  if (response.status === 401) return null;
  if (!response.ok) return "offline";
  const data = await response.json().catch(() => null) as { user?: SyncUser } | null;
  return data?.user?.id ? { id: data.user.id, email: data.user.email ?? null } : null;
}

/**
 * Turns sync on for this device with `user`. "import" queues every record on the
 * device; "fresh" starts with nothing queued (the caller has set the device's data
 * aside). Returns "needs-switch" when the device's records belong to another account.
 */
export function enableSync(app: SyncApp, user: SyncUser, mode: "import" | "fresh" | "resume", records: Records): "ready" | "needs-switch" {
  const meta = readMeta(app);
  if (meta.owner && meta.owner !== user.id) return "needs-switch";
  if (meta.owner) {
    updateMeta(app, (current) => ({ ...current, email: user.email, enabled: true }));
    return "ready";
  }
  updateMeta(app, () => ({
    owner: user.id, email: user.email, enabled: true, cursor: 0, lastSyncedAt: null,
    pending: mode === "import" ? importPending(records) : {},
  }));
  return "ready";
}

/** Starts over with another account (the caller has set the device's data aside). */
export function switchSync(app: SyncApp, user: SyncUser): void {
  updateMeta(app, () => ({ owner: user.id, email: user.email, enabled: true, cursor: 0, lastSyncedAt: null, pending: {} }));
}

/** Stops syncing on this device; records stay here and in the account, and later changes still wait to be sent. */
export function disableSync(app: SyncApp): void {
  updateMeta(app, (meta) => ({ ...meta, enabled: false }));
}

class SyncStop extends Error {
  constructor(readonly outcome: Exclude<SyncOutcome, { status: "ok" }>) { super(outcome.status); }
}

async function post(app: SyncApp, owner: string, cursor: number, changes: RecordChange[]): Promise<SyncResponse> {
  let response: Response;
  try {
    response = await fetch(endpointFor(app), {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "content-type": "application/json", [OWNER_HEADER]: owner },
      body: JSON.stringify({ cursor, changes }),
    });
  } catch {
    throw new SyncStop({ status: "offline" });
  }
  if (response.status === 401) throw new SyncStop({ status: "signed-out" });
  if (response.status === 409) throw new SyncStop({ status: "other-account" });
  if (!response.ok) throw new SyncStop({ status: "error" });
  const data = await response.json().catch(() => null) as SyncResponse | null;
  if (!data || !Array.isArray(data.changes) || typeof data.cursor !== "number") throw new SyncStop({ status: "error" });
  return { ...data, current: Array.isArray(data.current) ? data.current : [], rejected: Array.isArray(data.rejected) ? data.rejected : [] };
}

export interface SyncTarget {
  /** The records on screen now, or null while the app has not loaded its data. */
  getRecords(): Records | null;
  /** Applies pulled records to the screen and the device's storage. */
  apply(plan: RemotePlan): void;
  validate(id: string, data: unknown): ReturnType<RecordAdapter<unknown>["validate"]>;
}

async function syncOnce(app: SyncApp, owner: string, target: SyncTarget): Promise<SyncOutcome> {
  const start = readMeta(app);
  if (!start.enabled || start.owner !== owner) return { status: "ok", changed: false, limited: 0, invalid: 0 };
  const records = target.getRecords();
  if (!records) return { status: "ok", changed: false, limited: 0, invalid: 0 };
  let cursor = start.cursor;

  const { changes, orphaned } = pendingToChanges(start.pending, records);
  if (orphaned.length) {
    updateMeta(app, (meta) => ({ ...meta, pending: Object.fromEntries(Object.entries(meta.pending).filter(([id, item]) => !orphaned.includes(id) || item.updatedAt !== start.pending[id]?.updatedAt)) }));
  }
  const batches = batchChanges(changes);

  let changed = false;
  let limited = 0;
  let invalid = 0;
  let more = true;
  for (let round = 0; (round < batches.length || more) && round < MAX_ROUNDS; round += 1) {
    const batch = batches[round] ?? [];
    const response = await post(app, owner, cursor, batch);
    if (readMeta(app).owner !== owner) return { status: "ok", changed, limited, invalid }; // switched or reset meanwhile

    // Over the limit: kept waiting. Invalid: the server will never take it, so it is not sent again.
    const keep = new Set(response.rejected.filter((item) => item.reason === "limit").map((item) => item.id));
    limited += keep.size;
    invalid += response.rejected.filter((item) => item.reason === "invalid").length;

    const afterSend = updateMeta(app, (meta) => ({ ...meta, pending: settlePending(meta.pending, batch, keep) }));
    const current = target.getRecords();
    if (!current) return { status: "ok", changed, limited, invalid };
    const plan = planRemote([...response.changes, ...response.current], current, afterSend.pending, target.validate);
    cursor = response.cursor;
    more = response.more;
    if (plan.save.size || plan.remove.length) {
      target.apply(plan);
      changed = true;
    }
    updateMeta(app, (meta) => {
      const pending = { ...meta.pending };
      for (const id of plan.settle) {
        // Only if nothing changed again on this device while the request was out.
        if (pending[id] && afterSend.pending[id] && pending[id].updatedAt === afterSend.pending[id].updatedAt) delete pending[id];
      }
      return { ...meta, pending, cursor, lastSyncedAt: new Date().toISOString() };
    });
  }
  return { status: "ok", changed, limited, invalid };
}

const running = new Map<SyncApp, Promise<SyncOutcome>>();
const again = new Set<SyncApp>();

/** Sends local changes and pulls the account's. Calls made while one runs are folded into one more run. */
export function runSync(app: SyncApp, owner: string, target: SyncTarget): Promise<SyncOutcome> {
  const active = running.get(app);
  if (active) {
    again.add(app);
    return active;
  }
  const job = (async () => {
    let outcome: SyncOutcome = { status: "ok", changed: false, limited: 0, invalid: 0 };
    let changed = false;
    try {
      do {
        again.delete(app);
        outcome = await syncOnce(app, owner, target);
        if (outcome.status === "ok") changed ||= outcome.changed;
      } while (again.has(app) && outcome.status === "ok");
      return outcome.status === "ok" ? { ...outcome, changed } : outcome;
    } catch (error) {
      return error instanceof SyncStop ? error.outcome : { status: "error" } as const;
    } finally {
      running.delete(app);
    }
  })();
  running.set(app, job);
  return job;
}
