// TagWorks Notes: which reminders to schedule, and how they are named.
// Shared by the page (to sync with the server) and mirrored in public/notes/sw.js
// (to show the notification). Keep the key format in step with sw.js.

import { parts, readStoredTag, type LocalDate, type LocalTime } from "../tags";

/** Default: reminders go out this many minutes before a note's date tag time. */
export const REMINDER_LEAD_MINUTES = 30;
/** Choices offered on the page: at the time, 5/10/30 minutes, 1 hour, 1 day before. */
export const REMINDER_LEAD_OPTIONS = [0, 5, 10, 30, 60, 1440] as const;
export type ReminderLead = (typeof REMINDER_LEAD_OPTIONS)[number];

export function isReminderLead(value: unknown): value is ReminderLead {
  return REMINDER_LEAD_OPTIONS.includes(value as ReminderLead);
}
/** The server accepts at most this many per browser; the nearest ones win. */
export const MAX_REMINDERS = 200;
/** Events further ahead than this are synced later (the server rejects them). */
export const MAX_REMINDER_DAYS_AHEAD = 365;

export interface Reminder {
  /** "<note id>|<date tag key>", e.g. "3f…|2026-12-10 15:00" */
  key: string;
  /** When to send, ISO 8601 UTC. */
  fireAt: string;
}

export function reminderKey(noteId: string, tagKey: string): string {
  return `${noteId}|${tagKey}`;
}

export function parseReminderKey(key: string): { noteId: string; tagKey: string } | null {
  const split = key.indexOf("|");
  return split > 0 ? { noteId: key.slice(0, split), tagKey: key.slice(split + 1) } : null;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** How far the zone is ahead of UTC at that instant, in ms. */
function zoneOffset(instant: number, timeZone: string): number {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    formatters.set(timeZone, format);
  }
  const value: Record<string, number> = {};
  for (const part of format.formatToParts(new Date(instant))) {
    if (part.type !== "literal") value[part.type] = Number(part.value);
  }
  const wall = Date.UTC(value.year, value.month - 1, value.day, value.hour, value.minute, value.second);
  return wall - Math.floor(instant / 1000) * 1000;
}

/**
 * The instant a wall-clock time happens in a time zone. In the hour skipped by
 * a daylight-saving jump it lands just after the jump; in a repeated hour it
 * picks the first occurrence.
 */
export function zonedTimeToInstant(date: LocalDate, time: LocalTime, timeZone: string): number {
  const { year, month, day } = parts(date);
  const [hour, minute] = time.split(":").map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const first = wall - zoneOffset(wall, timeZone);
  const second = wall - zoneOffset(first, timeZone);
  const exact = [first, second].filter((instant) => instant + zoneOffset(instant, timeZone) === wall);
  // Exists (once or twice): earliest match. Skipped by a jump: the later candidate, just after it.
  return exact.length ? Math.min(...exact) : Math.max(first, second);
}

export interface ReminderNote {
  id: string;
  tags: readonly string[];
}

/** Future reminders for every timed date tag, nearest first. All-day tags get none. */
export function computeReminders(
  notes: readonly ReminderNote[],
  options: { timeZone: string; now?: Date; leadMinutes?: number },
): Reminder[] {
  const now = (options.now ?? new Date()).getTime();
  const lead = (options.leadMinutes ?? REMINDER_LEAD_MINUTES) * 60_000;
  const horizon = now + MAX_REMINDER_DAYS_AHEAD * 86_400_000;
  const found: { key: string; fire: number }[] = [];
  for (const note of notes) {
    for (const key of note.tags) {
      const tag = readStoredTag(key);
      if (tag.kind !== "date" || !tag.time) continue;
      const fire = zonedTimeToInstant(tag.date, tag.time, options.timeZone) - lead;
      if (fire > now && fire <= horizon) found.push({ key: reminderKey(note.id, tag.key), fire });
    }
  }
  return found
    .sort((a, b) => a.fire - b.fire || (a.key < b.key ? -1 : 1))
    .slice(0, MAX_REMINDERS)
    .map(({ key, fire }) => ({ key, fireAt: new Date(fire).toISOString() }));
}

/** A stable fingerprint, so the page only re-syncs when something changed. */
export function remindersSignature(reminders: readonly Reminder[], extra: string): string {
  return `${extra}\n${reminders.map((item) => `${item.key}@${item.fireAt}`).join("\n")}`;
}
