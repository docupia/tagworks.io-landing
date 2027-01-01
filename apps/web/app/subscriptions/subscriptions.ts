// Subscriptions: the rules, kept free of React so tests can check them.
//
// The goal is to find money that leaves without anyone noticing: what every
// subscription costs a month and a year, what is charged next, and which ones are
// worth cancelling. A candidate always comes with its reasons (rarely used, overlaps
// with another one, a trial about to turn paid…); the person decides.
//
// Amounts stay in the currency they are charged in. They are added up in one base
// currency with rates the person types in; without a rate they are totalled apart.

export const CATEGORIES = ["video", "music", "ai", "dev", "storage", "work", "shopping", "game", "news", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CYCLES = ["week", "month", "quarter", "year"] as const;
export type Cycle = (typeof CYCLES)[number];
export const USAGES = ["often", "sometimes", "rarely", "never"] as const;
export type Usage = (typeof USAGES)[number];

export const CURRENCIES = [
  "KRW", "USD", "EUR", "JPY", "GBP", "CNY", "MYR", "SGD", "HKD", "TWD", "THB", "VND", "IDR", "PHP", "INR", "AUD", "CAD", "CHF", "MXN", "BRL",
] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface Subscription {
  id: string;
  name: string;
  category: Category;
  /** Charged each cycle, in `currency`, at most two decimals. */
  amount: number;
  currency: Currency;
  cycle: Cycle;
  /** YYYY-MM-DD: any one charge date; the next ones follow from it. For a trial, the first charge. */
  billing: string;
  /** A free trial until `billing`. Past that day it counts as a paid one. */
  trial?: true;
  usage?: Usage;
  /** The person decided to cancel it but has not done so yet. */
  toCancel?: true;
  /** YYYY-MM-DD: "keep it" was chosen; not suggested again for a while. */
  keptOn?: string;
  /** What it is paid with ("Hyundai Card", "PayPal"). Long digit runs are masked. */
  payment: string;
  /** The account or e-mail it is under. */
  account: string;
  /** Page where it is managed or cancelled (https only). */
  url: string;
  memo: string;
  cancelledOn?: string;
}

export type SubscriptionInput = Omit<Subscription, "id" | "toCancel" | "keptOn" | "cancelledOn">;

export interface Store {
  version: 1;
  subs: Subscription[];
  settings: { base: Currency; rates: Partial<Record<Currency, number>> };
}

export const MAX_NAME = 60;
export const MAX_TEXT = 80;
export const MAX_MEMO = 300;
export const MAX_URL = 300;
export const MAX_AMOUNT = 1_000_000_000;
export const MAX_RATE = 1_000_000;
/** "Keep it" holds this many days before the same subscription may be suggested again. */
export const KEEP_DAYS = 90;
export const TRIAL_DAYS = 7;
export const YEARLY_DAYS = 30;

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === "string" && (list as readonly string[]).includes(value);

export const isCurrency = (value: unknown): value is Currency => oneOf(CURRENCIES, value);

/** A real calendar day, not just the right shape (2026-02-30 is refused). */
export function isDate(value: unknown): value is string {
  return typeof value === "string" && DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function emptyStore(base: Currency = "USD"): Store {
  return { version: 1, subs: [], settings: { base, rates: {} } };
}

// ---- Text and amounts ----

/** One line, trimmed. Anything that looks like a card or account number keeps only its last four digits. */
export function cleanText(input: unknown, max = MAX_TEXT): string {
  return String(input ?? "").replace(/\s+/g, " ").trim()
    .replace(/\d(?:[ -]?\d){11,}/g, (run) => `••••${run.replace(/\D/g, "").slice(-4)}`)
    .slice(0, max);
}

/** An https address, or "" (never javascript: or anything else a synced record could smuggle in). */
export function cleanUrl(input: unknown): string {
  const text = String(input ?? "").trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && url.href.length <= MAX_URL ? url.href : "";
  } catch {
    return "";
  }
}

const cents = (value: number) => Math.round(value * 100) / 100;

/** "12,900", "$9.99", "9,99 €", "1.234,56" → a number. One or two digits after the last mark are decimals. */
export function parseAmount(input: string): number | null {
  const text = String(input).replace(/[^\d.,-]/g, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;
  const decimal = /[.,](\d{1,2})$/.exec(text);
  const whole = (decimal ? text.slice(0, decimal.index) : text).replace(/[.,]/g, "");
  const value = Number(decimal ? `${whole}.${decimal[1]}` : whole);
  return Number.isFinite(value) && value <= MAX_AMOUNT ? cents(value) : null;
}

/** An exchange rate: "1,400", "1400.5", "0.0072", "0,0072". */
export function parseRate(input: string): number | null {
  const text = String(input).replace(/\s/g, "");
  const plain = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text) && !text.startsWith("0") ? text.replace(/,/g, "") : text.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(plain)) return null;
  const value = Number(plain);
  return value > 0 && value <= MAX_RATE ? value : null;
}

