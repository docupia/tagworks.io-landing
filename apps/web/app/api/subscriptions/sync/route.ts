import { validateRecord } from "@/app/subscriptions/records";
import { createSyncRoute } from "@/lib/app-sync/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Subscriptions account sync (/subscriptions). Signed-in users only; each device turns
// sync on itself. Records are stored per account in public.subscriptions_records.
const route = createSyncRoute("subscriptions", validateRecord);
export const GET = route.GET;
export const POST = route.POST;
