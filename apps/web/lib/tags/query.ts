// Tag-combination search.
//
// A query is space-separated terms; a note must satisfy every term.
//
//   여행 서울            notes tagged 여행 AND 서울
//   여행|출장            tagged 여행 OR 출장
//   -완료                not tagged 완료
//   2026-12              has a date tag in December 2026
//   2026-12-01..2026-12-15   has a date tag in that range (either end may be YYYY-MM)
//   오늘 내일 이번주 다음주 지난주 이번달 다음달 지난달
//   today tomorrow week month
//                        has a date tag in that period
//   작성:이번달 created:2026-12 작성:2026-12-01..2026-12-15
//                        written (created) in that period, in the reader's time zone
//   "회의록"             body or tags contain the text
//   #오늘                the plain tag 오늘 (a leading # never means a date)
//   #"claude code"       a tag that contains spaces
//   @민수 장소:강남역 12,000원
//                        tag terms are read like the tag box (person, place, amount)
//
// Terms can be negated with "-", including dates ("-이번주").

import { addDays, addMonths, endOfMonth, makeDate, startOfMonth, startOfWeek, todayIn, type LocalDate } from "./dates";
import { classifyTag, readStoredTag } from "./recognize";

export interface SearchableNote {
  body: string;
  /** Canonical tag keys as produced by classifyTag(...).key */
  tags: readonly string[];
  /** ISO 8601; needed only for 작성:/created: terms. */
  createdAt?: string;
}

export interface DateRange {
  from: LocalDate;
  to: LocalDate; // inclusive
}

export type Condition =
  | { type: "tags"; anyOf: string[] }
  | { type: "date"; range: DateRange }
  | { type: "created"; range: DateRange; timeZone: string }
  | { type: "text"; text: string };

export interface QueryTerm {
  negate: boolean;
  condition: Condition;
}

export interface QueryContext {
  today: LocalDate;
  /** For 작성:/created: terms. Defaults to UTC. */
  timeZone?: string;
}

/** A tag term, read exactly like the tag box reads "#…" (no date guessing). */
function tagTerm(part: string, context: QueryContext): string | null {
  const tag = classifyTag(`#${part}`, context);
  return tag ? tag.key.toLocaleLowerCase() : null;
}

const CREATED_PREFIX = /^(?:작성|created)[:：]/i;

function monthOrDay(value: string, edge: "from" | "to"): LocalDate | null {
  const day = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (day) return makeDate(+day[1], +day[2], +day[3]);
  const month = /^(\d{4})-(\d{1,2})$/.exec(value);
  if (!month) return null;
  const first = makeDate(+month[1], +month[2], 1);
  if (!first) return null;
  return edge === "from" ? first : endOfMonth(first);
}

function periodRange(word: string, today: LocalDate): DateRange | null {
  const week = startOfWeek(today);
  const month = startOfMonth(today);
  switch (word) {
    case "오늘": case "today": return { from: today, to: today };
    case "내일": case "tomorrow": return { from: addDays(today, 1), to: addDays(today, 1) };
    case "어제": case "yesterday": return { from: addDays(today, -1), to: addDays(today, -1) };
    case "이번주": case "week": return { from: week, to: addDays(week, 6) };
    case "다음주": return { from: addDays(week, 7), to: addDays(week, 13) };
    case "지난주": return { from: addDays(week, -7), to: addDays(week, -1) };
    case "이번달": case "month": return { from: month, to: endOfMonth(month) };
    case "다음달": { const next = addMonths(month, 1); return { from: next, to: endOfMonth(next) }; }
    case "지난달": { const prev = addMonths(month, -1); return { from: prev, to: endOfMonth(prev) }; }
    default: return null;
  }
}

function dateCondition(term: string, today: LocalDate): DateRange | null {
  const period = periodRange(term, today);
  if (period) return period;
  const [left, right, extra] = term.split("..");
  if (extra !== undefined) return null;
  if (right !== undefined) {
    const from = monthOrDay(left, "from");
    const to = monthOrDay(right, "to");
    return from && to && from <= to ? { from, to } : null;
  }
  const from = monthOrDay(term, "from");
  const to = monthOrDay(term, "to");
  return from && to ? { from, to } : null;
}

