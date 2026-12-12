/** How many items My space shows: the newest of the account's and this device's. */
export const FEED_SIZE = 20;

export type ActivityApp = "hosting" | "notes" | "bambooecho";

/** One piece of content in the My space feed (see supabase/migrations/202612120001_activity_items.sql). */
export type ActivityItem = {
  app: ActivityApp;
  itemId: string;
  /** hosting: published | paused · notes: note */
  kind: string;
  title: string;
  /** ISO 8601 */
  occurredAt: string;
};

/**
 * Merges the account's items with the ones read on this device: one entry per
 * (app, item), the newer one winning, newest first, at most `limit`.
 */
export function mergeActivity(lists: readonly (readonly ActivityItem[])[], limit = FEED_SIZE): ActivityItem[] {
  const byKey = new Map<string, ActivityItem>();
  for (const item of lists.flat()) {
    const key = `${item.app}:${item.itemId}`;
    const current = byKey.get(key);
    if (!current || item.occurredAt > current.occurredAt) byKey.set(key, item);
  }
  return [...byKey.values()]
    .sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : a.occurredAt > b.occurredAt ? -1 : `${a.app}:${a.itemId}`.localeCompare(`${b.app}:${b.itemId}`)))
    .slice(0, limit);
}
