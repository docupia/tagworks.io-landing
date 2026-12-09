// Calendar math on plain local dates ("YYYY-MM-DD") and times ("HH:mm").
//
// Date tags are stored as the wall-clock time the user wrote, with no time
// zone: "2026-12-08 15:00" means 3 pm on that day wherever the user is. All
// arithmetic below works on UTC-based Date objects purely as a calendar, so
// daylight-saving changes and the server's time zone never shift a date.

export type LocalDate = string; // YYYY-MM-DD
export type LocalTime = string; // HH:mm

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function makeDate(year: number, month: number, day: number): LocalDate | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2999 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function makeTime(hour: number, minute: number): LocalTime | null {
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${pad(hour)}:${pad(minute)}`;
}

export function parts(date: LocalDate): { year: number; month: number; day: number } {
  const match = DATE_RE.exec(date);
  if (!match) throw new Error(`Invalid local date: ${date}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function toUtc(date: LocalDate): Date {
  const { year, month, day } = parts(date);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromUtc(value: Date): LocalDate {
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const value = toUtc(date);
  value.setUTCDate(value.getUTCDate() + days);
  return fromUtc(value);
}

/** Days from `a` to `b` (positive when b is later). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
}

/** 0 = Monday … 6 = Sunday (weeks start on Monday). */
export function weekdayIndex(date: LocalDate): number {
  return (toUtc(date).getUTCDay() + 6) % 7;
}

export function startOfWeek(date: LocalDate): LocalDate {
  return addDays(date, -weekdayIndex(date));
}

export function startOfMonth(date: LocalDate): LocalDate {
  const { year, month } = parts(date);
  return `${year}-${pad(month)}-01`;
}

export function endOfMonth(date: LocalDate): LocalDate {
  const { year, month } = parts(date);
  return fromUtc(new Date(Date.UTC(year, month, 0)));
}

export function addMonths(date: LocalDate, months: number): LocalDate {
  const { year, month } = parts(date);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  return fromUtc(first);
}

/** Today's date in an IANA time zone, e.g. todayIn("Asia/Seoul"). */
export function todayIn(timeZone: string, now: Date = new Date()): LocalDate {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
