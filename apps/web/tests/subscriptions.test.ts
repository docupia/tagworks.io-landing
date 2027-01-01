import assert from "node:assert/strict";
import test from "node:test";
import { EVERYDAY_COPY } from "../components/app/everyday-copy";
import { SUBSCRIPTIONS_COPY } from "../app/subscriptions/copy";
import { recordsToStore, storeToRecords, validateRecord } from "../app/subscriptions/records";
import { findService, HIDING_PLACES, SERVICES } from "../app/subscriptions/services";
import { findSubscriptions, parseLine } from "../app/subscriptions/statement";
import {
  addSubscription, candidates, cleanText, cleanUrl, emptyStore, formatMoney, isDate, keep, markCancelled, markToCancel, nextBilling, parseAmount, parseRate, parseStore,
  rebase, restore, setUsage, totals, upcoming, updateSubscription, type Store, type SubscriptionInput,
} from "../app/subscriptions/subscriptions";
import { applyPlan, MAX_RECORD_BYTES } from "../lib/app-sync/records";

const TODAY = "2027-01-01";
const input = (extra: Partial<SubscriptionInput> = {}): SubscriptionInput => ({
  name: "Netflix", category: "video", amount: 17000, currency: "KRW", cycle: "month", billing: "2026-12-10", payment: "", account: "", url: "", memo: "", ...extra,
});
const storeOf = (...items: Partial<SubscriptionInput>[]): Store => items.reduce<Store>((store, item) => addSubscription(store, input(item)), emptyStore("KRW"));
const names = (store: Store, today = TODAY) => candidates(store, today).map((item) => `${item.sub.name}:${item.reasons.join("+")}`);

test("amounts are read with either decimal mark", () => {
  for (const [text, value] of [["12,900", 12900], ["17,000원", 17000], ["$9.99", 9.99], ["9,99 €", 9.99], ["1.234,56", 1234.56], ["1,234.5", 1234.5], ["20", 20], ["0", 0]] as const) assert.equal(parseAmount(text), value, text);
  for (const text of ["", "abc", "-5", ".5"]) assert.equal(parseAmount(text), null, text);
  for (const [text, value] of [["1,400", 1400], ["1400.5", 1400.5], ["0.0072", 0.0072], ["0,0072", 0.0072], ["9,35", 9.35]] as const) assert.equal(parseRate(text), value, text);
  for (const text of ["0", "x", "-1"]) assert.equal(parseRate(text), null, text);
  assert.equal(formatMoney(17000, "KRW", "ko-KR"), "₩17,000");
  assert.equal(formatMoney(9.9, "USD", "en-US"), "$9.90");
  assert.equal(formatMoney(20, "USD", "en-US"), "$20");
});

test("the next charge follows the anchor, and the 31st comes back after a short month", () => {
  const next = (billing: string, cycle: "week" | "month" | "quarter" | "year", today: string) => nextBilling({ billing, cycle }, today);
  assert.equal(next("2026-12-10", "month", TODAY), "2027-01-10");
  assert.equal(next("2027-01-01", "month", TODAY), TODAY, "a charge today is still due today");
  assert.equal(next("2026-01-31", "month", "2027-02-01"), "2027-02-28");
  assert.equal(next("2026-01-31", "month", "2027-03-01"), "2027-03-31");
  assert.equal(next("2024-02-29", "year", "2027-01-01"), "2027-02-28");
  assert.equal(next("2026-11-30", "quarter", TODAY), "2027-02-28");
  assert.equal(next("2026-12-28", "week", TODAY), "2027-01-04");
  assert.equal(next("2027-05-01", "year", TODAY), "2027-05-01");
  assert.ok(isDate("2024-02-29") && !isDate("2026-02-29") && !isDate("2026-2-1"));
});

test("totals: everything in one currency with the person's rates, the rest apart", () => {
  const store = storeOf({}, { name: "Claude", category: "ai", amount: 20, currency: "USD" }, { name: "Prime", amount: 120000, cycle: "year" });
  assert.deepEqual(totals(store.subs, store.settings), { yearly: 17000 * 12 + 120000, apart: [{ currency: "USD", yearly: 240 }] });
  const rated = { base: "KRW" as const, rates: { USD: 1400 } };
  assert.deepEqual(totals(store.subs, rated), { yearly: 17000 * 12 + 120000 + 240 * 1400, apart: [] });
  const usd = rebase({ base: "KRW", rates: { USD: 1400, EUR: 1540 } }, "USD");
  assert.equal(usd.base, "USD");
  assert.ok(Math.abs(usd.rates.EUR! - 1.1) < 1e-6 && Math.abs(usd.rates.KRW! - 1 / 1400) < 1e-9 && usd.rates.USD === undefined);
  assert.deepEqual(rebase({ base: "KRW", rates: {} }, "USD"), { base: "USD", rates: {} });
});

