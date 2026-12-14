import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ACCOUNT_BOOK_COPY } from "../app/accountbook/copy";
import {
  addMonths, bookBalance, cleanUnit, ensureMisc, formatMoney, entriesOf, envelope, monthsOf, monthSummary, newBook, parseAmount,
  parseBook, recordCheck, reconcile, removeEntry, setMiscBudget, type Book, type EntryKind,
} from "../app/accountbook/ledger";

const add = (book: Book, kind: EntryKind, amount: number, date: string, memo = ""): Book =>
  ({ ...book, entries: [...book.entries, { id: `${kind}-${book.entries.length}`, date, kind, amount, memo }] });

test("amounts: separators and 원 are fine; zero and minus only where allowed", () => {
  assert.equal(parseAmount("12,000"), 12000);
  assert.equal(parseAmount("12000원"), 12000);
  assert.equal(parseAmount(" ₩ 1 200 "), 1200);
  assert.equal(parseAmount("0"), null);
  assert.equal(parseAmount("0", { allowZero: true }), 0);
  assert.equal(parseAmount("-5,000"), null);
  assert.equal(parseAmount("-5,000", { allowNegative: true }), -5000);
  assert.equal(parseAmount("1.200.000"), 1_200_000, "German and Spanish group with dots");
  assert.equal(parseAmount("RM 12,000"), 12000);
  assert.equal(parseAmount("abc"), null);
  assert.equal(parseAmount("9".repeat(16)), null);
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2027-01", -1), "2026-12");
});

test("the money unit is the person's own, before or after the amount", () => {
  assert.equal(formatMoney(12000, { symbol: "원", position: "after" }, "ko-KR"), "12,000원");
  assert.equal(formatMoney(12000, { symbol: "$", position: "before" }, "en-US"), "$12,000");
  assert.equal(formatMoney(-12000, { symbol: "RM", position: "before" }, "en-US"), "RM -12,000");
  assert.equal(formatMoney(12000, { symbol: "USD", position: "after" }, "en-US"), "12,000 USD");
  assert.equal(formatMoney(12000, { symbol: "円", position: "after" }, "ja-JP"), "12,000円");
  assert.equal(formatMoney(12000, { symbol: "", position: "after" }, "de-DE"), "12.000");
  const fallback = { symbol: "원", position: "after" } as const;
  assert.deepEqual(cleanUnit({ symbol: "  R M 12 ", position: "before" }, fallback), { symbol: "R M", position: "before" });
  assert.deepEqual(cleanUnit({ symbol: "ABCDEFGHIJ", position: "sideways" as never }, fallback), { symbol: "ABCDEF", position: "after" });
  assert.deepEqual(cleanUnit(undefined, fallback), fallback);
  const book = newBook(0, "2026-12-01", 0, { symbol: "RM", position: "before" });
  assert.deepEqual(parseBook(JSON.parse(JSON.stringify(book)))?.unit, { symbol: "RM", position: "before" });
  assert.equal(parseBook({ ...book, unit: undefined })?.unit, undefined, "older books have no unit yet");
});

test("the month's misc budget is booked as spent when the book starts, once", () => {
  const book = newBook(1_000_000, "2026-12-15", 300_000);
  assert.equal(bookBalance(book), 700_000);
  assert.equal(ensureMisc(book, "2026-12"), book, "not booked twice");
  const january = ensureMisc(book, "2027-01");
  assert.equal(bookBalance(january), 400_000);
  assert.equal(january.entries.at(-1)?.date, "2027-01-01");
  assert.equal(ensureMisc(book, "2026-11"), book, "months before the start are left alone");
  assert.equal(bookBalance(newBook(1_000_000, "2026-12-15", 0)), 1_000_000, "no budget, no envelope");
});

test("logging misc spending shrinks the envelope but never the book balance", () => {
  let book = newBook(1_000_000, "2026-12-01", 300_000);
  book = add(book, "income", 3_000_000, "2026-12-10");
  book = add(book, "expense", 800_000, "2026-12-11");
  const before = bookBalance(book);
  book = add(book, "miscUse", 50_000, "2026-12-12", "coffee");
  assert.equal(bookBalance(book), before);
  assert.equal(before, 1_000_000 - 300_000 + 3_000_000 - 800_000);
  assert.deepEqual(envelope(book, "2026-12"), { budget: 300_000, used: 50_000, left: 250_000, ratio: 50_000 / 300_000, state: "ok" });
  assert.equal(envelope(add(book, "miscUse", 200_000, "2026-12-13"), "2026-12").state, "tight");
  assert.equal(envelope(add(book, "miscUse", 250_000, "2026-12-13"), "2026-12").state, "empty");
  const over = envelope(add(book, "miscUse", 300_000, "2026-12-13"), "2026-12");
  assert.equal(over.state, "over");
  assert.equal(over.left, -50_000);
  assert.equal(over.ratio, 1);
  assert.equal(envelope(newBook(1, "2026-12-01", 0), "2026-12").state, "none");
  const summary = monthSummary(book, "2026-12");
  assert.deepEqual(summary, { income: 3_000_000, expense: 800_000, misc: 300_000, adjust: 0, net: 1_900_000 });
});

