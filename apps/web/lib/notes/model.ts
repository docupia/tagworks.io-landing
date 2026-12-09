// TagWorks Notes: the note model. Pure functions only; storage lives in store.ts.
//
// A note is a body plus canonical tag keys from the tag engine (lib/tags).
// Date tags like "2026-12-10 15:00" are what put a note on the agenda.

import { classifyTag, inlineTagKeys, pinInlineDates, readStoredTag, type Tag, type TagContext } from "../tags";

export const MAX_BODY_LENGTH = 20_000;
export const MAX_TAGS = 30;
export const EXPORT_FORMAT = "tagworks-notes";
export const EXPORT_VERSION = 1;

export interface Note {
  id: string;
  body: string;
  /** Canonical tag keys (classifyTag(...).key), in the order they were added. */
  tags: string[];
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

export interface NoteDraft {
  body: string;
  tags: string[];
}

export type AddTagResult =
  | { ok: true; tags: string[]; tag: Tag }
  | { ok: false; reason: "empty" | "duplicate" | "limit"; tags: string[]; tag: Tag | null };

/** Classifies a typed tag and appends it, skipping duplicates. "내일 3시" becomes a date key. */
export function addTag(tags: readonly string[], input: string, context: TagContext): AddTagResult {
  const tag = classifyTag(input, context);
  if (!tag) return { ok: false, reason: "empty", tags: [...tags], tag: null };
  if (tags.includes(tag.key)) return { ok: false, reason: "duplicate", tags: [...tags], tag };
  if (tags.length >= MAX_TAGS) return { ok: false, reason: "limit", tags: [...tags], tag };
  return { ok: true, tags: [...tags, tag.key], tag };
}

export function removeTag(tags: readonly string[], key: string): string[] {
  return tags.filter((item) => item !== key);
}

function cleanDraft(draft: NoteDraft): NoteDraft {
  return {
    body: draft.body.replace(/\r\n?/g, "\n").replace(/\s+$/, "").slice(0, MAX_BODY_LENGTH),
    tags: [...new Set(draft.tags)].slice(0, MAX_TAGS),
  };
}

export function isEmptyDraft(draft: NoteDraft): boolean {
  return draft.body.trim() === "" && draft.tags.length === 0;
}

/** Returns null for an empty draft (no text and no tags). */
export function createNote(draft: NoteDraft, id: string, now: Date = new Date()): Note | null {
  const clean = cleanDraft(draft);
  if (isEmptyDraft(clean)) return null;
  const at = now.toISOString();
  return { id, body: clean.body, tags: clean.tags, createdAt: at, updatedAt: at };
}

/** Returns null when the edit would leave the note empty (delete it instead). */
export function updateNote(note: Note, draft: NoteDraft, now: Date = new Date()): Note | null {
  const clean = cleanDraft(draft);
  if (isEmptyDraft(clean)) return null;
  const unchanged = clean.body === note.body && clean.tags.join("\n") === note.tags.join("\n");
  return unchanged ? note : { ...note, body: clean.body, tags: clean.tags, updatedAt: now.toISOString() };
}

/**
 * The draft as it will be saved: relative dates written in the text are
 * pinned ("#[내일 3시]" → "#[2026-12-10 15:00]") and the tags written in the
 * text are added after the ones typed in the tag box.
 */
export function withInlineTags(draft: NoteDraft, context: TagContext): NoteDraft {
  const body = pinInlineDates(draft.body, context);
  const tags = [...new Set([...draft.tags, ...inlineTagKeys(body, context)])].slice(0, MAX_TAGS);
  return { body, tags };
}

/**
 * The tags to show in the tag box when editing: everything except the tags
 * that come from the text, so deleting "#여행" from the text removes the tag.
 */
export function boxTags(note: Pick<Note, "body" | "tags">, context: TagContext): string[] {
  const fromText = new Set(inlineTagKeys(note.body, context));
  return note.tags.filter((key) => !fromText.has(key));
}

/** Most recently edited first. */
export function sortNotes<T extends Pick<Note, "updatedAt" | "id">>(notes: readonly T[]): T[] {
  return [...notes].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : a.id < b.id ? -1 : 1));
}

/** The note's tags split by kind, for display. */
export function noteTags(note: Pick<Note, "tags">): Tag[] {
  return note.tags.map(readStoredTag);
}

// ---- Backup -----------------------------------------------------------------

export function exportNotes(notes: readonly Note[], now: Date = new Date()): string {
  return JSON.stringify({ format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: now.toISOString(), notes: sortNotes(notes) }, null, 2);
}

export class ImportError extends Error {
  constructor(public readonly code: "not_json" | "wrong_format" | "newer_version" | "bad_note") {
    super(code);
  }
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

function readNote(value: unknown): Note {
  const item = value as Partial<Note> | null;
  if (
    !item || typeof item !== "object"
    || typeof item.id !== "string" || item.id.length === 0 || item.id.length > 100
    || typeof item.body !== "string" || item.body.length > MAX_BODY_LENGTH
    || !Array.isArray(item.tags) || item.tags.length > MAX_TAGS
    || !item.tags.every((tag) => typeof tag === "string" && tag.length > 0 && tag.length <= 60)
    || typeof item.createdAt !== "string" || !ISO.test(item.createdAt)
    || typeof item.updatedAt !== "string" || !ISO.test(item.updatedAt)
  ) {
    throw new ImportError("bad_note");
  }
  return { id: item.id, body: item.body, tags: [...new Set(item.tags as string[])], createdAt: item.createdAt, updatedAt: item.updatedAt };
}

/** Reads a backup made by exportNotes. Throws ImportError. */
export function parseBackup(text: string): Note[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError("not_json");
  }
  const backup = data as { format?: unknown; version?: unknown; notes?: unknown } | null;
  if (!backup || backup.format !== EXPORT_FORMAT || !Array.isArray(backup.notes)) throw new ImportError("wrong_format");
  if (typeof backup.version !== "number" || backup.version > EXPORT_VERSION) throw new ImportError("newer_version");
  return backup.notes.map(readNote);
}

/** Merges a backup into the current notes. For the same id, the newer edit wins. */
export function mergeNotes(current: readonly Note[], incoming: readonly Note[]): { notes: Note[]; changed: Note[]; added: number; updated: number } {
  const byId = new Map(current.map((note) => [note.id, note]));
  const changed: Note[] = [];
  let added = 0;
  let updated = 0;
  for (const note of incoming) {
    const existing = byId.get(note.id);
    if (!existing) added += 1;
    else if (note.updatedAt > existing.updatedAt) updated += 1;
    else continue;
    byId.set(note.id, note);
    changed.push(note);
  }
  return { notes: sortNotes([...byId.values()]), changed, added, updated };
}
