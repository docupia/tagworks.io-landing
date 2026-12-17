import { validateRecord } from "@/app/healthroutine/records";
import { createSyncRoute } from "@/lib/app-sync/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Health Routine account sync (/healthroutine). Signed-in users only; each device turns
// sync on itself. Records are stored per account in public.healthroutine_records.
const route = createSyncRoute("healthroutine", validateRecord);
export const GET = route.GET;
export const POST = route.POST;