test("cancel candidates carry their reasons; one weak sign alone is not enough", () => {
  assert.deepEqual(names(storeOf({}, { name: "Disney+" })), [], "an overlap alone is not enough");
  let store = storeOf({ usage: "often" }, { name: "Disney+", usage: "rarely" }, { name: "Gym app", category: "other", usage: "never", amount: 1000 });
  assert.deepEqual(names(store), ["Disney+:rarely+overlap", "Gym app:never"].sort((a) => (a.startsWith("Gym") ? 1 : -1)));
  const disney = store.subs[1].id;
  // "Keep it" hides it for 90 days; a new answer about use, or planning to cancel, brings it back.
  store = keep(store, disney, TODAY);
  assert.deepEqual(names(store), ["Gym app:never"]);
  assert.equal(names(store, "2027-04-01").length, 2);
  assert.equal(names(setUsage(store, disney, "never")).length, 2);
  assert.deepEqual(names(markToCancel(store, disney))[0], "Disney+:marked+rarely+overlap");
  // Cancelled ones leave the list, the totals and the suggestions, and can come back.
  const gone = markCancelled(store, disney, TODAY);
  assert.deepEqual(names(gone), ["Gym app:never"]);
  assert.ok(!upcoming(gone, TODAY).some((item) => item.sub.id === disney));
  assert.equal(restore(gone, disney).subs[1].cancelledOn, undefined);
});

test("a free trial about to turn paid is suggested even when used; a yearly renewal needs another sign", () => {
  assert.deepEqual(names(storeOf({ trial: true, usage: "often", billing: "2027-01-05" })), ["Netflix:trialEnding"]);
  assert.deepEqual(names(storeOf({ trial: true, billing: "2027-01-20" })), []);
  assert.deepEqual(names(storeOf({ trial: true, billing: "2026-12-20" })), [], "a trial whose first charge has passed is an ordinary subscription");
  assert.deepEqual(names(storeOf({ cycle: "year", billing: "2026-01-15" })), []);
  assert.deepEqual(names(storeOf({ cycle: "year", billing: "2026-01-15" }, { name: "TVING", usage: "often" })), ["Netflix:overlap+yearlySoon"]);
});

test("upcoming charges, soonest first, within 30 days", () => {
  const store = storeOf({}, { name: "Suno", billing: "2026-12-03" }, { name: "Later", cycle: "year", billing: "2026-12-30" });
  assert.deepEqual(upcoming(store, TODAY).map((item) => [item.sub.name, item.date, item.inDays]), [["Suno", "2027-01-03", 2], ["Netflix", "2027-01-10", 9]]);
});

test("card numbers are masked and only https pages are kept", () => {
  assert.equal(cleanText("My card 1234-5678-9012-3456"), "My card ••••3456");
  assert.equal(cleanText("Card 3456"), "Card 3456");
  assert.equal(cleanUrl("netflix.com/account"), "https://netflix.com/account");
  for (const bad of ["javascript:alert(1)", "http://example.com", "data:text/html,x", "https://user:pw@example.com", "nonsense"]) assert.equal(cleanUrl(bad), "", bad);
});

test("sync records round-trip, stay small, and refuse wrong shapes", () => {
  let store = storeOf({ usage: "rarely", url: "https://www.netflix.com/account" }, { name: "Claude", trial: true });
  store = { ...markCancelled(markToCancel(store, store.subs[0].id), store.subs[1].id, TODAY), settings: { base: "KRW", rates: { USD: 1400 } } };
  const records = storeToRecords(store);
  for (const [id, data] of records) assert.deepEqual(validateRecord(id, data), data, id);
  assert.deepEqual(recordsToStore(records, store), store);
  assert.deepEqual(parseStore(JSON.parse(JSON.stringify(store))), store);
  const sub = { ...store.subs[0] };
  assert.equal(validateRecord("sub:other", sub), null, "id must match the key");
  assert.equal(validateRecord(`sub:${sub.id}`, { ...sub, amount: -1 }), null);
  assert.equal(validateRecord(`sub:${sub.id}`, { ...sub, billing: "2026-02-30" }), null);
  assert.equal((validateRecord(`sub:${sub.id}`, { ...sub, url: "javascript:alert(1)" }) as { url: string }).url, "");
  assert.equal(validateRecord("settings", { base: "XXX", rates: {} }), null);
  assert.equal(validateRecord("weight:2026-12-01", { kg: 70 }), null);
  const big = addSubscription(emptyStore(), input({ name: "가".repeat(99), payment: "가".repeat(200), account: "가".repeat(200), memo: "가".repeat(999), url: `https://a.co/${"x".repeat(280)}` }));
  assert.ok(new TextEncoder().encode(JSON.stringify(big.subs[0])).byteLength <= MAX_RECORD_BYTES);
  assert.equal(applyPlan(records, { save: new Map(), remove: [`sub:${sub.id}`], settle: [] }).size, records.size - 1);
  assert.equal(parseStore({ version: 1, subs: [sub, sub], settings: store.settings }), null, "duplicate ids");
});

