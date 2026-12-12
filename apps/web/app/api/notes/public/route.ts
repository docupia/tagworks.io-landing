import type { NextRequest } from "next/server";
import { ApiError, apiErrorResponse, PRIVATE_HEADERS, readJsonBody } from "@/lib/api-http";
import { getDatabase } from "@/lib/database";
import {
  InvalidPublicNote, newPublicSlug, parsePublishRequest, PUBLIC_NOTE_BODY_LIMIT, PUBLIC_NOTE_LIMIT, type PublicNoteRef,
} from "@/lib/notes/public";
import { isSameOriginMutation } from "@/lib/request-security";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// TagWorks Notes public links (/n/<slug>). Signed-in users only.
// GET lists the account's public notes; POST makes a note public or updates its
// public copy; DELETE makes it private again.

async function signedInUser() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) throw new ApiError(401, "Log in to share notes.");
  return user;
}

export async function GET() {
  try {
    const user = await signedInUser();
    const rows = await getDatabase()<{ note_id: string; slug: string; updated_at: Date }[]>`
      select note_id, slug, updated_at from public.list_my_public_notes(${user.id}::uuid)`;
    const notes: PublicNoteRef[] = rows.map((row) => ({ noteId: row.note_id, slug: row.slug, updatedAt: new Date(row.updated_at).toISOString() }));
    return Response.json({ notes }, { headers: PRIVATE_HEADERS });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginMutation(request)) throw new ApiError(403, "Cross-site request refused.");
    const user = await signedInUser();
    let note;
    try {
      note = parsePublishRequest(await readJsonBody(request, PUBLIC_NOTE_BODY_LIMIT));
    } catch (error) {
      if (error instanceof InvalidPublicNote) throw new ApiError(400, error.message);
      throw error;
    }
    const sql = getDatabase();
    // A new slug is only used the first time; a clash (1 in ~10^15) is retried once.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const [row] = await sql<{ slug: string }[]>`
          select public.publish_note(${user.id}::uuid, ${note.noteId}, ${note.body}, ${note.tags}::text[], ${newPublicSlug()}, ${PUBLIC_NOTE_LIMIT}) as slug`;
        if (row?.slug === "limit") throw new ApiError(409, `You can have up to ${PUBLIC_NOTE_LIMIT} public notes.`);
        if (!row?.slug) throw new ApiError(503, "Sharing is temporarily unavailable.");
        return Response.json({ slug: row.slug }, { headers: PRIVATE_HEADERS });
      } catch (error) {
        if (attempt === 0 && (error as { code?: string }).code === "23505") continue;
        throw error;
      }
    }
    throw new ApiError(503, "Sharing is temporarily unavailable.");
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!isSameOriginMutation(request)) throw new ApiError(403, "Cross-site request refused.");
    const user = await signedInUser();
    const body = await readJsonBody(request, 1024) as { noteId?: unknown } | null;
    const noteId = body?.noteId;
    if (typeof noteId !== "string" || noteId.length < 1 || noteId.length > 100) throw new ApiError(400, "Invalid note id.");
    await getDatabase()`select public.unpublish_note(${user.id}::uuid, ${noteId})`;
    return new Response(null, { status: 204, headers: PRIVATE_HEADERS });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
