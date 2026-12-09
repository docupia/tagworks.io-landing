// Display helpers for TagWorks Notes. Dates are wall-clock values with no
// time zone, so they are formatted as UTC to print exactly what was stored.

import { diffDays, parts, type LocalDate } from "../tags";
import type { DateTag } from "../tags";

function utc(date: LocalDate): Date {
  const { year, month, day } = parts(date);
  return new Date(Date.UTC(year, month - 1, day));
}

/** "12월 10일 (목)" / "Thu, Dec 10" — adds the year when it is not this year's. */
export function formatDay(date: LocalDate, localeTag: string, today: LocalDate): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat(localeTag, {
    timeZone: "UTC", weekday: "short", month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }),
  }).format(utc(date));
}

/** "15:00" in 24-hour locales, "3:00 PM" in en-US. */
export function formatTime(time: string, localeTag: string): string {
  const [hour, minute] = time.split(":").map(Number);
  // 24-hour locales read better zero-padded (09:05); 12-hour ones don't (9:05 AM).
  const twelveHour = new Intl.DateTimeFormat(localeTag, { hour: "numeric" }).resolvedOptions().hour12;
  return new Intl.DateTimeFormat(localeTag, { timeZone: "UTC", hour: twelveHour ? "numeric" : "2-digit", minute: "2-digit" })
    .format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
}

export function formatDateTag(tag: Pick<DateTag, "date" | "time">, localeTag: string, today: LocalDate): string {
  const day = formatDay(tag.date, localeTag, today);
  return tag.time ? `${day} ${formatTime(tag.time, localeTag)}` : day;
}

export type RelativeDay = "today" | "tomorrow" | "yesterday" | null;

export function relativeDay(date: LocalDate, today: LocalDate): RelativeDay {
  const days = diffDays(today, date);
  return days === 0 ? "today" : days === 1 ? "tomorrow" : days === -1 ? "yesterday" : null;
}

/** The user's IANA time zone, or UTC if the browser does not say. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * A one-line title from the note text: the first non-empty line, with
 * "#[날짜]" markers dropped (the time is shown next to it), "#[제주 여행]"
 * written as plain words and "@[김 지영]" as "@김 지영". Mirrored in public/notes/sw.js.
 */
export function noteTitle(body: string, maxLength = 120): string {
  const line = body.split("\n").find((item) => item.trim()) ?? "";
  const clean = line
    .replace(/#\[\d{4}[-./]\d{1,2}[-./]\d{1,2}(?:[ T]+\d{1,2}:\d{2})?\]/g, "")
    .replace(/#\[([^\]\n]{1,50})\]/g, "$1")
    .replace(/(@|📍)\[([^\]\n]{1,50})\]/gu, "$1$2")
    .replace(/\s{2,}/g, " ")
    .trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength - 1)}…` : clean;
}
