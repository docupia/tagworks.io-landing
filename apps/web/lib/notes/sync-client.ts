// TagWorks Notes account sync: browser side. Sync is opt-in per device; see
// sync.ts for the rules and store.ts for what is kept on the device.

import {
  applyRemotePlan, clearForAccount, getSyncState, loadNotes, loadPending, markAllPending, setSyncState, settlePending,
} from "./store";
import { batchChanges, pendingToChanges, planRemoteChanges, type PendingChange, type SyncChange, type SyncResponse } from "./sync";

const ENDPOINT = "/api/notes/sync";
const MAX_ROUNDS = 1000;

export interface SyncUser { id: string; email: string | null }

export type SyncOutcome =
  | { status: "ok"; changed: boolean; limited: number }
  | { status: "signed-out" | "other-account" | "offline" | "error" };

class SyncStop extends Error {
  constructor(readonly outcome: Exclude<SyncOutcome, { status: "ok" }>) { super(outcome.status); }
}

/** The signed-in account, null when signed out, "offline" when the server cannot be reached. */
export async function fetchSyncUser(): Promise<SyncUser | null | "offline"> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, { credentials: "same-origin", cache: "no-store" });
  } catch {
    return "offline";
  }
  if (response.status === 401) return null;
  if (!response.ok) return "offline";
  const data = await response.json().catch(() => null) as { user?: SyncUser } | null;
  return data?.user?.id ? { id: data.user.id, email: data.user.email ?? null } : null;
}

/**
 * Turns sync on for this device. The first time, every note on the device is
 * queued for upload. "needs-switch" means the device's notes belong to another
 * account; switchAccount decides that.
 */
export async function enableSync(user: SyncUser): Promise<"ready" | "needs-switch"> {
  const state = await getSyncState();
  if (state.owner && state.owner !== user.id) return "needs-switch";
  if (!state.owner) await markAllPending();
  await setSyncState({ owner: user.id, email: user.email, enabled: true, cursor: state.owner ? state.cursor : 0 });
  return "ready";
}

/** Clears this device's notes and starts over with another account. */
export async function switchAccount(user: SyncUser): Promise<void> {
  await clearForAccount({ owner: user.id, email: user.email, enabled: true, cursor: 0 });
}

/** Stops syncing on this device; notes stay here and in the account. */
export async function disableSync(): Promise<void> {
  await setSyncState({ enabled: false });
}

async function post(owner: string, cursor: number, changes: SyncChange[]): Promise<SyncResponse> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "content-type": "application/json", "x-tagworks-notes-owner": owner },
      body: JSON.stringify({ cursor, changes }),
    });
  } catch {
    throw new SyncStop({ status: "offline" });
  }
  if (response.status === 401) throw new SyncStop({ status: "signed-out" });
  if (response.status === 409) throw new SyncStop({ status: "other-account" });
  if (!response.ok) throw new SyncStop({ status: "error" });
  return await response.json() as SyncResponse;
}

async function syncOnce(owner: string): Promise<SyncOutcome> {
  const state = await getSyncState();
  if (!state.enabled || state.owner !== owner) return { status: "ok", changed: false, limited: 0 };
  let cursor = state.cursor;

  const [notes, pending] = await Promise.all([loadNotes(), loadPending()]);
  const byId = new Map(notes.map((note) => [note.id, note]));
  const pendingById = new Map(pending.map((item) => [item.id, item]));
  const changes = pendingToChanges(pending, byId);
  // Pending entries for notes that vanished without a recorded deletion have nothing to send.
  await settlePending(pending.filter((item) => !item.deleted && !byId.has(item.id)));
  const batches = batchChanges(changes);

  let changed = false;
  let limited = 0;
  let more = true;
  for (let round = 0; (round < batches.length || more) && round < MAX_ROUNDS; round += 1) {
    const batch = batches[round] ?? [];
    const response = await post(owner, cursor, batch);

    const limitedIds = new Set(response.rejected.filter((item) => item.reason === "limit").map((item) => item.id));
    limited += limitedIds.size;
    await settlePending(batch.filter((change) => !limitedIds.has(change.id))
      .map((change) => pendingById.get(change.id))
      .filter((item): item is PendingChange => Boolean(item)));

    const [currentNotes, currentPending] = await Promise.all([loadNotes(), loadPending()]);
    const plan = planRemoteChanges(
      response.changes,
      new Map(currentNotes.map((note) => [note.id, note])),
      new Map(currentPending.map((item) => [item.id, item])),
    );
    cursor = response.cursor;
    more = response.more;
    await applyRemotePlan(plan, { cursor, lastSyncedAt: new Date().toISOString() });
    changed ||= plan.save.length > 0 || plan.remove.length > 0;
  }
  return { status: "ok", changed, limited };
}

let running: Promise<SyncOutcome> | null = null;
let again = false;

/** Sends local changes and pulls the account's. Calls made while one runs are folded into one more run. */
export function runSync(owner: string): Promise<SyncOutcome> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let outcome: SyncOutcome = { status: "ok", changed: false, limited: 0 };
    let changed = false;
    try {
      do {
        again = false;
        outcome = await syncOnce(owner);
        if (outcome.status === "ok") changed ||= outcome.changed;
      } while (again && outcome.status === "ok");
      return outcome.status === "ok" ? { ...outcome, changed } : outcome;
    } catch (error) {
      return error instanceof SyncStop ? error.outcome : { status: "error" } as const;
    } finally {
      running = null;
    }
  })();
  return running;
}
