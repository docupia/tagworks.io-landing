import type { NextRequest } from "next/server";
import { ApiError, apiErrorResponse, PRIVATE_HEADERS, readJsonBody } from "@/lib/api-http";
import { getDatabase } from "@/lib/database";
import {
  BOARD_SYNC_BODY_LIMIT, BOARD_SYNC_PAGE_LIMIT, InvalidBoardSyncRequest, MAX_BOARDS, parseBoardSyncPush, type BoardSyncResponse,
} from "@/lib/notes/boards";
import { isSameOriginMutation } from "@/lib/request-security";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// TagWorks Notes boards sync (/notes → Boards). Same account and device rules as
// /api/notes/sync, which stays unchanged: boards and cards are stored apart from
// the notes in public.notes_boards and public.notes_board_cards.

/** Sends this device's board changes and returns one page of rows newer than `cursor`. */
export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginMutation(request)) throw new ApiError(403, "Cross-site request refused.");
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (!user) throw new ApiError(401, "Log in to sync notes.");
    const expected = request.headers.get("x-tagworks-notes-owner");
    if (expected && expected !== user.id) throw new ApiError(409, "Signed in as a different account.");
    let parsed;
    try {
      parsed = parseBoardSyncPush(await readJsonBody(request, BOARD_SYNC_BODY_LIMIT));
    } catch (error) {
      if (error instanceof InvalidBoardSyncRequest) throw new ApiError(400, error.message);
      throw error;
    }
    const sql = getDatabase();
    const [row] = await sql<{ result: BoardSyncResponse }[]>`
      select public.notes_boards_sync(${user.id}::uuid, ${parsed.cursor}, ${sql.json(parsed.boards as never)}, ${sql.json(parsed.cards as never)}, ${MAX_BOARDS}, ${BOARD_SYNC_PAGE_LIMIT}) as result`;
    if (!row) throw new ApiError(503, "Sync is temporarily unavailable.");
    return Response.json({ ...row.result, cursor: Number(row.result.cursor) }, { headers: PRIVATE_HEADERS });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
