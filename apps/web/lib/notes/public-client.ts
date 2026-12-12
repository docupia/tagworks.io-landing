// TagWorks Notes public links: browser side (see app/api/notes/public).

import type { Note } from "./model";
import type { PublicNoteRef } from "./public";

const ENDPOINT = "/api/notes/public";

export type PublishResult = { status: "ok"; slug: string } | { status: "signed-out" | "limit" | "error" };

/** The signed-in account's public notes, or null when that cannot be read (signed out, offline). */
export async function listPublicNotes(): Promise<PublicNoteRef[] | null> {
  try {
    const response = await fetch(ENDPOINT, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json() as { notes?: PublicNoteRef[] };
    return Array.isArray(data.notes) ? data.notes : null;
  } catch {
    return null;
  }
}

/** Makes the note public, or updates its public copy to the note as it is now. */
export async function publishNote(note: Pick<Note, "id" | "body" | "tags">): Promise<PublishResult> {
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ noteId: note.id, body: note.body, tags: note.tags }),
    });
    if (response.status === 401) return { status: "signed-out" };
    if (response.status === 409) return { status: "limit" };
    if (!response.ok) return { status: "error" };
    const data = await response.json() as { slug?: string };
    return data.slug ? { status: "ok", slug: data.slug } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export async function unpublishNote(noteId: string): Promise<boolean> {
  try {
    const response = await fetch(ENDPOINT, {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ noteId }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
