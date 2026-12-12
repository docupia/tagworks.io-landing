// TagWorks Notes public links: rules shared by the browser, the API and /n/<slug>.
// A public note is a copy of one note under a random slug (see
// supabase/migrations/202612120003_public_notes_search.sql).

import { MAX_BODY_LENGTH, MAX_TAGS } from "./model";

/** Public notes one account can have at once. */
export const PUBLIC_NOTE_LIMIT = 100;
export const PUBLIC_SLUG_PATTERN = /^[a-z0-9]{10}$/;
export const PUBLIC_NOTE_BODY_LIMIT = 64 * 1024;

export interface PublicNoteRef { noteId: string; slug: string; updatedAt: string }

export class InvalidPublicNote extends Error {}

/** Checks a publish request from the notes app. */
export function parsePublishRequest(value: unknown): { noteId: string; body: string; tags: string[] } {
  if (!value || typeof value !== "object") throw new InvalidPublicNote("A note is required.");
  const { noteId, body, tags } = value as Record<string, unknown>;
  if (typeof noteId !== "string" || noteId.length < 1 || noteId.length > 100) throw new InvalidPublicNote("Invalid note id.");
  if (typeof body !== "string" || body.length > MAX_BODY_LENGTH) throw new InvalidPublicNote("The note is too long.");
  if (!Array.isArray(tags) || tags.length > MAX_TAGS || tags.some((tag) => typeof tag !== "string" || tag.length < 1 || tag.length > 200)) {
    throw new InvalidPublicNote("Invalid tags.");
  }
  if (!body.trim() && tags.length === 0) throw new InvalidPublicNote("The note is empty.");
  return { noteId, body, tags: tags as string[] };
}

/** A 10-character lowercase slug from a cryptographic random source (36^10 ≈ 3.6e15). */
export function newPublicSlug(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let slug = "";
  while (slug.length < 10) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      // Bytes from 252 up are skipped (252 = 36 × 7), so every character is equally likely.
      if (byte < 252 && slug.length < 10) slug += alphabet[byte % 36];
    }
  }
  return slug;
}

export const publicNotePath = (slug: string) => `/n/${slug}`;
