import type { NextRequest } from "next/server";
import { ApiError, apiErrorResponse, PRIVATE_HEADERS, readJsonBody } from "@/lib/api-http";
import { getDatabase } from "@/lib/database";
import { getAppPlan } from "@/lib/entitlements";
import { InvalidSyncRequest, parseSyncPush, SYNC_BODY_LIMIT, SYNC_PAGE_LIMIT, syncNoteLimit, type SyncResponse } from "@/lib/notes/sync";
import { isSameOriginMutation } from "@/lib/request-security";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// TagWorks Notes account sync (/notes). Signed-in users only; each device turns
// sync on itself. Notes are stored per account in public.notes_items.

async function signedInUser() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) throw new ApiError(401, "Log in to sync notes.");
  return user;
}

/** Who is signed in, so the notes app can tell which account it would sync with. */
export async function GET() {
  try {
    const user = await signedInUser();
    return Response.json({ user: { id: user.id, email: user.email ?? null } }, { headers: PRIVATE_HEADERS });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Sends this device's changes and returns one page of rows newer than `cursor`. */
export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginMutation(request)) throw new ApiError(403, "Cross-site request refused.");
    const user = await signedInUser();
    // The device says which account its notes belong to; a different signed-in account must not receive them.
    const expected = request.headers.get("x-tagworks-notes-owner");
    if (expected && expected !== user.id) throw new ApiError(409, "Signed in as a different account.");
    let parsed;
    try {
      parsed = parseSyncPush(await readJsonBody(request, SYNC_BODY_LIMIT));
    } catch (error) {
      if (error instanceof InvalidSyncRequest) throw new ApiError(400, error.message);
      throw error;
    }
    const limit = syncNoteLimit(await getAppPlan(user.id, "notes"));
    const sql = getDatabase();
    const changes = parsed.changes.map((change) => ({ ...change, tags: [...change.tags], deleted: change.deleted === true }));
    const [row] = await sql<{ result: SyncResponse }[]>`
      select public.notes_sync(${user.id}::uuid, ${parsed.cursor}, ${sql.json(changes)}, ${limit}, ${SYNC_PAGE_LIMIT}) as result`;
    if (!row) throw new ApiError(503, "Sync is temporarily unavailable.");
    const result = row.result;
    return Response.json({ ...result, cursor: Number(result.cursor) }, { headers: PRIVATE_HEADERS });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