// -"text", #"tag with spaces", -#"tag", or any run of non-space characters.
const TOKEN_RE = /(-?)(#?)"([^"]*)"|(\S+)/g;

/** The raw tokens of a query, as typed. */
function rawTokens(query: string): string[] {
  return [...query.normalize("NFC").matchAll(TOKEN_RE)].map((match) => match[0]);
}

/**
 * The query token that selects exactly this stored tag key. The # keeps
 * words like "오늘" from being read as dates, and quotes keep spaces.
 */
export function tagQueryToken(key: string): string {
  return /[\s"|]/.test(key) || key.startsWith("-") ? `#"${key.replace(/"/g, "")}"` : `#${key}`;
}

export function hasQueryToken(query: string, token: string): boolean {
  return rawTokens(query).includes(token.normalize("NFC"));
}

/** Adds the token to the query, or removes it if it is already there (tag chips). */
export function toggleQueryToken(query: string, token: string): string {
  const tokens = rawTokens(query);
  const normalized = token.normalize("NFC");
  const next = tokens.includes(normalized) ? tokens.filter((item) => item !== normalized) : [...tokens, normalized];
  return next.join(" ");
}

export function parseQuery(query: string, context: QueryContext): QueryTerm[] {
  const terms: QueryTerm[] = [];
  for (const match of query.normalize("NFC").matchAll(TOKEN_RE)) {
    if (match[4] === undefined) {
      const negate = match[1] === "-";
      if (match[2] === "#") {
        const tag = tagTerm(match[3], context);
        if (tag) terms.push({ negate, condition: { type: "tags", anyOf: [tag] } });
      } else {
        const text = match[3].trim().toLocaleLowerCase();
        if (text) terms.push({ negate, condition: { type: "text", text } });
      }
      continue;
    }

    let token = match[4];
    if (token === "-") continue;
    const negate = token.startsWith("-");
    if (negate) token = token.slice(1);

    if (CREATED_PREFIX.test(token)) {
      const range = dateCondition(token.replace(CREATED_PREFIX, "").toLowerCase(), context.today);
      if (range) {
        terms.push({ negate, condition: { type: "created", range, timeZone: context.timeZone ?? "UTC" } });
        continue;
      }
    }

    if (!token.startsWith("#")) {
      const range = dateCondition(token.toLowerCase(), context.today);
      if (range) {
        terms.push({ negate, condition: { type: "date", range } });
        continue;
      }
    }

    const anyOf = token.split("|").map((part) => tagTerm(part, context)).filter((key): key is string => Boolean(key));
    if (anyOf.length) terms.push({ negate, condition: { type: "tags", anyOf } });
  }
  return terms;
}

function satisfies(note: SearchableNote, condition: Condition): boolean {
  switch (condition.type) {
    case "tags": {
      const keys = new Set(note.tags.map((tag) => tag.toLocaleLowerCase()));
      return condition.anyOf.some((tag) => keys.has(tag));
    }
    case "date":
      return note.tags.some((key) => {
        const tag = readStoredTag(key);
        return tag.kind === "date" && tag.date >= condition.range.from && tag.date <= condition.range.to;
      });
    case "created": {
      if (!note.createdAt) return false;
      const written = Date.parse(note.createdAt);
      if (!Number.isFinite(written)) return false;
      const day = todayIn(condition.timeZone, new Date(written));
      return day >= condition.range.from && day <= condition.range.to;
    }
    case "text":
      return note.body.toLocaleLowerCase().includes(condition.text)
        || note.tags.some((tag) => tag.toLocaleLowerCase().includes(condition.text));
  }
}

export function matchesQuery(note: SearchableNote, terms: readonly QueryTerm[]): boolean {
  return terms.every((term) => satisfies(note, term.condition) !== term.negate);
}

export function searchNotes<T extends SearchableNote>(notes: readonly T[], query: string, context: QueryContext): T[] {
  const terms = parseQuery(query, context);
  return terms.length ? notes.filter((note) => matchesQuery(note, terms)) : [...notes];
}
