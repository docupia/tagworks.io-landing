import { getDatabase } from "@/lib/database";
import { FEED_SIZE, type ActivityApp, type ActivityItem } from "@/lib/activity";

type Row = { app: ActivityApp; item_id: string; kind: string; title: string; occurred_at: Date };

/** The account's newest items across every app, newest first. */
export async function getActivityFeed(ownerId: string, limit = FEED_SIZE): Promise<ActivityItem[]> {
  const rows = await getDatabase()<Row[]>`
    select * from public.get_activity_feed(${ownerId}::uuid, null, ${limit})
  `;
  return rows.map((row) => ({
    app: row.app,
    itemId: row.item_id,
    kind: row.kind,
    title: row.title,
    occurredAt: new Date(row.occurred_at).toISOString(),
  }));
}