test("the bank check: the gap is the misc money really left, and aligning makes the book equal the bank", () => {
  let book = newBook(1_000_000, "2026-12-01", 300_000);
  book = add(book, "expense", 100_000, "2026-12-05");
  // Book: 600,000. Spent 180,000 of misc for real, so the bank has 720,000.
  assert.deepEqual(reconcile(book, 720_000), { book: 600_000, bank: 720_000, gap: 120_000, state: "left" });
  assert.equal(reconcile(book, 550_000).state, "short");
  assert.equal(reconcile(book, 600_000).state, "match");

  const noted = recordCheck(book, 720_000, "2026-12-31", false);
  assert.equal(bookBalance(noted), 600_000);
  assert.deepEqual(noted.checks.map(({ bank, book: balance, date }) => ({ bank, balance, date })), [{ bank: 720_000, balance: 600_000, date: "2026-12-31" }]);

  const aligned = recordCheck(book, 550_000, "2026-12-31", true);
  assert.equal(bookBalance(aligned), 550_000);
  assert.equal(aligned.entries.at(-1)?.kind, "adjust");
  assert.equal(aligned.entries.at(-1)?.amount, -50_000);
  assert.equal(recordCheck(book, 600_000, "2026-12-31", true).entries.length, book.entries.length, "no adjust entry for a zero gap");
});

test("a new budget resizes this month's envelope; a deleted envelope stays deleted", () => {
  let book = newBook(1_000_000, "2026-11-20", 300_000);
  book = ensureMisc(book, "2026-12");
  book = setMiscBudget(book, 200_000, "2026-12");
  assert.equal(envelope(book, "2026-12").budget, 200_000);
  assert.equal(envelope(book, "2026-11").budget, 300_000, "the past stays as it was");
  assert.equal(bookBalance(book), 500_000);

  const misc = book.entries.find((entry) => entry.kind === "misc" && entry.date.startsWith("2026-12"))!;
  const removed = removeEntry(book, misc.id);
  assert.deepEqual(removed.skippedMisc, ["2026-12"]);
  assert.equal(ensureMisc(removed, "2026-12"), removed, "reopening the app does not book it again");
  assert.equal(envelope(setMiscBudget(removed, 100_000, "2026-12"), "2026-12").budget, 100_000, "setting a budget brings it back");
  assert.equal(envelope(setMiscBudget(book, 0, "2026-12"), "2026-12").state, "none");
});

test("lists run newest first, and every month since the start is there", () => {
  let book = newBook(0, "2026-10-03", 0);
  book = add(book, "income", 10, "2026-12-02", "a");
  book = add(book, "expense", 5, "2026-12-09", "b");
  book = add(book, "expense", 7, "2026-12-02", "c");
  assert.deepEqual(entriesOf(book, "2026-12").map((entry) => entry.memo), ["b", "c", "a"]);
  assert.deepEqual(monthsOf(book, "2026-12-15"), ["2026-12", "2026-11", "2026-10"]);
});

test("saved and imported books are checked before they are used", () => {
  let book = newBook(-20_000, "2026-12-01", 300_000);
  book = recordCheck(add(book, "miscUse", 1000, "2026-12-02", "  coffee   beans "), 250_000, "2026-12-03", true);
  const round = parseBook(JSON.parse(JSON.stringify(book)));
  assert.ok(round);
  assert.equal(bookBalance(round), bookBalance(book));
  assert.equal(round.entries.find((entry) => entry.kind === "miscUse")?.memo, "coffee beans");
  assert.equal(parseBook(null), null);
  assert.equal(parseBook({ ...book, version: 2 }), null);
  assert.equal(parseBook({ ...book, entries: [{ id: "x", date: "2026-13-01", kind: "income", amount: 1, memo: "" }] }), null);
  assert.equal(parseBook({ ...book, entries: [{ id: "x", date: "2026-12-01", kind: "gift", amount: 1, memo: "" }] }), null);
  assert.equal(parseBook({ ...book, entries: [{ id: "x", date: "2026-12-01", kind: "expense", amount: -1, memo: "" }] }), null);
  assert.ok(parseBook({ ...book, entries: [{ id: "x", date: "2026-12-01", kind: "adjust", amount: -1, memo: "" }] }), "adjust is signed");
});

test("every language has every Account Book text", () => {
  const keys = Object.keys(ACCOUNT_BOOK_COPY.en).sort();
  for (const [locale, copy] of Object.entries(ACCOUNT_BOOK_COPY)) {
    assert.deepEqual(Object.keys(copy).sort(), keys, locale);
    for (const [key, value] of Object.entries(copy)) if (key !== "unit") assert.ok(value.trim(), `${locale}.${key}`);
    for (const key of ["stateOver", "leftMsg", "shortMsg"] as const) assert.ok(copy[key].includes("{n}"), `${locale}.${key}`);
    assert.ok(copy.envelopeTitle.includes("{month}") && copy.lastCheck.includes("{date}"), locale);
  }
});

test("Account Book stays in its own folder: no file outside it imports it", () => {
  const root = join(__dirname, "..");
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (["node_modules", ".next", "accountbook", "tests"].includes(entry.name)) return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
  const importers = walk(root).filter((file) => /from ["'][^"']*accountbook\//.test(readFileSync(file, "utf8")));
  assert.deepEqual(importers, []);
});
