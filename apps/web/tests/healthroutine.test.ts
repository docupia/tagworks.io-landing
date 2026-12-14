import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ROUTINE_COPY } from "../app/healthroutine/copy";
import {
  addDays, addRoutine, dayRate, displayWeight, dueState, emptyStore, isDone, lastDays, parseCount, parseStore, parseWeight,
  routinesOn, setValue, setWeight, stopRoutine, streak, updateRoutine, valueOf, weightChange, type Store,
} from "../app/healthroutine/routine";

const pushups = { name: " 팔굽혀펴기 ", kind: "count" as const, target: 30, unit: "회", time: "07:30" };
const stretch = { name: "스트레칭", kind: "check" as const, target: 99, unit: "분", time: "06:50" };

function sample(): Store {
  return addRoutine(addRoutine(emptyStore(), pushups, "2026-12-01"), stretch, "2026-12-01");
}

test("dates and input parsing", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
  assert.deepEqual(lastDays("2026-12-15", 3), ["2026-12-13", "2026-12-14", "2026-12-15"]);
  assert.equal(parseCount("1,200"), 1200);
  assert.equal(parseCount("-3"), null);
  assert.equal(parseWeight("72.4", "kg"), 72.4);
  assert.equal(parseWeight("72,4", "kg"), 72.4, "comma decimals (de, es)");
  assert.equal(parseWeight("72.4kg", "kg"), 72.4);
  assert.equal(parseWeight("160", "lb"), 72.57);
  assert.equal(displayWeight(72.57, "lb"), 160);
  assert.equal(parseWeight("145", "jin"), 72.5, "1 jin is 500 g");
  assert.equal(displayWeight(72.5, "jin"), 145);
  assert.equal(parseWeight("11.4st", "st"), 72.39);
  assert.equal(displayWeight(72.39, "st"), 11.4);
  assert.equal(parseWeight("7", "kg"), null);
  assert.equal(parseWeight("72.456", "kg"), null);
  assert.equal(parseWeight("abc", "kg"), null);
});

test("routines are cleaned, listed by time, and a check has no target or unit", () => {
  const store = sample();
  assert.deepEqual(routinesOn(store, "2026-12-15").map((routine) => routine.name), ["스트레칭", "팔굽혀펴기"]);
  const check = store.routines.find((routine) => routine.kind === "check")!;
  assert.equal(check.target, 1);
  assert.equal(check.unit, "");
  assert.deepEqual(routinesOn(store, "2026-11-30"), [], "not before it was added");
  assert.equal(addRoutine(store, { ...pushups, name: "  " }, "2026-12-01"), store, "a nameless routine is refused");
  assert.equal(addRoutine(store, { ...pushups, target: 0 }, "2026-12-01"), store);
  assert.equal(addRoutine(store, { ...pushups, time: "25:00" }, "2026-12-01"), store);
});

test("counts, done and due states follow the target and the time of day", () => {
  let store = sample();
  const routine = store.routines.find((item) => item.kind === "count")!;
  store = setValue(store, "2026-12-15", routine.id, 12);
  assert.equal(valueOf(store, "2026-12-15", routine.id), 12);
  assert.equal(dueState(routine, 12, "2026-12-15", "2026-12-15", "08:00"), "partial");
  assert.equal(dueState(routine, 0, "2026-12-15", "2026-12-15", "07:29"), "upcoming");
  assert.equal(dueState(routine, 0, "2026-12-15", "2026-12-15", "07:30"), "late");
  assert.equal(dueState(routine, 0, "2026-12-14", "2026-12-15", "00:01"), "late", "an earlier day is past");
  assert.equal(dueState(routine, 30, "2026-12-15", "2026-12-15", "07:00"), "done");
  assert.ok(isDone(routine, 31));
  store = setValue(store, "2026-12-15", routine.id, 0);
  assert.equal(store.logs["2026-12-15"], undefined, "zero clears the day");
});

test("streaks count back from today, or from yesterday while today is open", () => {
  let store = sample();
  const routine = store.routines.find((item) => item.kind === "check")!;
  for (const day of ["2026-12-12", "2026-12-13", "2026-12-14"]) store = setValue(store, day, routine.id, 1);
  assert.equal(streak(store, routine, "2026-12-15"), 3);
  assert.equal(streak(setValue(store, "2026-12-15", routine.id, 1), routine, "2026-12-15"), 4);
  assert.equal(streak(setValue(store, "2026-12-13", routine.id, 0), routine, "2026-12-15"), 1);
  assert.equal(dayRate(store, "2026-12-14"), 0.5);
  assert.equal(dayRate(store, "2026-11-01"), null);
});

