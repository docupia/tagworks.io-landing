// People and places in TagWorks Notes: every @person and 📍place tag across the
// notes, with the notes that mention them, most recently used first. Feeds the
// "People" and "Places" views and the suggestions in the tag box.

import { readStoredTag, type PersonTag, type PlaceTag } from "../tags";

export type DirectoryKind = "person" | "place";

export interface DirectoryEntry<T extends { id: string; updatedAt: string; tags: readonly string[] }> {
  key: string;
  label: string;
  name: string;
  /** Notes with this tag, newest first. */
  notes: T[];
  lastUsed: string;
}

export function buildDirectory<T extends { id: string; updatedAt: string; tags: readonly string[] }>(
  notes: readonly T[],
  kind: DirectoryKind,
): DirectoryEntry<T>[] {
  const entries = new Map<string, DirectoryEntry<T>>();
  for (const note of notes) {
    for (const key of note.tags) {
      const tag = readStoredTag(key);
      if (tag.kind !== kind) continue;
      const { label, name } = tag as PersonTag | PlaceTag;
      const entry = entries.get(tag.key) ?? { key: tag.key, label, name, notes: [], lastUsed: "" };
      entry.notes.push(note);
      if (note.updatedAt > entry.lastUsed) entry.lastUsed = note.updatedAt;
      entries.set(tag.key, entry);
    }
  }
  for (const entry of entries.values()) entry.notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return [...entries.values()].sort((a, b) => b.lastUsed.localeCompare(a.lastUsed) || a.name.localeCompare(b.name));
}

/**
 * Suggestions while typing a person ("@mi") or place ("📍gang", "장소: gang", "place: gang")
 * in the tag box: known names that start with, then contain, what was typed.
 */
export function directorySuggestions<T extends { id: string; updatedAt: string; tags: readonly string[] }>(
  directory: readonly DirectoryEntry<T>[],
  typed: string,
  exclude: ReadonlySet<string> = new Set(),
  limit = 6,
): DirectoryEntry<T>[] {
  const needle = typed.trim().toLocaleLowerCase();
  const open = directory.filter((entry) => !exclude.has(entry.key));
  if (!needle) return open.slice(0, limit);
  const name = (entry: DirectoryEntry<T>) => entry.name.toLocaleLowerCase();
  return [
    ...open.filter((entry) => name(entry).startsWith(needle)),
    ...open.filter((entry) => !name(entry).startsWith(needle) && name(entry).includes(needle)),
  ].slice(0, limit);
}

/** What the tag box holds after "＋ Person" / "＋ Place", and how to read a typed person or place back. */
export const PERSON_START = "@";
export const PLACE_START = "📍";
const PLACE_TYPED = /^(?:📍|장소\s*[:：]|place\s*:)\s*(.*)$/iu;

export function typedDirectoryName(input: string): { kind: DirectoryKind; text: string } | null {
  if (input.startsWith(PERSON_START)) return { kind: "person", text: input.slice(1) };
  const place = PLACE_TYPED.exec(input);
  return place ? { kind: "place", text: place[1] } : null;
}