test("editing keeps the decision made about a subscription", () => {
  const store = markToCancel(storeOf({ usage: "never" }), "x");
  const marked = markToCancel(store, store.subs[0].id);
  const edited = updateSubscription(marked, marked.subs[0].id, input({ amount: 5 }));
  assert.equal(edited.subs[0].toCancel, true);
  assert.equal(edited.subs[0].usage, undefined);
  assert.equal(updateSubscription(marked, marked.subs[0].id, input({ name: " " })), marked);
});

test("services: https pages, unique names, and the ones asked for are known by their statement names", () => {
  assert.equal(new Set(SERVICES.map((service) => service.name)).size, SERVICES.length);
  for (const service of [...SERVICES, ...HIDING_PLACES]) assert.equal(cleanUrl(service.url), service.url, service.name);
  for (const [line, name] of [
    ["GOOGLE *YouTubePremium", "YouTube Premium"], ["NETFLIX.COM", "Netflix"], ["ANTHROPIC* CLAUDE SUB", "Claude (Anthropic)"], ["OPENAI *CHATGPT SUBSCR", "ChatGPT (OpenAI)"],
    ["SUNO INC.", "Suno"], ["VERCEL INC.", "Vercel"], ["SUPABASE", "Supabase"], ["GOOGLE *Google One", "Google AI / One"], ["APPLE.COM/BILL", "Apple (App Store · iCloud)"],
    ["CURSOR, AI POWERED IDE", "Cursor"], ["넷플릭스서비시스코리아", "Netflix"],
  ] as const) assert.equal(findService(line.replace(/,/g, " "))?.name, name, line);
  assert.equal(findService("스타벅스 강남점"), undefined);
});

test("statement lines: date, merchant and the charged amount", () => {
  const read = (line: string) => { const charge = parseLine(line, TODAY); return charge && [charge.date, charge.amount, charge.currency]; };
  assert.deepEqual(read("2026-12-03 NETFLIX.COM 17,000원 일시불"), ["2026-12-03", 17000, "KRW"]);
  assert.deepEqual(read("2026.12.08\tANTHROPIC\tUSD 20.00\t29,120"), ["2026-12-08", 20, "USD"]);
  assert.deepEqual(read("12/08 14:22 SUNO INC $10.00 승인 12345678"), ["2026-12-08", 10, "USD"]);
  assert.deepEqual(read("12월 5일 티빙 9500"), ["2026-12-05", 9500, null]);
  assert.deepEqual(read('"2026-12-09","VERCEL INC","20.00"'), ["2026-12-09", 20, null]);
  assert.deepEqual(read("20261209,SUPABASE,35000"), ["2026-12-09", 35000, null]);
  assert.deepEqual(read("15 Dec SPOTIFY 9,99 €"), [null, 9.99, "EUR"]);
  assert.deepEqual(read("2026-12-09 GRAB RM 12.50"), ["2026-12-09", 12.5, "MYR"]);
  assert.equal(read("2026-12-03 NETFLIX.COM 17,000원 승인취소"), null);
  assert.equal(read("합계"), null);
  assert.equal(read(""), null);
});

test("finds known services from one charge and unknown ones only from a steady rhythm", () => {
  const text = [
    "2026-10-03 NETFLIX.COM 17,000원", "2026-11-03 NETFLIX.COM 17,000원", "2026-12-03 NETFLIX.COM 17,000원",
    "2026-12-08 ANTHROPIC USD 20.00",
    "2026-10-15 동네헬스장 33,000원", "2026-11-15 동네헬스장 33,000원", "2026-12-15 동네헬스장 33,000원",
    "2026-10-02 스타벅스 강남점 5,500원", "2026-10-09 스타벅스 강남점 4,500원", "2026-11-20 스타벅스 강남점 12,500원",
    "2026-12-20 이마트 88,000원",
  ].join("\n");
  const found = findSubscriptions(text, storeOf({}), TODAY);
  assert.deepEqual(found.map((item) => [item.name, item.amount, item.currency, item.cycle, item.date, item.count, item.listed]), [
    ["동네헬스장", 33000, "KRW", "month", "2026-12-15", 3, false],
    ["Claude (Anthropic)", 20, "USD", "month", "2026-12-08", 1, false],
    ["Netflix", 17000, "KRW", "month", "2026-12-03", 3, true],
  ]);
  assert.deepEqual(findSubscriptions("아무 내용 없음", emptyStore(), TODAY), []);
});

test("screen text exists in every language with the same placeholders", () => {
  const flat = (value: object, prefix = ""): [string, string][] => Object.entries(value).flatMap(([key, item]) =>
    (typeof item === "string" ? [[prefix + key, item] as [string, string]] : flat(item as object, `${prefix}${key}.`)));
  const marks = (value: string) => [...value.matchAll(/\{\w+\}/g)].map(([mark]) => mark).sort().join();
  for (const table of [SUBSCRIPTIONS_COPY, EVERYDAY_COPY]) {
    const english = new Map(flat(table.en));
    for (const [locale, copy] of Object.entries(table)) {
      for (const [key, value] of flat(copy)) {
        assert.ok(value.trim(), `${locale}.${key}`);
        assert.equal(marks(value), marks(english.get(key)!), `${locale}.${key}`);
      }
    }
  }
});
