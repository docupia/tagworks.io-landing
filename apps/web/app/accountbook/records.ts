// Account Book ↔ sync records (see lib/app-sync/records.ts for the sync rules).
//
//   settings            start balance, start date, monthly misc budget, money unit
//   entry:<id>          one income / expense / misc use / adjust entry
//   misc:<YYYY-MM>      the month's misc budget entry (one per month on every device)
//   check:<id>          one bank-balance check
//   skip:<YYYY-MM>      a month whose misc entry was deleted on purpose
//
// The misc entry is keyed by month, not by id: two devices that each book the new
// month's misc budget on the 1st end up with one entry, not two.

import type { RecordAdapter, RecordData, Records } from "@/lib/app-sync/records";
import { cleanMemo, cleanUnit, ENTRY_KINDS, MAX_AMOUNT, MAX_UNIT, monthOf, type Book, type Check, type Entry, type EntryKind } from "./ledger";

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const ID = /^[^\u0000-\u001f\u007f]{1,100}$/;

function isInt(value: unknown, signed = false): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && Math.abs(value) <= MAX_AMOUNT && (signed || value >= 0);
}

function readEntry(data: Record<string, unknown>): Entry | null {
  if (typeof data.id !== "string" || !ID.test(data.id) || typeof data.date !== "string" || !DATE.test(data.date)) return null;
  if (!(ENTRY_KINDS as readonly string[]).includes(data.kind as string)) return null;
  if (!isInt(data.amount, data.kind === "adjust")) return null;
  if (data.memo !== undefined && typeof data.memo !== "string") return null;
  return { id: data.id, date: data.date, kind: data.kind as EntryKind, amount: data.amount, memo: cleanMemo(typeof data.memo === "string" ? data.memo : "") };
}

export function validateRecord(id: string, raw: unknown): RecordData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  if (id === "settings") {
    if (!isInt(data.startBalance, true) || typeof data.startDate !== "string" || !DATE.test(data.startDate) || !isInt(data.miscBudget)) return null;
    const unit = data.unit && typeof data.unit === "object" && !Array.isArray(data.unit)
      ? cleanUnit(data.unit as { symbol?: string; position?: "before" | "after" }, { symbol: "", position: "after" })
      : undefined;
    if (unit && [...unit.symbol].length > MAX_UNIT) return null;
    return { startBalance: data.startBalance, startDate: data.startDate, miscBudget: data.miscBudget, ...(unit ? { unit } : {}) };
  }
  const colon = id.indexOf(":");
  const type = id.slice(0, colon);
  const key = id.slice(colon + 1);
  if (colon < 1 || !key) return null;
  if (type === "entry") {
    const entry = readEntry(data);
    return entry && entry.id === key && entry.kind !== "misc" ? { ...entry } : null;
  }
  if (type === "misc") {
    const entry = readEntry(data);
    return MONTH.test(key) && entry && entry.kind === "misc" && monthOf(entry.date) === key ? { ...entry } : null;
  }
  if (type === "check") {
    if (data.id !== key || !ID.test(key) || typeof data.date !== "string" || !DATE.test(data.date) || !isInt(data.bank, true) || !isInt(data.book, true)) return null;
    return { id: key, date: data.date, bank: data.bank, book: data.book };
  }
  if (type === "skip") return MONTH.test(key) && Object.keys(data).length === 0 ? {} : null;
  return null;
}

export function bookToRecords(book: Book | null): Records {
  const records: Records = new Map();
  if (!book) return records;
  records.set("settings", {
    startBalance: book.startBalance, startDate: book.startDate, miscBudget: book.miscBudget, ...(book.unit ? { unit: { ...book.unit } } : {}),
  });
  for (const entry of book.entries) {
    const data = { id: entry.id, date: entry.date, kind: entry.kind, amount: entry.amount, memo: entry.memo };
    records.set(entry.kind === "misc" ? `misc:${monthOf(entry.date)}` : `entry:${entry.id}`, data);
  }
  for (const check of book.checks) records.set(`check:${check.id}`, { id: check.id, date: check.date, bank: check.bank, book: check.book });
  for (const month of book.skippedMisc ?? []) records.set(`skip:${month}`, {});
  return records;
}

/**
 * The book from records, or null when there are no settings (no book yet, or deleted
 * everywhere). Entries and checks keep the order they had on this device; new ones
 * follow, oldest date first.
 */
export function recordsToBook(records: Records, previous: Book | null): Book | null {
  const settings = records.get("settings");
  if (!settings) return null;
  const entries = new Map<string, Entry>();
  const checks = new Map<string, Check>();
  const skipped: string[] = [];
  for (const [id, data] of records) {
    if (id.startsWith("entry:") || id.startsWith("misc:")) entries.set(String(data.id), data as unknown as Entry);
    else if (id.startsWith("check:")) checks.set(String(data.id), data as unknown as Check);
    else if (id.startsWith("skip:")) skipped.push(id.slice(5));
  }
  const ordered = <T extends { id: string; date: string }>(items: Map<string, T>, before: readonly T[]): T[] => {
    const kept = before.filter((item) => items.has(item.id)).map((item) => items.get(item.id)!);
    const known = new Set(kept.map((item) => item.id));
    const added = [...items.values()].filter((item) => !known.has(item.id)).sort((a, b) => a.date.localeCompare(b.date));
    return [...kept, ...added].map((item) => ({ ...item }));
  };
  const unit = settings.unit as Book["unit"] | undefined;
  return {
    version: 1,
    startBalance: settings.startBalance as number,
    startDate: settings.startDate as string,
    miscBudget: settings.miscBudget as number,
    entries: ordered(entries, previous?.entries ?? []),
    checks: ordered(checks, previous?.checks ?? []),
    ...(skipped.length ? { skippedMisc: skipped.sort() } : {}),
    ...(unit ? { unit: { ...unit } } : {}),
  };
}

export const accountBookAdapter: RecordAdapter<Book | null> = {
  toRecords: bookToRecords,
  fromRecords: recordsToBook,
  validate: validateRecord,
  // The month's misc entry booked automatically gets the same stamp on every device (the
  // 1st of the month), so it never outranks a deletion or a budget change made on another one.
  createdStamp: (id) => (id.startsWith("misc:") ? `${id.slice(5)}-01T00:00:00.000Z` : undefined),
  countUserRecords: (records) => [...records.keys()].filter((id) => id.startsWith("entry:") || id.startsWith("check:")).length,
};
