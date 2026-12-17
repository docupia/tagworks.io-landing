import assert from "node:assert/strict";
import test from "node:test";
import { accountBookAdapter, bookToRecords, recordsToBook, validateRecord as validateBookRecord } from "../app/accountbook/records";
import { ensureMisc, newBook, removeEntry, setMiscBudget, type Book } from "../app/accountbook/ledger";
import { healthRoutineAdapter, recordsToStore, storeToRecords, validateRecord as validateRoutineRecord } from "../app/healthroutine/records";
import { addRoutine, emptyStore, setValue, setWeight, stopRoutine } from "../app/healthroutine/routine";
import { SYNC_COPY } from "../lib/app-sync/copy";
import {
  addPending, applyPlan, batchChanges, diffRecords, IMPORT_STAMP, importPending, InvalidSyncRequest, parseSyncPush, pendingToChanges,
  planRemote, settlePending, type RemoteRecord,
} from "../lib/app-sync/records";

const T1 = "2026-12-16T01:00:00.000Z";
const T2 = "2026-12-16T02:00:00.000Z";
const T3 = "2026-12-16T03:00:00.000Z";

function book(): Book {
  const base = newBook(100000, "2026-12-01", 30000, { symbol: "원", position: "after" });
  return {
    ...base,
    entries: [...base.entries, { id: "e1", date: "2026-12-03", kind: "expense", amount: 5000, memo: "점심" }, { id: "e2", date: "2026-12-04", kind: "income", amount: 20000, memo: "" }],
    checks: [{ id: "c1", date: "2026-12-05", bank: 90000, book: 85000 }],
  };
}

test("Account Book: records round-trip to the same book", () => {
  const original = book();
  const records = bookToRecords(original);
  assert.deepEqual([...records.keys()].sort(), ["check:c1", "entry:e1", "entry:e2", "misc:2026-12", "settings"]);
  for (const [id, data] of records) assert.deepEqual(validateBookRecord(id, data), data, id);
  assert.deepEqual(recordsToBook(records, original), original);
  assert.equal(recordsToBook(new Map(), original), null, "no settings: no book");
});

test("Account Book: the monthly misc entry is one record per month, whatever its id on each device", () => {
  const a = ensureMisc({ ...newBook(0, "2026-11-01", 30000), entries: [] }, "2026-12");
  const b = ensureMisc({ ...newBook(0, "2026-11-01", 30000), entries: [] }, "2026-12");
  const misc = (x: Book) => x.entries.find((entry) => entry.kind === "misc" && entry.date.startsWith("2026-12"))!;
  assert.notEqual(misc(a).id, misc(b).id);
  assert.ok(bookToRecords(a).has("misc:2026-12") && bookToRecords(b).has("misc:2026-12"));
  // Device B pulls A's misc record: still one misc entry for the month.
  const merged = recordsToBook(applyPlan(bookToRecords(b), { save: new Map([["misc:2026-12", bookToRecords(a).get("misc:2026-12")!]]), remove: [], settle: [] }), b)!;
  assert.equal(merged.entries.filter((entry) => entry.kind === "misc" && entry.date.startsWith("2026-12")).length, 1);
  // An automatic misc entry gets the 1st of the month as its stamp on every device.
  assert.equal(accountBookAdapter.createdStamp!("misc:2026-12", {}), "2026-12-01T00:00:00.000Z");
  assert.equal(accountBookAdapter.createdStamp!("entry:x", {}), undefined);
});

test("Account Book: deleting a month's misc entry is a deletion plus a skip record", () => {
  const before = book();
  const misc = before.entries.find((entry) => entry.kind === "misc")!;
  const diff = diffRecords(bookToRecords(before), bookToRecords(removeEntry(before, misc.id)));
  assert.deepEqual(diff.removed, ["misc:2026-12"]);
  assert.deepEqual(diff.created, ["skip:2026-12"]);
  const budget = diffRecords(bookToRecords(before), bookToRecords(setMiscBudget(before, 40000, "2026-12")));
  assert.deepEqual(budget.changed.sort(), ["misc:2026-12", "settings"]);
});

test("Account Book: the validator refuses wrong shapes and keys", () => {
  assert.equal(validateBookRecord("entry:e1", { id: "e2", date: "2026-12-01", kind: "expense", amount: 1, memo: "" }), null, "id must match the key");
  assert.equal(validateBookRecord("entry:e1", { id: "e1", date: "2026-12-01", kind: "misc", amount: 1, memo: "" }), null, "misc only under misc:");
  assert.equal(validateBookRecord("misc:2026-11", { id: "m", date: "2026-12-01", kind: "misc", amount: 1, memo: "" }), null, "month must match");
  assert.equal(validateBookRecord("entry:e1", { id: "e1", date: "2026-12-01", kind: "expense", amount: -1, memo: "" }), null);
  assert.ok(validateBookRecord("entry:a1", { id: "a1", date: "2026-12-01", kind: "adjust", amount: -1, memo: "" }));
  assert.equal(validateBookRecord("settings", { startBalance: 1, startDate: "2026-13-01", miscBudget: 0 }), null);
  assert.equal(validateBookRecord("other:x", {}), null);
  assert.deepEqual(validateBookRecord("skip:2026-12", {}), {});
  assert.equal(validateBookRecord("entry:e1", { id: "e1", date: "2026-12-01", kind: "expense", amount: 1, memo: "x".repeat(200) })?.memo, "x".repeat(80));
});

