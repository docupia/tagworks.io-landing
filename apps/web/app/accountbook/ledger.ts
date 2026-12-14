// Account Book: the ledger rules, kept free of React so tests can check them.
//
// The idea (2026-12-15): recording every small purchase is not realistic, so each
// month's "misc" budget is booked as spent on the 1st. Logging a misc purchase is
// optional and only shrinks that month's envelope; it never moves the book balance.
// When you type in the real bank balance, bank − book is what is really left of the
// misc money (negative: overspent, or something went unrecorded), and one tap can
// set the book to the bank with an "adjust" entry.

export const ENTRY_KINDS = ["income", "expense", "misc", "miscUse", "adjust"] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export interface Entry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  kind: EntryKind;
  /** Whole currency units. Positive, except "adjust", which is signed (+ raises the book). */
  amount: number;
  memo: string;
}

/** A bank-balance check: what the bank said and what the book said at the time. */
export interface Check {
  id: string;
  date: string;
  bank: number;
  book: number;
}

export interface Book {
  version: 1;
  /** Bank balance when the book was started. */
  startBalance: number;
  startDate: string;
  /** Booked as spent on the 1st of every month from the start month on. 0 = no envelope. */
  miscBudget: number;
  entries: Entry[];
  checks: Check[];
  /** Months whose misc entry was deleted on purpose, so it is not booked again. */
  skippedMisc?: string[];
  /** The money unit the person chose ("원", "$", "RM"…), shown before or after amounts. */
  unit?: MoneyUnit;
}

export interface MoneyUnit {
  symbol: string;
  position: "before" | "after";
}

export const MAX_UNIT = 6;
/** Quick picks in the unit field; anything else can be typed. */
export const UNIT_PRESETS: MoneyUnit[] = [
  { symbol: "원", position: "after" },
  { symbol: "$", position: "before" },
  { symbol: "RM", position: "before" },
  { symbol: "¥", position: "before" },
  { symbol: "€", position: "before" },
  { symbol: "£", position: "before" },
];

export function cleanUnit(unit: Partial<MoneyUnit> | undefined, fallback: MoneyUnit): MoneyUnit {
  if (!unit || typeof unit !== "object") return fallback;
  const symbol = typeof unit.symbol === "string" ? [...unit.symbol.replace(/[\s\d]+/g, " ").trim()].slice(0, MAX_UNIT).join("") : fallback.symbol;
  const position = unit.position === "before" || unit.position === "after" ? unit.position : fallback.position;
  return { symbol, position };
}

/** 12000 with "원" after → "12,000원"; with "RM" before → "RM 12,000" (a space next to letters). */
export function formatMoney(value: number, unit: MoneyUnit, localeTag: string): string {
  const number = new Intl.NumberFormat(localeTag).format(value);
  if (!unit.symbol) return number;
  const letters = /\p{L}{2,}|[A-Za-z]/u.test(unit.symbol) && !/^[원円元]$/.test(unit.symbol);
  const gap = letters ? " " : "";
  return unit.position === "before" ? `${unit.symbol}${gap}${number}` : `${number}${gap}${unit.symbol}`;
}

