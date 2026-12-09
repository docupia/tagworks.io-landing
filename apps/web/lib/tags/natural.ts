// Natural-language dates in Korean and English → an absolute date (and time).
//
//   parseNaturalDate("내일 3시", { today: "2026-12-09" })
//     → { date: "2026-12-10", time: "15:00" }
//
// The whole input must be a date expression (spaces, commas and the particles
// 에/at/on are ignored), so a tag like "내일 할 일" stays a plain tag.
//
// Rules worth knowing:
// - An hour without 오전/오후/am/pm from 1 to 6 means afternoon ("3시" → 15:00);
//   7–12 is taken as written. Colon times ("3:30") are 24-hour as written.
// - A weekday alone ("금요일", "friday") is today or the next one.
//   With 이번주/다음주/this/next it is that day in that Monday-based week.
// - A month and day without a year ("12월 8일", "12/8") is the occurrence
//   nearest to today: within the last ~6 months, otherwise next year.
// - A day of the month alone ("15일") is this month, or next month if passed.
// - A time alone is today.

import {
  addDays, addMonths, diffDays, makeDate, makeTime, parts, startOfWeek, weekdayIndex,
  type LocalDate, type LocalTime,
} from "./dates";

export interface NaturalContext {
  /** The user's today, e.g. todayIn(userTimeZone). */
  today: LocalDate;
}

export interface NaturalDate {
  date: LocalDate;
  time?: LocalTime;
}

type DateRule = { re: RegExp; resolve: (m: RegExpExecArray, today: LocalDate) => LocalDate | null };
type TimeRule = { re: RegExp; resolve: (m: RegExpExecArray) => LocalTime | null };

const KO_WEEKDAYS = "월화수목금토일";
const EN_WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const EN_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const EN_WEEKDAY_RE = "(mon|tue|wed|thu|fri|sat|sun)[a-z]*";
const EN_MONTH_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";

const KO_RELATIVE: Record<string, number> = {
  오늘: 0, 금일: 0, 내일: 1, 명일: 1, 모레: 2, 내일모레: 2, 글피: 3, 어제: -1, 그제: -2, 그저께: -2,
};
const EN_RELATIVE: Record<string, number> = {
  today: 0, tonight: 0, tomorrow: 1, tmr: 1, yesterday: -1, "day after tomorrow": 2,
};

function koWeekOffset(word: string | undefined): number | null {
  if (!word) return null;
  const w = word.replace(/\s+/g, "");
  if (w === "이번주" || w === "금주") return 0;
  if (w === "다음주" || w === "담주" || w === "차주") return 1;
  if (w === "다다음주") return 2;
  if (w === "지난주" || w === "저번주") return -1;
  return null;
}

function weekday(today: LocalDate, target: number, weekOffset: number | null): LocalDate {
  if (weekOffset === null) {
    return addDays(today, (target - weekdayIndex(today) + 7) % 7);
  }
  return addDays(startOfWeek(today), weekOffset * 7 + target);
}

/** Month/day with no year: nearest occurrence, preferring the future after ~6 months back. */
function nearestYear(today: LocalDate, month: number, day: number): LocalDate | null {
  const { year } = parts(today);
  const thisYear = makeDate(year, month, day);
  if (thisYear && diffDays(thisYear, today) <= 183) return thisYear;
  return makeDate(year + 1, month, day) ?? thisYear;
}

function dayOfMonth(today: LocalDate, day: number): LocalDate | null {
  const { year, month, day: todayDay } = parts(today);
  if (day >= todayDay) {
    const inMonth = makeDate(year, month, day);
    if (inMonth) return inMonth;
  }
  const next = parts(addMonths(today, 1));
  return makeDate(next.year, next.month, day);
}