export function formatMoney(value: number, currency: Currency, localeTag: string): string {
  const whole = Number.isInteger(cents(value));
  return new Intl.NumberFormat(localeTag, {
    style: "currency", currency, currencyDisplay: "narrowSymbol", ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).format(cents(value));
}

// ---- Dates ----

export function addDays(date: string, delta: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** The same day `count` months on; the 31st becomes the month's last day. */
export function addMonths(date: string, count: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + count, Math.min(day, last))).toISOString().slice(0, 10);
}

const CYCLE_MONTHS: Record<Exclude<Cycle, "week">, number> = { month: 1, quarter: 3, year: 12 };

/** The first charge on or after `today`, counted from the anchor so the 31st stays the 31st. */
export function nextBilling(sub: Pick<Subscription, "billing" | "cycle">, today: string): string {
  if (sub.billing >= today) return sub.billing;
  if (sub.cycle === "week") return addDays(sub.billing, Math.ceil(daysBetween(sub.billing, today) / 7) * 7);
  const step = CYCLE_MONTHS[sub.cycle];
  const months = (Number(today.slice(0, 4)) - Number(sub.billing.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(sub.billing.slice(5, 7));
  let count = Math.max(0, Math.floor(months / step)) * step;
  while (addMonths(sub.billing, count) < today) count += step;
  return addMonths(sub.billing, count);
}

// ---- Totals ----

const PER_YEAR: Record<Cycle, number> = { week: 52, month: 12, quarter: 4, year: 1 };

export const yearlyCost = (sub: Pick<Subscription, "amount" | "cycle">) => sub.amount * PER_YEAR[sub.cycle];

export function toBase(value: number, currency: Currency, settings: Store["settings"]): number | null {
  if (currency === settings.base) return value;
  const rate = settings.rates[currency];
  return rate ? value * rate : null;
}

export interface Totals {
  /** A year's cost in the base currency, of everything that could be converted. */
  yearly: number;
  /** Currencies with no rate yet, each with its own year's cost. */
  apart: { currency: Currency; yearly: number }[];
}

export function totals(subs: readonly Subscription[], settings: Store["settings"]): Totals {
  let yearly = 0;
  const apart = new Map<Currency, number>();
  for (const sub of subs) {
    const cost = yearlyCost(sub);
    const converted = toBase(cost, sub.currency, settings);
    if (converted === null) apart.set(sub.currency, (apart.get(sub.currency) ?? 0) + cost);
    else yearly += converted;
  }
  return { yearly, apart: [...apart].map(([currency, value]) => ({ currency, yearly: value })) };
}

/** Rates after the base currency changes: kept where they can be worked out, dropped otherwise. */
export function rebase(settings: Store["settings"], base: Currency): Store["settings"] {
  if (base === settings.base) return settings;
  const pivot = settings.rates[base];
  if (!pivot) return { base, rates: {} };
  const rates: Store["settings"]["rates"] = {};
  for (const [currency, rate] of Object.entries(settings.rates) as [Currency, number][]) {
    if (currency !== base) rates[currency] = Number((rate / pivot).toPrecision(8));
  }
  rates[settings.base] = Number((1 / pivot).toPrecision(8));
  return { base, rates };
}

// ---- Lists ----

export const active = (store: Store) => store.subs.filter((sub) => !sub.cancelledOn);
export const cancelled = (store: Store) => store.subs.filter((sub) => sub.cancelledOn).sort((a, b) => b.cancelledOn!.localeCompare(a.cancelledOn!));
export const onTrial = (sub: Subscription, today: string) => sub.trial === true && sub.billing >= today;

/** Charges due within `days`, soonest first. */
export function upcoming(store: Store, today: string, days = 30): { sub: Subscription; date: string; inDays: number }[] {
  return active(store)
    .map((sub) => { const date = nextBilling(sub, today); return { sub, date, inDays: daysBetween(today, date) }; })
    .filter((item) => item.inDays <= days)
    .sort((a, b) => a.date.localeCompare(b.date) || a.sub.name.localeCompare(b.sub.name));
}

/** Kinds where two at once often do the same job. */
const OVERLAPPING: ReadonlySet<Category> = new Set(["video", "music", "ai", "storage"]);

export type Reason = "marked" | "never" | "rarely" | "trialEnding" | "overlap" | "yearlySoon";
const WEIGHT: Record<Reason, number> = { marked: 6, never: 4, rarely: 3, trialEnding: 2, overlap: 1, yearlySoon: 1 };
/** One weak sign alone (an overlap, a yearly renewal) is not enough to suggest cancelling. */
const ENOUGH = 2;

export interface Candidate { sub: Subscription; reasons: Reason[]; score: number }

/** What to look at cancelling, strongest reasons first, then the most expensive. */
export function candidates(store: Store, today: string): Candidate[] {
  const live = active(store);
  const found: Candidate[] = [];
  for (const sub of live) {
    if (!sub.toCancel && sub.keptOn && daysBetween(sub.keptOn, today) < KEEP_DAYS) continue;
    const next = daysBetween(today, nextBilling(sub, today));
    const reasons: Reason[] = [];
    if (sub.toCancel) reasons.push("marked");
    if (sub.usage === "never" || sub.usage === "rarely") reasons.push(sub.usage);
    if (onTrial(sub, today) && next <= TRIAL_DAYS) reasons.push("trialEnding");
    if (sub.usage !== "often" && OVERLAPPING.has(sub.category) && live.some((other) => other.id !== sub.id && other.category === sub.category)) reasons.push("overlap");
    if (sub.usage !== "often" && sub.cycle === "year" && !onTrial(sub, today) && next <= YEARLY_DAYS) reasons.push("yearlySoon");
    const score = reasons.reduce((sum, reason) => sum + WEIGHT[reason], 0);
    if (score >= ENOUGH) found.push({ sub, reasons, score });
  }
  const cost = (sub: Subscription) => toBase(yearlyCost(sub), sub.currency, store.settings) ?? 0;
  return found.sort((a, b) => b.score - a.score || cost(b.sub) - cost(a.sub) || a.sub.name.localeCompare(b.sub.name));
}

// ---- Changes ----

export function validInput(input: SubscriptionInput): SubscriptionInput | null {
  const name = cleanText(input.name, MAX_NAME);
  if (!name || !oneOf(CATEGORIES, input.category) || !oneOf(CYCLES, input.cycle) || !isCurrency(input.currency) || !isDate(input.billing)) return null;
  if (typeof input.amount !== "number" || !(input.amount >= 0 && input.amount <= MAX_AMOUNT)) return null;
  return {
    name, category: input.category, amount: cents(input.amount), currency: input.currency, cycle: input.cycle, billing: input.billing,
    ...(input.trial === true ? { trial: true as const } : {}),
    ...(oneOf(USAGES, input.usage) ? { usage: input.usage } : {}),
    payment: cleanText(input.payment), account: cleanText(input.account), url: cleanUrl(input.url), memo: cleanText(input.memo, MAX_MEMO),
  };
}

/** A whole saved subscription (from a backup, storage or another device); null when it is not one. */
export function readSubscription(raw: unknown): Subscription | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  if (typeof data.id !== "string" || !/^[^\u0000-\u001f\u007f]{1,90}$/.test(data.id)) return null;
  const input = validInput(data as unknown as SubscriptionInput);
  if (!input) return null;
  if (data.keptOn !== undefined && !isDate(data.keptOn)) return null;
  if (data.cancelledOn !== undefined && !isDate(data.cancelledOn)) return null;
  return {
    id: data.id, ...input,
    ...(data.toCancel === true ? { toCancel: true as const } : {}),
    ...(isDate(data.keptOn) ? { keptOn: data.keptOn } : {}),
    ...(isDate(data.cancelledOn) ? { cancelledOn: data.cancelledOn } : {}),
  };
}

export function addSubscription(store: Store, input: SubscriptionInput): Store {
  const clean = validInput(input);
  return clean ? { ...store, subs: [...store.subs, { id: newId(), ...clean }] } : store;
}

function change(store: Store, id: string, edit: (sub: Subscription) => Subscription): Store {
  return { ...store, subs: store.subs.map((sub) => (sub.id === id ? edit(sub) : sub)) };
}

const without = <K extends keyof Subscription>(sub: Subscription, ...keys: K[]) =>
  Object.fromEntries(Object.entries(sub).filter(([key]) => !(keys as string[]).includes(key))) as unknown as Subscription;

export function updateSubscription(store: Store, id: string, input: SubscriptionInput): Store {
  const clean = validInput(input);
  return clean ? change(store, id, (sub) => ({
    id, ...clean,
    ...(sub.toCancel ? { toCancel: true as const } : {}),
    ...(sub.keptOn ? { keptOn: sub.keptOn } : {}),
    ...(sub.cancelledOn ? { cancelledOn: sub.cancelledOn } : {}),
  })) : store;
}

/** A new answer about use is a fresh look, so an earlier "keep it" no longer hides the subscription. */
export function setUsage(store: Store, id: string, usage: Usage | undefined): Store {
  return change(store, id, (sub) => ({ ...without(sub, "usage", "keptOn"), ...(usage ? { usage } : {}) }));
}

export const keep = (store: Store, id: string, today: string) => change(store, id, (sub) => ({ ...without(sub, "toCancel"), keptOn: today }));
export const markToCancel = (store: Store, id: string) => change(store, id, (sub) => ({ ...without(sub, "keptOn"), toCancel: true }));
export const markCancelled = (store: Store, id: string, today: string) => change(store, id, (sub) => ({ ...without(sub, "toCancel", "keptOn"), cancelledOn: today }));
export const restore = (store: Store, id: string) => change(store, id, (sub) => without(sub, "cancelledOn"));
export const removeSubscription = (store: Store, id: string): Store => ({ ...store, subs: store.subs.filter((sub) => sub.id !== id) });

// ---- Saved data ----

export function readSettings(raw: unknown): Store["settings"] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as { base?: unknown; rates?: unknown };
  if (!isCurrency(data.base)) return null;
  const rates: Store["settings"]["rates"] = {};
  if (data.rates && typeof data.rates === "object") {
    for (const [currency, rate] of Object.entries(data.rates)) {
      if (isCurrency(currency) && currency !== data.base && typeof rate === "number" && rate > 0 && rate <= MAX_RATE) rates[currency] = rate;
    }
  }
  return { base: data.base, rates };
}

/** Reads a saved or imported store; null when the shape is wrong (nothing is half-loaded). */
export function parseStore(raw: unknown): Store | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const settings = readSettings(data.settings);
  if (data.version !== 1 || !Array.isArray(data.subs) || !settings) return null;
  const subs = data.subs.map(readSubscription);
  if (subs.some((sub) => !sub) || new Set(subs.map((sub) => sub!.id)).size !== subs.length) return null;
  return { version: 1, subs: subs as Subscription[], settings };
}