export const MAX_AMOUNT = 1_000_000_000_000;
export const MAX_MEMO = 80;

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function addMonths(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const index = year * 12 + (mon - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** "12,000", "12000원", "₩ 12 000" → 12000. Null when it is not a usable amount. */
export function parseAmount(input: string, { allowNegative = false, allowZero = false } = {}): number | null {
  // Whole units only: the unit, spaces and group separators ("," or "." by language) are dropped.
  const cleaned = String(input).replace(/[^\d-]/g, "");
  if (!/^-?\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_AMOUNT) return null;
  if (value < 0 && !allowNegative) return null;
  if (value === 0 && !allowZero) return null;
  return value;
}

export function cleanMemo(input: string): string {
  return String(input).replace(/\s+/g, " ").trim().slice(0, MAX_MEMO);
}

export function newBook(startBalance: number, startDate: string, miscBudget: number, unit?: MoneyUnit): Book {
  return ensureMisc({ version: 1, startBalance, startDate, miscBudget, entries: [], checks: [], ...(unit ? { unit } : {}) }, monthOf(startDate));
}

/** How an entry moves the book balance. */
export function effect(entry: Entry): number {
  switch (entry.kind) {
    case "income": return entry.amount;
    case "expense":
    case "misc": return -entry.amount;
    case "adjust": return entry.amount;
    default: return 0; // miscUse: already counted in the month's misc entry
  }
}

export function bookBalance(book: Book): number {
  return book.entries.reduce((sum, entry) => sum + effect(entry), book.startBalance);
}

export function miscEntry(book: Book, month: string): Entry | undefined {
  return book.entries.find((entry) => entry.kind === "misc" && monthOf(entry.date) === month);
}

/**
 * Books this month's misc budget on the 1st if it is not there yet. Months before the
 * book started are left alone, and so is a month whose misc entry was deleted on purpose
 * (`skippedMisc`), so reopening the app does not bring it back.
 */
export function ensureMisc(book: Book, month: string): Book {
  if (book.miscBudget <= 0 || month < monthOf(book.startDate) || book.skippedMisc?.includes(month) || miscEntry(book, month)) return book;
  const date = month === monthOf(book.startDate) ? book.startDate : `${month}-01`;
  return { ...book, entries: [...book.entries, { id: newId(), date, kind: "misc", amount: book.miscBudget, memo: "" }] };
}

/** A new monthly budget also resizes this month's envelope (the past stays as it was). */
export function setMiscBudget(book: Book, budget: number, month: string): Book {
  const current = miscEntry(book, month);
  const entries = budget <= 0
    ? book.entries.filter((entry) => entry !== current)
    : book.entries.map((entry) => (entry === current ? { ...entry, amount: budget } : entry));
  const skippedMisc = book.skippedMisc?.filter((item) => item !== month);
  return ensureMisc({ ...book, miscBudget: Math.max(0, budget), entries, ...(skippedMisc ? { skippedMisc } : {}) }, month);
}

export interface MonthSummary {
  income: number;
  expense: number;
  misc: number;
  adjust: number;
  /** Change of the book balance over the month. */
  net: number;
}

export function monthSummary(book: Book, month: string): MonthSummary {
  const summary = { income: 0, expense: 0, misc: 0, adjust: 0, net: 0 };
  for (const entry of book.entries) {
    if (monthOf(entry.date) !== month) continue;
    if (entry.kind === "income") summary.income += entry.amount;
    else if (entry.kind === "expense") summary.expense += entry.amount;
    else if (entry.kind === "misc") summary.misc += entry.amount;
    else if (entry.kind === "adjust") summary.adjust += entry.amount;
    summary.net += effect(entry);
  }
  return summary;
}

export type EnvelopeState = "none" | "fresh" | "ok" | "tight" | "empty" | "over";

export interface Envelope {
  budget: number;
  used: number;
  left: number;
  /** 0–1 of the budget used (capped at 1 for the bar). */
  ratio: number;
  state: EnvelopeState;
}

/** The month's misc envelope, by what was logged (logging is optional, so this is a floor). */
export function envelope(book: Book, month: string): Envelope {
  const budget = miscEntry(book, month)?.amount ?? 0;
  const used = book.entries
    .filter((entry) => entry.kind === "miscUse" && monthOf(entry.date) === month)
    .reduce((sum, entry) => sum + entry.amount, 0);
  const left = budget - used;
  const ratio = budget > 0 ? Math.min(1, used / budget) : 0;
  const state: EnvelopeState = budget <= 0 ? "none"
    : used === 0 ? "fresh"
    : left < 0 ? "over"
    : left === 0 ? "empty"
    : ratio >= 0.8 ? "tight"
    : "ok";
  return { budget, used, left, ratio, state };
}

export type ReconcileState = "match" | "left" | "short";

/** Bank vs book. A positive gap is misc money still in the bank; negative, overspent or unrecorded. */
export function reconcile(book: Book, bank: number): { book: number; bank: number; gap: number; state: ReconcileState } {
  const balance = bookBalance(book);
  const gap = bank - balance;
  return { book: balance, bank, gap, state: gap === 0 ? "match" : gap > 0 ? "left" : "short" };
}

/** Records a check; with `align`, also adds the adjust entry that makes the book equal the bank. */
export function recordCheck(book: Book, bank: number, date: string, align: boolean): Book {
  const { book: balance, gap } = reconcile(book, bank);
  const check: Check = { id: newId(), date, bank, book: balance };
  const entries = align && gap !== 0
    ? [...book.entries, { id: newId(), date, kind: "adjust" as const, amount: gap, memo: "" }]
    : book.entries;
  return { ...book, entries, checks: [...book.checks, check] };
}

/** Deletes an entry; deleting a month's misc entry also stops it from being booked again. */
export function removeEntry(book: Book, id: string): Book {
  const entry = book.entries.find((item) => item.id === id);
  if (!entry) return book;
  const skippedMisc = entry.kind === "misc" ? [...new Set([...(book.skippedMisc ?? []), monthOf(entry.date)])] : book.skippedMisc;
  return { ...book, entries: book.entries.filter((item) => item.id !== id), ...(skippedMisc ? { skippedMisc } : {}) };
}

/** Newest first: by date, then the one added later. */
export function entriesOf(book: Book, month: string): Entry[] {
  const order = new Map(book.entries.map((entry, index) => [entry.id, index]));
  return book.entries
    .filter((entry) => monthOf(entry.date) === month)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (order.get(b.id) ?? 0) - (order.get(a.id) ?? 0)));
}