test("Health Routine: records round-trip, and a count of 0 is no record", () => {
  let store = addRoutine(emptyStore(), { name: "팔굽혀펴기", kind: "count", target: 30, unit: "회", time: "07:00" }, "2026-12-01");
  const id = store.routines[0].id;
  store = setValue(store, "2026-12-02", id, 12);
  store = setWeight(store, "2026-12-02", 72.4);
  store = { ...store, settings: { ...store.settings, goalKg: 70 } };
  const records = storeToRecords(store);
  assert.deepEqual([...records.keys()].sort(), [`log:2026-12-02:${id}`, `routine:${id}`, "settings", "weight:2026-12-02"]);
  for (const [key, data] of records) assert.deepEqual(validateRoutineRecord(key, data), data, key);
  assert.deepEqual(recordsToStore(records, store), store);
  const diff = diffRecords(records, storeToRecords(setValue(store, "2026-12-02", id, 0)));
  assert.deepEqual(diff.removed, [`log:2026-12-02:${id}`]);
  // Stopping a routine with no history removes it and its logs as separate records.
  const stopped = diffRecords(records, storeToRecords(stopRoutine(store, id, "2026-12-02")));
  assert.deepEqual(stopped.removed.sort(), [`log:2026-12-02:${id}`, `routine:${id}`]);
  assert.equal(healthRoutineAdapter.countUserRecords(records), 3);
  assert.equal(validateRoutineRecord("weight:2026-12-02", { kg: 5 }), null);
  assert.equal(validateRoutineRecord("log:2026-12-02:r", { value: 0 }), null);
  assert.equal(validateRoutineRecord("routine:r1", { id: "r2", name: "x", kind: "check", target: 1, unit: "", time: "07:00", since: "2026-12-01" }), null);
});

test("only what changed is pending; new automatic records can carry their own stamp", () => {
  const before = book();
  const after = { ...before, entries: [...before.entries, { id: "e3", date: "2026-12-06", kind: "expense" as const, amount: 1000, memo: "" }] };
  const diff = diffRecords(bookToRecords(before), bookToRecords(after));
  assert.deepEqual(diff, { changed: ["entry:e3"], removed: [], created: ["entry:e3"] });
  const pending = addPending({}, diff, bookToRecords(after), T2, accountBookAdapter);
  assert.deepEqual(pending, { "entry:e3": { updatedAt: T2, deleted: false } });
  const withMisc = addPending({}, { changed: ["misc:2027-01"], removed: [], created: ["misc:2027-01"] }, new Map([["misc:2027-01", {}]]), T2, accountBookAdapter);
  assert.equal(withMisc["misc:2027-01"].updatedAt, "2027-01-01T00:00:00.000Z");
});

test("first sync import uses the old stamp, so the account's single items win", () => {
  const pending = importPending(bookToRecords(book()));
  assert.ok(Object.values(pending).every((item) => item.updatedAt === IMPORT_STAMP && !item.deleted));
  const { changes } = pendingToChanges(pending, bookToRecords(book()));
  assert.equal(changes.length, 5);
});

test("pending → changes → settled, unless the record changed again meanwhile", () => {
  const records = new Map([["entry:a", { v: 1 }]]);
  const pending = { "entry:a": { updatedAt: T1, deleted: false }, "entry:gone": { updatedAt: T1, deleted: true }, "entry:lost": { updatedAt: T1, deleted: false } };
  const { changes, orphaned } = pendingToChanges(pending, records);
  assert.deepEqual(changes, [{ id: "entry:a", data: { v: 1 }, updatedAt: T1 }, { id: "entry:gone", data: null, updatedAt: T1, deleted: true }]);
  assert.deepEqual(orphaned, ["entry:lost"]);
  const edited = { ...pending, "entry:a": { updatedAt: T2, deleted: false } };
  assert.deepEqual(Object.keys(settlePending(edited, changes)), ["entry:a", "entry:lost"]);
  assert.deepEqual(Object.keys(settlePending(pending, changes, new Set(["entry:gone"]))), ["entry:gone", "entry:lost"]);
});

