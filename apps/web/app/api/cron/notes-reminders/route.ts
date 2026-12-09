import { NextResponse, type NextRequest } from "next/server";
import { getDatabase } from "@/lib/database";
import { getCronSecret } from "@/lib/env";
import { getNotesVapid, runNotesReminderJob, type DueRow } from "@/lib/notes/push-server";
import { isAuthorizedCron } from "@/lib/scheduled-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Sends TagWorks Notes schedule reminders that are due. Call it every minute
// with `Authorization: Bearer $CRON_SECRET` (Supabase pg_cron, see
// supabase/scheduling/notes_reminders_cron.sql, or Vercel Cron on Pro).
async function run(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), getCronSecret())) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const vapid = getNotesVapid();
  if (!vapid) return NextResponse.json({ skipped: "not configured" }, { headers: { "Cache-Control": "no-store" } });

  const sql = getDatabase();
  const result = await runNotesReminderJob({
    claimDue: (limit) => sql<DueRow[]>`select * from public.notes_push_claim_due(${limit})`,
    report: async (id, ok, gone) => {
      await sql`select public.notes_push_report(${id}::uuid, ${ok}, ${gone})`;
    },
  }, vapid);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

export const GET = run;
export const POST = run;
