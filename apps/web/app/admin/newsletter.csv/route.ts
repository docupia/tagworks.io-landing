import { getSuperAdmin } from "@/lib/admin";
import { getDatabase } from "@/lib/database";
import { getSiteUrl } from "@/lib/env";
import { newsletterCsv } from "@/lib/newsletter";

export const dynamic = "force-dynamic";

/** Confirmed subscribers with their unsubscribe links, for sending by hand. Super admin only. */
export async function GET() {
  const admin = await getSuperAdmin();
  if (!admin) return new Response("Not found", { status: 404 });
  const rows = await getDatabase()<{ email: string; locale: string; confirmed_at: Date; unsubscribe_token: string }[]>`
    select * from public.admin_export_newsletter(${admin.id}::uuid)`;
  const date = new Date().toISOString().slice(0, 10);
  return new Response(newsletterCsv(rows, getSiteUrl()), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tagworks-subscribers-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
