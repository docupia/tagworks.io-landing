import { validateRecord } from "@/app/accountbook/records";
import { createSyncRoute } from "@/lib/app-sync/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Account Book account sync (/accountbook). Signed-in users only; each device turns
// sync on itself. Records are stored per account in public.accountbook_records.
const route = createSyncRoute("accountbook", validateRecord);
export const GET = route.GET;
export const POST = route.POST;
