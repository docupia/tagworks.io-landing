// TagWorks Notes account sync: server-only reads (see app/api/notes/sync for the sync itself).

import { getDatabase } from "@/lib/database";

export interface NotesSyncSummary {
  /** Live notes kept in the account. */
  notes: number;
  lastSyncedAt: string | null;
}

export async function getNotesSyncSummary(ownerId: string): Promise<NotesSyncSummary> {
  const [row] = await getDatabase()<{ notes: number; last_synced_at: Date | null }[]>`
    select notes, last_synced_at from public.notes_sync_summary(${ownerId}::uuid)`;
  return { notes: row?.notes ?? 0, lastSyncedAt: row?.last_synced_at ? new Date(row.last_synced_at).toISOString() : null };
}
