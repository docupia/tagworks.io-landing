// Tags that know what kind of thing they are.
//
// Every tag is stored as a canonical string key. classifyTag turns what the
// user typed into that key and tells the UI what kind of tag it is:
//
//   "2026-12-08 15:00" → { kind: "date", key: "2026-12-08 15:00", date: "2026-12-08", time: "15:00" }
//   "내일 3시"          → { kind: "date", key: "2026-12-10 15:00", converted: true, … }
//   "12,000원"          → { kind: "amount", key: "KRW 12000", currency: "KRW", minor: 12000 }
//   "@민수"             → { kind: "person", key: "@민수", name: "민수" }
//   "📍강남역", "장소: 강남역" → { kind: "place", key: "📍강남역", name: "강남역" }
//   "#여행"             → { kind: "plain", key: "여행" }
//
// Relative words are converted at the moment the tag is added, because
// "내일" written today must still mean the same day next week.
//
// New kinds (status, rating) are added as another recognizer in RECOGNIZERS; readStoredTag must then learn their key format too. Order
// matters: the first recognizer that accepts wins.

import { amountKey, parseAmount, readAmountKey, type Amount } from "./amount";
import { makeDate, makeTime, type LocalDate, type LocalTime } from "./dates";
import { parseNaturalDate, type NaturalContext } from "./natural";

export const MAX_TAG_LENGTH = 50;

export interface PlainTag {
  kind: "plain";
  key: string;
  label: string;
}

export interface DateTag {
  kind: "date";
  key: string;
  label: string;
  date: LocalDate;
  time?: LocalTime;
  /** True when the input was natural language and was rewritten as an absolute date. */
  converted?: boolean;
}

export interface AmountTag extends Amount {
  kind: "amount";
  key: string;
  label: string;
}

export interface PersonTag {
  kind: "person";
  key: string;
  label: string;
  name: string;
}

export interface PlaceTag {
  kind: "place";
  key: string;
  label: string;
  name: string;
}

export type Tag = PlainTag | DateTag | AmountTag | PersonTag | PlaceTag;

export const PERSON_PREFIX = "@";
export const PLACE_PREFIX = "📍";

export type TagContext = NaturalContext;

/** literal: safe when the user wrote "#…" (exact formats only, no guessing). */
type Recognizer = { literal: boolean; recognize: (input: string, context: TagContext) => Tag | null };

const STRICT_DATE = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?$/;

export function dateTag(date: LocalDate, time?: LocalTime, converted = false): DateTag {
  const key = time ? `${date} ${time}` : date;
  const tag: DateTag = { kind: "date", key, label: key, date };
  if (time) tag.time = time;
  if (converted) tag.converted = true;
  return tag;
}

function strictDate(input: string): DateTag | null {
  const match = STRICT_DATE.exec(input);
  if (!match) return null;
  const date = makeDate(+match[1], +match[2], +match[3]);
  if (!date) return null;
  if (match[4] === undefined) return dateTag(date);
  const time = makeTime(+match[4], +match[5]);
  return time ? dateTag(date, time) : null;
}

export function amountTag(amount: Amount): AmountTag {
  const key = amountKey(amount);
  return { kind: "amount", key, label: key, ...amount };
}

/** "@민수" → person. Keys are lower-cased like plain tags; the label keeps the case. */
export function personTag(name: string): PersonTag | null {
  const clean = name.replace(/\s+/g, " ").trim();
  if (!clean || clean.length > 40 || /[@#]/.test(clean)) return null;
  return { kind: "person", key: `${PERSON_PREFIX}${clean.toLocaleLowerCase()}`, label: `${PERSON_PREFIX}${clean}`, name: clean };
}

/** "📍강남역" → place. */
export function placeTag(name: string): PlaceTag | null {
  const clean = name.replace(/\s+/g, " ").trim();
  if (!clean || clean.length > 48 || clean.startsWith(PLACE_PREFIX)) return null;
  return { kind: "place", key: `${PLACE_PREFIX}${clean.toLocaleLowerCase()}`, label: `${PLACE_PREFIX}${clean}`, name: clean };
}

const PLACE_INPUT = /^(?:📍|장소\s*[:：]|place\s*:)\s*(.+)$/iu;

const RECOGNIZERS: Recognizer[] = [
  { literal: true, recognize: (input) => strictDate(input) },
  {
    literal: true,
    recognize: (input) => {
      const amount = parseAmount(input);
      return amount ? amountTag(amount) : null;
    },
  },
  { literal: true, recognize: (input) => (input.startsWith(PERSON_PREFIX) ? personTag(input.slice(1)) : null) },
  {
    literal: true,
    recognize: (input) => {
      const match = PLACE_INPUT.exec(input);
      return match ? placeTag(match[1]) : null;
    },
  },
  {
    literal: false,
    recognize: (input, context) => {
      const natural = parseNaturalDate(input, context);
      return natural ? dateTag(natural.date, natural.time, true) : null;
    },
  },
];

/** Cleans a typed tag: trims, drops a leading #, collapses spaces, NFC. */
export function cleanTagInput(input: string): string {
  return input.normalize("NFC").replace(/^#+/, "").replace(/\s+/g, " ").trim().slice(0, MAX_TAG_LENGTH);
}

export function plainTag(input: string): PlainTag | null {
  const label = cleanTagInput(input);
  if (!label) return null;
  return { kind: "plain", key: label.toLocaleLowerCase(), label };
}

/**
 * Classifies what the user typed as a tag. A leading "#" turns off
 * natural-language guessing, so "#오늘" stays the word 오늘 instead of
 * becoming today's date ("#2026-12-08" and "#12,000원" keep their kind).
 */
export function classifyTag(input: string, context: TagContext): Tag | null {
  const literal = /^\s*#/.test(input);
  const cleaned = cleanTagInput(input);
  if (!cleaned) return null;
  for (const recognizer of RECOGNIZERS) {
    if (literal && !recognizer.literal) continue;
    const tag = recognizer.recognize(cleaned, context);
    if (tag) return tag;
  }
  return plainTag(cleaned);
}

/**
 * Reads a key that was already stored (no natural-language guessing, no
 * today needed). Canonical date and amount keys are read back as such.
 */
export function readStoredTag(key: string): Tag {
  const date = /^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?$/.test(key) ? strictDate(key) : null;
  if (date) return date;
  const amount = readAmountKey(key);
  if (amount) return amountTag(amount);
  if (key.startsWith(PERSON_PREFIX)) {
    const person = personTag(key.slice(PERSON_PREFIX.length));
    if (person) return person;
  }
  if (key.startsWith(PLACE_PREFIX)) {
    const place = placeTag(key.slice(PLACE_PREFIX.length));
    if (place) return place;
  }
  return { kind: "plain", key, label: key };
}
