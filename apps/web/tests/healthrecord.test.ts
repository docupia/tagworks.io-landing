import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { HEALTH_RECORD_COPY } from "../app/healthrecord/copy";
import {
  addCondition, addEvent, comparePartial, emptyStore, eventsOf, filterConditions, isPartialDate, joinDate, nextVisits, parseStore, removeCondition, removeEvent,
  summaryText, updateCondition, validCondition, validEvent, type ConditionInput, type Store,
} from "../app/healthrecord/history";

const TODAY = "2027-01-01";
const input = (extra: Partial<ConditionInput> = {}): ConditionInput => ({
  kind: "injury", name: "발목 염좌", state: "active", start: "2026-12-20", part: "왼쪽 발목", place: "", medicines: "", memo: "", ...extra,
});
const all = { state: "all", kind: "all", query: "" } as const;

function sample(): Store {
  let store = addCondition(emptyStore(), input({ medicines: "소염제 1정", nextVisit: "2027-01-08" }), "ankle");
  store = addCondition(store, input({ kind: "allergy", name: "페니실린", state: "managing", start: "2010", part: "" }), "penicillin");
  store = addCondition(store, input({ kind: "surgery", name: "맹장 수술", state: "resolved", start: "2015-07", end: "2015-08", part: "", place: "시립병원" }), "appendix");
  store = addCondition(store, input({ kind: "illness", name: "폐렴", state: "resolved", start: "2019-02-03", part: "" }), "pneumonia");
  return addEvent(store, "ankle", { date: "2026-12-21", kind: "visit", text: "엑스레이 이상 없음" });
}

test("dates may be a year, a month or a day, and must be real", () => {
  for (const value of ["2015", "2015-07", "2024-02-29"]) assert.ok(isPartialDate(value), value);
  for (const value of ["", "15", "1850", "2015-13", "2023-02-29", "2015-7", "2015-07-1"]) assert.ok(!isPartialDate(value), value);
  assert.equal(joinDate("2015", "", ""), "2015");
  assert.equal(joinDate("2015", "7", ""), "2015-07");
  assert.equal(joinDate("2015", "07", "3"), "2015-07-03");
  assert.equal(joinDate("2015", "", "3"), null);
  assert.equal(joinDate("2023", "02", "31"), null);
  assert.equal(comparePartial("2026", "2026-05-01"), 0);
  assert.equal(comparePartial("2027-02", TODAY), 1);
});

test("a condition needs a name and a start up to today; an end only counts when it is over", () => {
  assert.equal(validCondition(input({ name: "  " })), null);
  assert.equal(validCondition(input({ start: "2027-02-01" }), TODAY), null);
  assert.ok(validCondition(input({ start: "2027" }), TODAY));
  assert.equal(validCondition(input({ state: "resolved", end: "2026-12-01" })), null, "ends before it starts");
  assert.ok(validCondition(input({ state: "resolved", start: "2026-12-20", end: "2026" })));
  assert.equal(validCondition(input({ state: "active", end: "2026-12-25" }))?.end, undefined);
  assert.equal(validEvent({ date: "2027-01-02", kind: "note", text: "x" }, TODAY), null);
  assert.equal(validEvent({ date: TODAY, kind: "note", text: " " }, TODAY), null);
});

test("timeline: newest first, goes with its condition, and is searched", () => {
  let store = addEvent(sample(), "ankle", { date: "2026-12-28", kind: "symptom", text: "붓기 줄어듦" });
  assert.deepEqual(eventsOf(store, "ankle").map((event) => event.date), ["2026-12-28", "2026-12-21"]);
  assert.equal(addEvent(store, "nobody", { date: TODAY, kind: "note", text: "x" }), store);
  assert.deepEqual(filterConditions(store, { ...all, query: "엑스레이" }).map((item) => item.id), ["ankle"]);
  store = removeEvent(store, eventsOf(store, "ankle")[0].id);
  assert.equal(store.events.length, 1);
  assert.equal(removeCondition(store, "ankle").events.length, 0);
  assert.equal(eventsOf(updateCondition(store, "ankle", input({ name: "염좌" })), "ankle").length, 1);
});