/** Months from the book's start to `today`'s month (and any month that has entries), newest first. */
export function monthsOf(book: Book, today: string): string[] {
  const months = new Set<string>();
  for (let month = monthOf(book.startDate); month <= monthOf(today); month = addMonths(month, 1)) months.add(month);
  for (const entry of book.entries) months.add(monthOf(entry.date));
  return [...months].sort().reverse();
}

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function isInt(value: unknown, { signed = false } = {}): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && Math.abs(value) <= MAX_AMOUNT && (signed || value >= 0);
}

/** Reads a saved or imported book; null when the shape is wrong (nothing is half-loaded). */
export function parseBook(raw: unknown): Book | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== 1 || !isInt(data.startBalance, { signed: true }) || typeof data.startDate !== "string" || !DATE.test(data.startDate)) return null;
  if (!isInt(data.miscBudget) || !Array.isArray(data.entries) || !Array.isArray(data.checks)) return null;
  const entries: Entry[] = [];
  for (const item of data.entries) {
    const entry = item as Record<string, unknown>;
    if (!entry || typeof entry.id !== "string" || typeof entry.date !== "string" || !DATE.test(entry.date)) return null;
    if (!(ENTRY_KINDS as readonly string[]).includes(entry.kind as string)) return null;
    const signed = entry.kind === "adjust";
    if (!isInt(entry.amount, { signed })) return null;
    entries.push({ id: entry.id, date: entry.date, kind: entry.kind as EntryKind, amount: entry.amount as number, memo: cleanMemo(typeof entry.memo === "string" ? entry.memo : "") });
  }
  const checks: Check[] = [];
  for (const item of data.checks) {
    const check = item as Record<string, unknown>;
    if (!check || typeof check.id !== "string" || typeof check.date !== "string" || !DATE.test(check.date)) return null;
    if (!isInt(check.bank, { signed: true }) || !isInt(check.book, { signed: true })) return null;
    checks.push({ id: check.id, date: check.date, bank: check.bank as number, book: check.book as number });
  }
  const skippedMisc = Array.isArray(data.skippedMisc)
    ? data.skippedMisc.filter((month): month is string => typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    : [];
  return {
    version: 1, startBalance: data.startBalance as number, startDate: data.startDate, miscBudget: data.miscBudget as number,
    entries, checks, ...(skippedMisc.length ? { skippedMisc } : {}),
    ...(data.unit && typeof data.unit === "object" ? { unit: cleanUnit(data.unit as Partial<MoneyUnit>, { symbol: "", position: "after" }) } : {}),
  };
}
