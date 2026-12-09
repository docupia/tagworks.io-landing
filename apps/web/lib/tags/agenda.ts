// The schedule view: every date tag on every note, grouped by day.
// A note with two date tags appears on both days.

import type { LocalDate, LocalTime } from "./dates";
import type { DateRange } from "./query";
import { readStoredTag } from "./recognize";

export interface AgendaNote {
  id: string;
  tags: readonly string[];
}

export interface AgendaItem<T extends AgendaNote> {
  note: T;
  tagKey: string;
  time?: LocalTime;
}

export interface AgendaDay<T extends AgendaNote> {
  date: LocalDate;
  /** All-day items first, then by time; ties keep the input order. */
  items: AgendaItem<T>[];
}

export function buildAgenda<T extends AgendaNote>(notes: readonly T[], range?: DateRange): AgendaDay<T>[] {
  const days = new Map<LocalDate, AgendaItem<T>[]>();
  for (const note of notes) {
    const seen = new Set<string>();
    for (const key of note.tags) {
      const tag = readStoredTag(key);
      if (tag.kind !== "date" || seen.has(tag.key)) continue;
      if (range && (tag.date < range.from || tag.date > range.to)) continue;
      seen.add(tag.key);
      const items = days.get(tag.date) ?? [];
      items.push(tag.time ? { note, tagKey: tag.key, time: tag.time } : { note, tagKey: tag.key });
      days.set(tag.date, items);
    }
  }
  return [...days.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, items]) => ({
      date,
      items: items
        .map((item, index) => ({ item, index }))
        .sort((a, b) => (a.item.time ?? "") .localeCompare(b.item.time ?? "") || a.index - b.index)
        .map(({ item }) => item),
    }));
}