test("filters by state and kind, newest first", () => {
  const ids = (filter: Parameters<typeof filterConditions>[1]) => filterConditions(sample(), filter).map((item) => item.id);
  assert.deepEqual(ids(all), ["ankle", "pneumonia", "appendix", "penicillin"]);
  assert.deepEqual(ids({ ...all, state: "current" }), ["ankle", "penicillin"]);
  assert.deepEqual(ids({ ...all, state: "resolved", kind: "surgery" }), ["appendix"]);
  assert.deepEqual(ids({ ...all, query: "왼쪽 염좌" }), ["ankle"]);
  assert.deepEqual(nextVisits(sample(), TODAY).map((item) => item.id), ["ankle"]);
  assert.deepEqual(nextVisits(sample(), "2027-01-09"), []);
});

test("the doctor's summary leads with allergies and never claims there are none", () => {
  const labels = { ...HEALTH_RECORD_COPY.ko.summary, blood: "혈액형", formatDate: (value: string) => value };
  const text = summaryText({ ...sample(), profile: { blood: "A+" } }, labels);
  const at = ["혈액형: A+", "[알레르기]\n- 페니실린 (2010)", "[치료·관리 중]\n- 발목 염좌 (왼쪽 발목 · 2026-12-20)", "[먹는 약]\n- 소염제 1정 (발목 염좌)", "[수술]\n- 맹장 수술 (2015-07 – 2015-08 · 시립병원)", "[지난 병·부상]\n- 폐렴 (2019-02-03)"]
    .map((part) => text.indexOf(part));
  assert.ok(at.every((index) => index >= 0), text);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  const empty = summaryText(addCondition(emptyStore(), input()), labels);
  assert.match(empty, /\[알레르기\]\n적어 둔 내용 없음/);
  assert.match(empty, /\[먹는 약\]\n적어 둔 내용 없음/);
});

test("backups round-trip; a broken one is refused whole", () => {
  const store = sample();
  assert.deepEqual(parseStore(JSON.parse(JSON.stringify(store))), store);
  assert.equal(parseStore({ ...store, version: 2 }), null);
  assert.equal(parseStore({ ...store, events: [{ ...store.events[0], conditionId: "gone" }] }), null);
  assert.equal(parseStore({ ...store, conditions: [...store.conditions, store.conditions[0]] }), null);
  assert.equal(parseStore({ ...store, conditions: [{ ...store.conditions[0], start: "someday" }], events: [] }), null);
});

test("health records never leave the device: no request, sync or server code in the app", () => {
  const dir = join(__dirname, "..", "app", "healthrecord");
  for (const file of readdirSync(dir)) {
    const source = readFileSync(join(dir, file), "utf8");
    assert.doesNotMatch(source, /\bfetch\(|sendBeacon|useAppSync|XMLHttpRequest|"use server"|lib\/database/, file);
  }
});

test("screen text exists in every language with the same placeholders", () => {
  const flat = (value: object, prefix = ""): [string, string][] => Object.entries(value).flatMap(([key, item]) =>
    (typeof item === "string" ? [[prefix + key, item] as [string, string]] : flat(item as object, `${prefix}${key}.`)));
  const marks = (value: string) => [...value.matchAll(/\{\w+\}/g)].map(([mark]) => mark).sort().join();
  const english = new Map(flat(HEALTH_RECORD_COPY.en));
  for (const [locale, copy] of Object.entries(HEALTH_RECORD_COPY)) {
    for (const [key, value] of flat(copy)) {
      assert.ok(value.trim(), `${locale}.${key}`);
      assert.equal(marks(value), marks(english.get(key)!), `${locale}.${key}`);
    }
  }
});
