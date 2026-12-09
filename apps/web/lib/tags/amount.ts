// Amount tags: "12,000원", "4만 5천원", "₩45,000", "$12.50", "10달러", "EUR 9".
//
// Stored key: "<ISO currency> <amount with the currency's fixed decimals>",
// e.g. "KRW 45000", "USD 12.50". Upper-case codes never collide with plain
// tags, which are stored lower-case.

export const CURRENCIES = {
  KRW: 0, USD: 2, EUR: 2, JPY: 0, GBP: 2, CNY: 2,
} as const;

export type Currency = keyof typeof CURRENCIES;

export interface Amount {
  currency: Currency;
  /** In the currency's smallest unit (won, cents, …). */
  minor: number;
}

const MAX_MINOR = 1e14;
const KEY_RE = /^(KRW|USD|EUR|JPY|GBP|CNY) (\d+)(?:\.(\d+))?$/;

const SYMBOLS: Record<string, Currency> = { "₩": "KRW", "￦": "KRW", "$": "USD", "us$": "USD", "€": "EUR", "¥": "JPY", "￥": "JPY", "£": "GBP" };
const WORDS: Record<string, Currency> = {
  원: "KRW", krw: "KRW", 달러: "USD", 불: "USD", usd: "USD", dollar: "USD", dollars: "USD",
  유로: "EUR", eur: "EUR", euro: "EUR", euros: "EUR", 엔: "JPY", jpy: "JPY", yen: "JPY",
  파운드: "GBP", gbp: "GBP", 위안: "CNY", cny: "CNY", rmb: "CNY",
};
const KOREAN_UNITS: Record<string, number> = { 억: 1e8, 천만: 1e7, 백만: 1e6, 만: 1e4, 천: 1e3, 백: 1e2 };

/** "12,000" or "12.5" → number, rejecting badly placed commas. */
function plainNumber(text: string): number | null {
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(text)) return null;
  return Number(text.replace(/,/g, ""));
}

/** "4만 5천", "1억 2천만", "12,000", "4.5만" → number. */
function koreanNumber(text: string): number | null {
  const compact = text.replace(/\s+/g, "");
  if (!compact) return null;
  let total = 0;
  let rest = compact;
  const part = /^(\d[\d,]*(?:\.\d+)?)(억|천만|백만|만|천|백)?/;
  while (rest) {
    const match = part.exec(rest);
    if (!match) return null;
    const value = plainNumber(match[1]);
    if (value === null) return null;
    total += value * (match[2] ? KOREAN_UNITS[match[2]] : 1);
    rest = rest.slice(match[0].length);
    if (!match[2] && rest) return null; // a bare number must come last
  }
  return total;
}

function toMinor(value: number, currency: Currency): Amount | null {
  const digits = CURRENCIES[currency];
  const minor = Math.round(value * 10 ** digits);
  // More decimals than the currency has (12.345 USD, 12.5원) is not an amount.
  if (Math.abs(minor / 10 ** digits - value) > 1e-9 || minor <= 0 || minor > MAX_MINOR) return null;
  return { currency, minor };
}

/** Reads a typed amount, or null when the text is not exactly an amount. */
export function parseAmount(input: string): Amount | null {
  const text = input.normalize("NFKC").trim().toLowerCase();
  if (!text || text.length > 40) return null;

  // ₩45,000 · $12.50 · us$ 5
  const prefixed = /^(us\$|[₩$€¥£])\s*(\d[\d,]*(?:\.\d+)?)$/.exec(text);
  if (prefixed) {
    const value = plainNumber(prefixed[2]);
    return value === null ? null : toMinor(value, SYMBOLS[prefixed[1]]);
  }
  // USD 12 · eur 9.90
  const coded = /^(krw|usd|eur|jpy|gbp|cny|rmb)\s*(\d[\d,]*(?:\.\d+)?)$/.exec(text);
  if (coded) {
    const value = plainNumber(coded[2]);
    return value === null ? null : toMinor(value, WORDS[coded[1]]);
  }
  // 12,000원 · 4만 5천원 · 10달러 · 12.5 usd · 9 euros
  const suffixed = /^(.+?)\s*(원|달러|불|유로|엔|파운드|위안|krw|usd|dollars?|eur|euros?|jpy|yen|gbp|cny|rmb)$/.exec(text);
  if (suffixed) {
    const currency = WORDS[suffixed[2]];
    const value = currency === "KRW" ? koreanNumber(suffixed[1]) : plainNumber(suffixed[1].trim());
    return value === null ? null : toMinor(value, currency);
  }
  return null;
}

export function amountKey(amount: Amount): string {
  const digits = CURRENCIES[amount.currency];
  const whole = Math.floor(amount.minor / 10 ** digits);
  const fraction = digits ? `.${String(amount.minor % 10 ** digits).padStart(digits, "0")}` : "";
  return `${amount.currency} ${whole}${fraction}`;
}

export function readAmountKey(key: string): Amount | null {
  const match = KEY_RE.exec(key);
  if (!match) return null;
  const currency = match[1] as Currency;
  const digits = CURRENCIES[currency];
  if ((match[3]?.length ?? 0) !== digits) return null;
  const minor = Number(match[2]) * 10 ** digits + (digits ? Number(match[3]) : 0);
  return minor > 0 && minor <= MAX_MINOR ? { currency, minor } : null;
}

/** "₩45,000", "$12.50", "12,50 €" — in the reader's locale. */
export function formatAmount(amount: Amount, localeTag: string): string {
  const digits = CURRENCIES[amount.currency];
  return new Intl.NumberFormat(localeTag, {
    style: "currency", currency: amount.currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(amount.minor / 10 ** digits);
}

/** Totals per currency over every amount tag of every note (largest first). */
export function sumAmounts(notes: readonly { tags: readonly string[] }[]): { totals: Amount[]; notes: number } {
  const totals = new Map<Currency, number>();
  let counted = 0;
  for (const note of notes) {
    let has = false;
    for (const key of note.tags) {
      const amount = readAmountKey(key);
      if (!amount) continue;
      totals.set(amount.currency, (totals.get(amount.currency) ?? 0) + amount.minor);
      has = true;
    }
    if (has) counted += 1;
  }
  return {
    totals: [...totals.entries()].map(([currency, minor]) => ({ currency, minor })).sort((a, b) => b.minor - a.minor),
    notes: counted,
  };
}
