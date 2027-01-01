// Subscriptions ↔ sync records (see lib/app-sync/records.ts for the sync rules).
//
//   settings    base currency and the person's exchange rates
//   sub:<id>    one subscription

import type { RecordAdapter, RecordData, Records } from "@/lib/app-sync/records";
import { emptyStore, readSettings, readSubscription, type Store, type Subscription } from "./subscriptions";

export function validateRecord(id: string, raw: unknown): RecordData | null {
  if (id === "settings") {
    const settings = readSettings(raw);
    return settings ? { ...settings } : null;
  }
  if (!id.startsWith("sub:")) return null;
  const sub = readSubscription(raw);
  return sub && id === `sub:${sub.id}` ? { ...sub } : null;
}

export function storeToRecords(store: Store): Records {
  const records: Records = new Map([["settings", { ...store.settings }]]);
  for (const sub of store.subs) records.set(`sub:${sub.id}`, { ...sub });
  return records;
}

/** The store from records; subscriptions keep their order on this device, new ones follow. */
export function recordsToStore(records: Records, previous: Store): Store {
  const order = new Map(previous.subs.map((sub, index) => [sub.id, index]));
  const subs = [...records].filter(([id]) => id.startsWith("sub:")).map(([, data]) => data as unknown as Subscription);
  const at = (sub: Subscription) => order.get(sub.id) ?? Number.MAX_SAFE_INTEGER;
  subs.sort((a, b) => at(a) - at(b) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return { version: 1, subs, settings: (records.get("settings") as Store["settings"] | undefined) ?? emptyStore(previous.settings.base).settings };
}

export const subscriptionsAdapter: RecordAdapter<Store> = {
  toRecords: storeToRecords,
  fromRecords: recordsToStore,
  validate: validateRecord,
  countUserRecords: (records) => [...records.keys()].filter((id) => id !== "settings").length,
};
