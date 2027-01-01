// Opt-in account sync for Account Book, Health Routine and Subscriptions: the API route,
// shared by app/api/{accountbook,healthroutine,subscriptions}/sync. Each app has its own
// endpoint, table and database function; nothing here is shared with Notes.
//
// Only the signed-in account (checked by Supabase Auth on the server) is read or
// written. The device says which account its records belong to; a different
// signed-in account gets 409 and nothing is stored. Record contents are never logged.

import type { NextRequest } from "next/server";
import { ApiError, apiErrorResponse, PRIVATE_HEADERS, readJsonBody } from "@/lib/api-http";
import { getDatabase } from "@/lib/database";
import { isSameOriginMutation } from "@/lib/request-security";
import { createClient } from "@/lib/supabase/server";
import {
  InvalidSyncRequest, parseSyncPush, SYNC_BODY_LIMIT, SYNC_PAGE_LIMIT, SYNC_RECORD_LIMIT,
  type RecordData, type SyncApp, type SyncResponse,
} from "./records";

export const OWNER_HEADER = "x-tagworks-sync-owner";

async function signedInUser() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) throw new ApiError(401, "Log in to sync.");
  return user;
}

export function createSyncRoute(app: SyncApp, validate: (id: string, data: unknown) => RecordData | null) {
  /** Who is signed in, so the app can show which account it would sync with. */
  async function GET() {
    try {
      const user = await signedInUser();
      return Response.json({ user: { id: user.id, email: user.email ?? null } }, { headers: PRIVATE_HEADERS });
    } catch (error) {
      return apiErrorResponse(error);
    }
  }

  /** Sends this device's changed records and returns one page of records newer than `cursor`. */
  async function POST(request: NextRequest) {
    try {
      if (!isSameOriginMutation(request)) throw new ApiError(403, "Cross-site request refused.");
      const user = await signedInUser();
      const expected = request.headers.get(OWNER_HEADER);
      if (!expected) throw new ApiError(400, "Missing account.");
      if (expected !== user.id) throw new ApiError(409, "Signed in as a different account.");
      let parsed;
      try {
        parsed = parseSyncPush(await readJsonBody(request, SYNC_BODY_LIMIT), validate);
      } catch (error) {
        if (error instanceof InvalidSyncRequest) throw new ApiError(400, error.message);
        throw error;
      }
      const sql = getDatabase();
      // Plain JSON for the database function (record data was rebuilt by the app's validator).
      const changes = JSON.parse(JSON.stringify(parsed.changes.map((change) => ({
        id: change.id, data: change.data, updatedAt: change.updatedAt, deleted: change.deleted === true,
      })))) as Parameters<typeof sql.json>[0];
      const rows = app === "accountbook"
        ? await sql<{ result: SyncResponse }[]>`
            select public.accountbook_sync(${user.id}::uuid, ${parsed.cursor}, ${sql.json(changes)}, ${SYNC_RECORD_LIMIT}, ${SYNC_PAGE_LIMIT}) as result`
        : app === "subscriptions" ? await sql<{ result: SyncResponse }[]>`
            select public.subscriptions_sync(${user.id}::uuid, ${parsed.cursor}, ${sql.json(changes)}, ${SYNC_RECORD_LIMIT}, ${SYNC_PAGE_LIMIT}) as result`
        : await sql<{ result: SyncResponse }[]>`
            select public.healthroutine_sync(${user.id}::uuid, ${parsed.cursor}, ${sql.json(changes)}, ${SYNC_RECORD_LIMIT}, ${SYNC_PAGE_LIMIT}) as result`;
      const result = rows[0]?.result;
      if (!result) throw new ApiError(503, "Sync is temporarily unavailable.");
      const rejected = [...parsed.invalid.map((id) => ({ id, reason: "invalid" as const })), ...result.rejected];
      return Response.json({ ...result, rejected, cursor: Number(result.cursor) }, { headers: PRIVATE_HEADERS });
    } catch (error) {
      return apiErrorResponse(error);
    }
  }

  return { GET, POST };
}