test("editing changes every day; stopping keeps history, or removes a routine that never ran", () => {
  let store = sample();
  const routine = store.routines.find((item) => item.kind === "count")!;
  store = setValue(store, "2026-12-10", routine.id, 20);
  store = updateRoutine(store, routine.id, { ...pushups, target: 20 });
  assert.ok(isDone(store.routines.find((item) => item.id === routine.id)!, valueOf(store, "2026-12-10", routine.id)));

  const stopped = stopRoutine(store, routine.id, "2026-12-15");
  assert.equal(stopped.routines.find((item) => item.id === routine.id)?.stopped, "2026-12-15");
  assert.equal(routinesOn(stopped, "2026-12-15").some((item) => item.id === routine.id), false);
  assert.equal(routinesOn(stopped, "2026-12-10").some((item) => item.id === routine.id), true);

  const fresh = addRoutine(store, { ...stretch, name: "새 루틴" }, "2026-12-15");
  const added = fresh.routines.at(-1)!;
  const removed = stopRoutine(setValue(fresh, "2026-12-15", added.id, 1), added.id, "2026-12-15");
  assert.equal(removed.routines.some((item) => item.id === added.id), false);
  assert.equal(Object.values(removed.logs).some((day) => added.id in day), false);
});

test("weight: one reading a day, with changes against last time, a week ago, the start and the goal", () => {
  let store = emptyStore();
  for (const [date, kg] of [["2026-12-01", 80], ["2026-12-07", 79.2], ["2026-12-14", 78.4], ["2026-12-15", 78.1]] as const) store = setWeight(store, date, kg);
  store = { ...store, settings: { ...store.settings, goalKg: 75 } };
  const change = weightChange(store, "2026-12-15");
  assert.deepEqual(change.current, { date: "2026-12-15", kg: 78.1 });
  assert.equal(change.previous, -0.3);
  assert.equal(change.week, -1.1);
  assert.equal(change.start, -1.9);
  assert.equal(change.toGoal, 3.1);
  assert.equal(weightChange({ ...store, settings: { ...store.settings, goalKg: 78.5 } }, "2026-12-15").toGoal, 0, "losing goal reached");
  assert.equal(weightChange({ ...store, settings: { ...store.settings, goalKg: 85 } }, "2026-12-15").toGoal, 6.9, "a gaining goal");
  assert.equal(weightChange(store, "2026-11-30").current, null);
  assert.equal(weightChange(setWeight(store, "2026-12-15", null), "2026-12-15").current?.date, "2026-12-14");
});

test("saved and imported data are checked before they are used", () => {
  let store = sample();
  store = setValue(setWeight(store, "2026-12-15", 72.4), "2026-12-15", store.routines[0].id, 5);
  const round = parseStore(JSON.parse(JSON.stringify(store)));
  assert.deepEqual(round, store);
  assert.equal(parseStore(null), null);
  assert.equal(parseStore({ ...store, version: 2 }), null);
  assert.equal(parseStore({ ...store, weights: { "2026-12-15": 5 } }), null);
  assert.equal(parseStore({ ...store, logs: { "2026-12-15": { x: -1 } } }), null);
  assert.equal(parseStore({ ...store, routines: [{ ...store.routines[0], time: "7:30" }] }), null);
  assert.deepEqual(parseStore({ ...store, settings: undefined })?.settings, { weightUnit: "kg", weighTime: "07:00" }, "kg by default");
  assert.equal(parseStore({ ...store, settings: { ...store.settings, weightUnit: "jin" } })?.settings.weightUnit, "jin");
  assert.equal(parseStore({ ...store, settings: { ...store.settings, weightUnit: "oz" } })?.settings.weightUnit, "kg");
});

test("every language has every Health Routine text", () => {
  const keys = Object.keys(ROUTINE_COPY.en).sort();
  for (const [locale, copy] of Object.entries(ROUTINE_COPY)) {
    assert.deepEqual(Object.keys(copy).sort(), keys, locale);
    for (const [key, value] of Object.entries(copy)) assert.ok(value.trim(), `${locale}.${key}`);
    for (const key of ["statePartial", "streak"] as const) assert.ok(copy[key].includes("{n}"), `${locale}.${key}`);
    assert.ok(copy.dayProgress.includes("{done}") && copy.dayProgress.includes("{total}") && copy.weightPrompt.includes("{time}"), locale);
  }
});

test("Health Routine stays in its own folder: no file outside it imports it", () => {
  const root = join(__dirname, "..");
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (["node_modules", ".next", "healthroutine", "tests"].includes(entry.name)) return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
  assert.deepEqual(walk(root).filter((file) => /from ["'][^"']*healthroutine\//.test(readFileSync(file, "utf8"))), []);
});