const DATE_RULES: DateRule[] = [
  // Absolute: 2026-12-08, 2026.12.8, 2026/12/08, 2026년 12월 8일
  { re: /(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?/, resolve: (m) => makeDate(+m[1], +m[2], +m[3]) },
  { re: /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/, resolve: (m) => makeDate(+m[1], +m[2], +m[3]) },
  // Korean month/day: 12월 8일
  { re: /(\d{1,2})\s*월\s*(\d{1,2})\s*일/, resolve: (m, t) => nearestYear(t, +m[1], +m[2]) },
  // Relative days: 3일 후, 2주 뒤, 1일 전
  { re: /(\d{1,3})\s*일\s*(후|뒤|전)/, resolve: (m, t) => addDays(t, (m[2] === "전" ? -1 : 1) * +m[1]) },
  { re: /(\d{1,2})\s*주\s*(후|뒤|전)/, resolve: (m, t) => addDays(t, (m[2] === "전" ? -7 : 7) * +m[1]) },
  // Weekday: (이번주|다음주|…) 금요일
  {
    re: new RegExp(`(이번\\s*주|금주|다다음\\s*주|다음\\s*주|담주|차주|지난\\s*주|저번\\s*주)?\\s*([${KO_WEEKDAYS}])요일`),
    resolve: (m, t) => weekday(t, KO_WEEKDAYS.indexOf(m[2]), koWeekOffset(m[1])),
  },
  // Relative words (longest first so 내일모레 wins over 내일)
  {
    re: new RegExp(`(${Object.keys(KO_RELATIVE).sort((a, b) => b.length - a.length).join("|")})`),
    resolve: (m, t) => addDays(t, KO_RELATIVE[m[1]]),
  },
  // English
  {
    re: new RegExp(`(${Object.keys(EN_RELATIVE).sort((a, b) => b.length - a.length).join("|")})\\b`),
    resolve: (m, t) => addDays(t, EN_RELATIVE[m[1]]),
  },
  { re: /\bin\s+(\d{1,3})\s+days?\b/, resolve: (m, t) => addDays(t, +m[1]) },
  { re: /\bin\s+(\d{1,2})\s+weeks?\b/, resolve: (m, t) => addDays(t, 7 * +m[1]) },
  {
    re: new RegExp(`\\b(this|next|last)?\\s*${EN_WEEKDAY_RE}\\b`),
    resolve: (m, t) => {
      const offset = m[1] === "this" ? 0 : m[1] === "next" ? 1 : m[1] === "last" ? -1 : null;
      return weekday(t, EN_WEEKDAYS.indexOf(m[2]), offset);
    },
  },
  {
    re: new RegExp(`\\b${EN_MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`),
    resolve: (m, t) => {
      const month = EN_MONTHS.indexOf(m[1]) + 1;
      return m[3] ? makeDate(+m[3], month, +m[2]) : nearestYear(t, month, +m[2]);
    },
  },
  {
    re: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${EN_MONTH_RE}(?:,?\\s+(\\d{4}))?`),
    resolve: (m, t) => {
      const month = EN_MONTHS.indexOf(m[2]) + 1;
      return m[3] ? makeDate(+m[3], month, +m[1]) : nearestYear(t, month, +m[1]);
    },
  },
  // Numeric month/day: 12/8 (after the year forms above)
  { re: /(?<![\d:])(\d{1,2})\/(\d{1,2})(?![\d/])/, resolve: (m, t) => nearestYear(t, +m[1], +m[2]) },
  // Day of month alone: 15일
  { re: /(?<!\d)(\d{1,2})\s*일(?!\s*(?:후|뒤|전))/, resolve: (m, t) => dayOfMonth(t, +m[1]) },
];

function applyMeridiem(hour: number, word: string | undefined): number | null {
  if (hour > 23) return null;
  switch (word) {
    case "오후": case "저녁": case "pm": case "p.m.":
      return hour < 12 ? hour + 12 : hour === 12 ? 12 : null;
    case "낮":
      return hour <= 6 ? hour + 12 : hour;
    case "밤":
      if (hour === 12) return 0;
      return hour >= 6 && hour < 12 ? hour + 12 : hour;
    case "오전": case "아침": case "새벽": case "am": case "a.m.":
      return hour === 12 ? 0 : hour <= 12 ? hour : null;
    default:
      return hour >= 1 && hour <= 6 ? hour + 12 : hour;
  }
}

const KO_MERIDIEM = "(오전|오후|아침|낮|저녁|밤|새벽)";

const TIME_RULES: TimeRule[] = [
  { re: /정오|\bnoon\b/, resolve: () => "12:00" },
  { re: /자정|\bmidnight\b/, resolve: () => "00:00" },
  // 오후 3:30, 3:30pm, 15:00
  {
    re: new RegExp(`(?:${KO_MERIDIEM}\\s*)?(?<![\\d/])(\\d{1,2}):(\\d{2})(?:\\s*(am|pm|a\\.m\\.|p\\.m\\.))?`),
    resolve: (m) => {
      const word = m[1] ?? m[4];
      const hour = word ? applyMeridiem(+m[2], word) : +m[2];
      return hour === null ? null : makeTime(hour, +m[3]);
    },
  },
  // 오후 3시 반, 3시 20분, 15시
  {
    re: new RegExp(`(?:${KO_MERIDIEM}\\s*)?(\\d{1,2})\\s*시(?:\\s*(?:(\\d{1,2})\\s*분|(반)))?`),
    resolve: (m) => {
      const hour = applyMeridiem(+m[2], m[1]);
      const minute = m[4] ? 30 : m[3] ? +m[3] : 0;
      return hour === null ? null : makeTime(hour, minute);
    },
  },
  // 3pm, 3 pm
  {
    re: /\b(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)(?![a-z])/,
    resolve: (m) => {
      const hour = applyMeridiem(+m[1], m[2]);
      return hour === null ? null : makeTime(hour, 0);
    },
  },
  // at 3
  {
    re: /\bat\s+(\d{1,2})\b(?!\s*[:/])/,
    resolve: (m) => {
      const hour = applyMeridiem(+m[1], undefined);
      return hour === null ? null : makeTime(hour, 0);
    },
  },
];

// Particles that may remain once the date and time are cut out ("내일 3시에" → "에").
const FILLER = /에(?=[\s,]|$)|\b(?:at|on)\b|[\s,]+/g;

function take<T>(input: string, rules: { re: RegExp; resolve: (m: RegExpExecArray) => T | null }[]):
  { value: T; rest: string } | null {
  for (const rule of rules) {
    const match = rule.re.exec(input);
    if (!match) continue;
    const value = rule.resolve(match);
    if (value === null) return null; // matched but impossible (31 Feb, 25시): reject
    return { value, rest: input.slice(0, match.index) + " " + input.slice(match.index + match[0].length) };
  }
  return null;
}

export function parseNaturalDate(input: string, context: NaturalContext): NaturalDate | null {
  let text = input.normalize("NFC").trim().toLowerCase();
  if (!text || text.length > 60) return null;

  const date = take(text, DATE_RULES.map((r) => ({ re: r.re, resolve: (m: RegExpExecArray) => r.resolve(m, context.today) })));
  if (date) text = date.rest;
  const time = take(text, TIME_RULES);
  if (time) text = time.rest;
  if (!date && !time) return null;

  // Everything must have been a date or time; leftover words mean it is not a date.
  if (text.replace(FILLER, "").length > 0) return null;

  const result: NaturalDate = { date: date ? date.value : context.today };
  if (time) result.time = time.value;
  return result;
}
