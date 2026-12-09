import type { NextRequest } from "next/server";
import { ApiError, apiErrorResponse, PRIVATE_HEADERS, readJsonBody } from "@/lib/api-http";
import { getDatabase } from "@/lib/database";
import {
  getNotesVapid, InvalidPushRequest, parseSyncRequest, parseUnsubscribeRequest, SYNC_BODY_LIMIT,
} from "@/lib/notes/push-server";
import { isSameOriginMutation } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// TagWorks Notes schedule reminders (/notes). No account: the browser proves it
// owns a push subscription with a random token it generated (stored hashed).

async function body(request: NextRequest) {
  if (!isSameOriginMutation(request)) throw new ApiError(403, "Cross-site request refused.");
  if (!getNotesVapid()) throw new ApiError(503, "Reminders are not configured.");
  return readJsonBody(request, SYNC_BODY_LIMIT);
}

function invalid(error: unknown): never {
  if (error instanceof InvalidPushRequest) throw new ApiError(400, error.message);
  throw error;
}

/** Replaces this browser's reminders with the list in the body. */
export async function PUT(request: NextRequest) {
  try {
    let parsed;
    try {
      parsed = parseSyncRequest(await body(request));
    } catch (error) {
      invalid(error);
    }
    const sql = getDatabase();
    const [row] = await sql<{ status: string }[]>`
      select public.notes_push_sync(
        ${parsed.endpoint}, ${parsed.keys.p256dh}, ${parsed.keys.auth}, ${parsed.tokenHash}, ${parsed.lang},
        ${sql.json(parsed.reminders.map((item) => ({ key: item.key, fireAt: item.fireAt })))}
      ) as status`;
    if (row?.status === "forbidden") throw new ApiError(403, "This subscription belongs to another token.");
    if (row?.status !== "ok") throw new ApiError(400, "Invalid reminders.");
    return Response.json({ ok: true, reminders: parsed.reminders.length }, { headers: PRIVATE_HEADERS });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Turns reminders off for this browser. */
export async function DELETE(request: NextRequest) {
  try {
    let parsed;
    try {
      parsed = parseUnsubscribeRequest(await body(request));
    } catch (error) {
      invalid(error);
    }
    await getDatabase()`select public.notes_push_unsubscribe(${parsed.endpoint}, ${parsed.tokenHash})`;
    return new Response(null, { status: 204, headers: PRIVATE_HEADERS });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