test("pulled records: a newer local edit stays; a deletion is not undone; invalid rows are ignored", () => {
  const records = new Map([["entry:a", { v: "local" }], ["entry:b", { v: "b" }], ["entry:c", { v: "c" }]]);
  const pending = { "entry:a": { updatedAt: T3, deleted: false } };
  const rows: RemoteRecord[] = [
    { id: "entry:a", data: { v: "remote" }, updatedAt: T2, deleted: false },
    { id: "entry:b", data: null, updatedAt: T2, deleted: true },
    { id: "entry:c", data: { v: "c2" }, updatedAt: T2, deleted: false },
    { id: "entry:d", data: { bad: true }, updatedAt: T2, deleted: false },
  ];
  const validate = (_id: string, data: unknown) => ((data as { bad?: boolean }).bad ? null : data as Record<string, unknown>);
  const plan = planRemote(rows, records, pending, validate);
  assert.deepEqual(plan.remove, ["entry:b"]);
  assert.deepEqual([...plan.save.keys()], ["entry:c"]);
  assert.deepEqual(plan.settle, []);
  // An older pending edit gives way to the account's newer copy.
  const older = planRemote(rows, records, { "entry:a": { updatedAt: T1, deleted: false } }, validate);
  assert.deepEqual(older.settle, ["entry:a"]);
  assert.deepEqual(older.save.get("entry:a"), { v: "remote" });
  // A pending deletion newer than the pulled copy keeps the record away.
  const deleted = planRemote([{ id: "entry:z", data: { v: 1 }, updatedAt: T1, deleted: false }], new Map(), { "entry:z": { updatedAt: T2, deleted: true } }, validate);
  assert.equal(deleted.save.size, 0);
});

test("request parsing: shape errors are refused, records the app does not accept are only rejected", () => {
  assert.throws(() => parseSyncPush({ cursor: -1 }, validateBookRecord), InvalidSyncRequest);
  assert.throws(() => parseSyncPush({ changes: [{ id: "", updatedAt: T1 }] }, validateBookRecord), InvalidSyncRequest);
  assert.throws(() => parseSyncPush({ changes: [{ id: "settings", updatedAt: "yesterday" }] }, validateBookRecord), InvalidSyncRequest);
  assert.throws(() => parseSyncPush({ changes: Array.from({ length: 201 }, (_, i) => ({ id: `entry:${i}`, updatedAt: T1, deleted: true })) }, validateBookRecord), InvalidSyncRequest);
  const parsed = parseSyncPush({ cursor: 3, changes: [
    { id: "entry:e1", data: { id: "e1", date: "2026-12-01", kind: "expense", amount: 1, memo: "", extra: "dropped" }, updatedAt: T1 },
    { id: "entry:e2", data: { id: "e2", date: "nope", kind: "expense", amount: 1 }, updatedAt: T1 },
    { id: "entry:e3", data: { anything: true }, updatedAt: T1, deleted: true },
  ] }, validateBookRecord);
  assert.equal(parsed.cursor, 3);
  assert.deepEqual(parsed.invalid, ["entry:e2"]);
  assert.deepEqual(parsed.changes, [
    { id: "entry:e1", data: { id: "e1", date: "2026-12-01", kind: "expense", amount: 1, memo: "" }, updatedAt: T1 },
    { id: "entry:e3", data: null, updatedAt: T1, deleted: true },
  ]);
  // Health Routine records are not accepted on the Account Book endpoint, and the reverse.
  assert.deepEqual(parseSyncPush({ changes: [{ id: "weight:2026-12-01", data: { kg: 70 }, updatedAt: T1 }] }, validateBookRecord).invalid, ["weight:2026-12-01"]);
  assert.deepEqual(parseSyncPush({ changes: [{ id: "entry:e1", data: { id: "e1", date: "2026-12-01", kind: "expense", amount: 1 }, updatedAt: T1 }] }, validateRoutineRecord).invalid, ["entry:e1"]);
});

test("batches stay under 200 changes", () => {
  const changes = Array.from({ length: 450 }, (_, i) => ({ id: `entry:${i}`, data: null, updatedAt: T1, deleted: true }));
  assert.deepEqual(batchChanges(changes).map((batch) => batch.length), [200, 200, 50]);
});

test("sync text exists in every language with its placeholders", () => {
  for (const [locale, copy] of Object.entries(SYNC_COPY)) {
    for (const [key, value] of Object.entries(copy)) assert.ok(value.trim(), `${locale}.${key}`);
    assert.ok(copy.on.includes("{email}") && copy.on.includes("{time}"), locale);
    assert.ok(copy.otherAccount.includes("{owner}") && copy.otherAccount.includes("{email}"), locale);
    assert.ok(copy.confirmLocal.includes("{n}") && copy.resetEverywhereConfirm.includes("{email}"), locale);
  }
});
