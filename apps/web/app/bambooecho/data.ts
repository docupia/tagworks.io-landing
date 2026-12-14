// Server-only reads for Bamboo Echo (imports the database).
import { getDatabase } from "@/lib/database";
import { BAMBOO_PAGE_SIZE, BAMBOO_SEQUENCE_SIZE, type BambooPost } from "./rules";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A new shuffled reading order (post ids). */
export async function drawSequence(): Promise<string[]> {
  const rows = await getDatabase()<{ id: string }[]>`select id from public.bamboo_sequence(${BAMBOO_SEQUENCE_SIZE})`;
  return rows.map((row) => row.id);
}

/** The posts for some ids, in the order asked; ids that no longer exist are left out. */
export async function loadPosts(ids: readonly string[]): Promise<BambooPost[]> {
  const wanted = ids.filter((id) => UUID.test(id)).slice(0, BAMBOO_PAGE_SIZE * 2);
  if (!wanted.length) return [];
  const rows = await getDatabase()<{ id: string; body: string; created_at: Date }[]>`
    select id, body, created_at from public.bamboo_posts_by_ids(${wanted}::uuid[])`;
  const byId = new Map(rows.map((row) => [row.id, { id: row.id, body: row.body, createdAt: new Date(row.created_at).toISOString() }]));
  return wanted.flatMap((id) => byId.get(id) ?? []);
}

export async function todayCount(ownerId: string): Promise<number> {
  const [row] = await getDatabase()<{ count: number }[]>`select public.bamboo_today_count(${ownerId}::uuid) as count`;
  return row?.count ?? 0;
}
