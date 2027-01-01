// Finds subscriptions in pasted card or bank statement text. It runs in the browser;
// the text is never stored or sent anywhere. Two signs count:
//   1. a known service's name in the line (one charge is enough), or
//   2. the same merchant charging about the same amount at a regular interval.

import { findService } from "./services";
import { daysBetween, isDate, parseAmount, type Category, type Currency, type Cycle, type Store } from "./subscriptions";

export interface Charge { merchant: string; amount: number; currency: Currency | null; date: string | null }

export interface Found {
  name: string;
  category: Category;
  url: string;
  amount: number;
  currency: Currency | null;
  cycle: Cycle;
  /** The latest charge seen, if the lines had dates. */
  date: string | null;
  count: number;
  /** Already in the list under the same name. */
  listed: boolean;
}

const MAX_LINES = 5000;
const MARKS: [RegExp, Currency][] = [
  [/KRW|₩|원/i, "KRW"], [/USD|US\$/i, "USD"], [/EUR|€/i, "EUR"], [/GBP|£/i, "GBP"], [/JPY|円/i, "JPY"], [/CNY|RMB|元/i, "CNY"],
  [/MYR|\bRM/i, "MYR"], [/SGD|S\$/i, "SGD"], [/HKD|HK\$/i, "HKD"], [/TWD|NT\$/i, "TWD"], [/\$/, "USD"],
];
const MARK = "KRW|₩|원|USD|US\\$|EUR|€|GBP|£|JPY|円|CNY|RMB|元|MYR|RM|SGD|S\\$|HKD|HK\\$|TWD|NT\\$|\\$";
// 12,900 · 1.234,56 · 9.99 · 12900
const NUMBER = "(?:\\d{1,3}(?:[,.]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?![\\d])";
const AMOUNT = new RegExp(`(?<![\\d.,A-Za-z])-?\\s*(${MARK})?\\s*-?(?<!\\d)(${NUMBER})\\s*(${MARK})?`, "gi");
const REFUND = /취소|환불|refund|reversal|cancel+ed|返金|退款|erstattung|reembolso/i;

function readDate(line: string, today: string): { date: string | null; rest: string } {
  const pad = (value: string) => value.padStart(2, "0");
  const full = /(?<!\d)(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})일?(?!\d)/.exec(line) ?? /(?<!\d)(20\d{2})(0[1-9]|1[0-2])([0-3]\d)(?!\d)/.exec(line);
  if (full) {
    const date = `${full[1]}-${pad(full[2])}-${pad(full[3])}`;
    return { date: isDate(date) ? date : null, rest: line.replace(full[0], " ") };
  }
  // No year: the latest such day that is not in the future. MM/DD, as Korean and US statements print it.
  const short = /(?<![\d.,])(\d{1,2})(?:\/|월\s*)(\d{1,2})일?(?![\d/])/.exec(line);
  if (short) {
    const year = Number(today.slice(0, 4));
    for (const candidate of [year, year - 1]) {
      const date = `${candidate}-${pad(short[1])}-${pad(short[2])}`;
      if (isDate(date) && date <= today) return { date, rest: line.replace(short[0], " ") };
    }
  }
  return { date: null, rest: line };
}

export function parseLine(raw: string, today: string): Charge | null {
  if (!raw.trim() || REFUND.test(raw)) return null;
  const { date, rest: dated } = readDate(raw.replace(/["']/g, " "), today);
  const line = dated.replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, " ").replace(/[\d*]{4}-[\d*]{4}-[\d*]{4}-[\d*]{2,4}/g, " ")
    // CSV commas become spaces; commas inside a number (12,900 or 9,99) stay.
    .replace(/(?<!\d),|,(?!\d{1,3}(?!\d))/g, " ");
  let best: { rank: number; amount: number; currency: Currency | null } | null = null;
  for (const match of line.matchAll(AMOUNT)) {
    const [, before, digits, after] = match;
    const amount = parseAmount(digits);
    if (amount === null || amount <= 0) continue;
    const mark = before || after;
    // A bare long run of digits is an approval or phone number; a bare short one a count.
    const shaped = /[.,]/.test(digits);
    if (!mark && !shaped && (digits.length < 3 || digits.length > 7)) continue;
    const rank = mark ? 2 : shaped ? 1 : 0;
    if (!best || rank > best.rank || (rank === best.rank && rank < 2)) {
      best = { rank, amount, currency: mark ? MARKS.find(([pattern]) => pattern.test(mark))?.[1] ?? null : null };
    }
  }
  if (!best) return null;
  const merchant = line.replace(AMOUNT, " ").replace(/[,;|\t]+/g, " ").replace(/\s+/g, " ").trim();
  return /\p{L}{2,}/u.test(merchant) ? { merchant, amount: best.amount, currency: best.currency, date } : null;
}

/** The same shop under slightly different lines: digits, marks and order numbers dropped. */
function merchantKey(merchant: string): string {
  return merchant.toLowerCase().replace(/[\d#*]+\S*/g, " ").replace(/[^\p{L}]+/gu, " ").trim();
}

function cycleOf(dates: string[]): Cycle | null {
  const gaps = dates.slice(1).map((date, index) => daysBetween(dates[index], date)).sort((a, b) => a - b);
  if (!gaps.length) return null;
  const within = (low: number, high: number) => gaps.every((gap) => gap >= low && gap <= high);
  if (within(6, 8)) return gaps.length >= 2 ? "week" : null;
  if (within(26, 35)) return "month";
  if (within(85, 97)) return "quarter";
  if (within(355, 375)) return "year";
  return null;
}

export function findSubscriptions(text: string, store: Store, today: string): Found[] {
  const groups = new Map<string, Charge[]>();
  for (const line of text.split(/\r?\n/).slice(0, MAX_LINES)) {
    const charge = parseLine(line, today);
    if (!charge) continue;
    const key = findService(charge.merchant)?.name ?? merchantKey(charge.merchant);
    if (key) groups.set(key, [...(groups.get(key) ?? []), charge]);
  }
  const names = new Set(store.subs.filter((sub) => !sub.cancelledOn).flatMap((sub) => [sub.name.toLowerCase(), findService(sub.name)?.name.toLowerCase() ?? ""]));
  const found: Found[] = [];
  for (const [key, charges] of groups) {
    const service = findService(charges[0].merchant);
    const sorted = [...charges].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
    const latest = sorted[sorted.length - 1];
    const dates = [...new Set(sorted.map((charge) => charge.date).filter((date) => date !== null))];
    const cycle = cycleOf(dates);
    if (!service) {
      const steady = charges.every((charge) => Math.abs(charge.amount - latest.amount) <= latest.amount * 0.1);
      if (!cycle || !steady || dates.length !== charges.length) continue;
    }
    const name = service?.name ?? latest.merchant.slice(0, 60);
    found.push({
      name, category: service?.category ?? "other", url: service?.url ?? "", amount: latest.amount, currency: latest.currency,
      cycle: cycle ?? "month", date: latest.date, count: charges.length, listed: names.has(name.toLowerCase()) || names.has(key.toLowerCase()),
    });
  }
  return found.sort((a, b) => Number(a.listed) - Number(b.listed) || b.count - a.count || a.name.localeCompare(b.name));
}
