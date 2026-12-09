import assert from "node:assert/strict";
import test from "node:test";
import type { Note } from "../lib/notes/model";
import {
  batchChanges, compareStamps, InvalidSyncRequest, parseSyncPush, pendingToChanges, planRemoteChanges, syncNoteLimit,
  type PendingChange, type SyncChange,
} from "../lib/notes/sync";

const note = (id: string, updatedAt: string, body = id): Note => ({ id, body, tags: [], createdAt: "2026-12-01T00:00:00.000Z", updatedAt });
const row = (id: string, updatedAt: string, body = id, deleted = false): SyncChange & { deleted: boolean } => ({
  id, body: deleted ? "" : body, tags: [], createdAt: "2026-12-01T00:00:00.000Z", updatedAt, deleted,
});
const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((item) => [item.id, item]));

test("pending edits become changes; deletions become tombstones", () => {
  const notes = byId([note("a", "2026-12-02T00:00:00.000Z")]);
  const pending: PendingChange[] = [
    { id: "a", updatedAt: "2026-12-02T00:00:00.000Z", deleted: false },
    { id: "b", updatedAt: "2026-12-03T00:00:00.000Z", deleted: true },
    { id: "gone", updatedAt: "2026-12-03T00:00:00.000Z", deleted: false },
  ];
  assert.deepEqual(pendingToChanges(pending, notes), [
    { id: "a", body: "a", tags: [], createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z" },
    { id: "b", body: "", tags: [], createdAt: "2026-12-03T00:00:00.000Z", updatedAt: "2026-12-03T00:00:00.000Z", deleted: true },
  ]);
});

test("changes are split by count and size", () => {
  const changes = Array.from({ length: 450 }, (_, index) => ({ ...row(`n${index}`, "2026-12-01T00:00:00.000Z"), deleted: undefined }));
  assert.deepEqual(batchChanges(changes).map((batch) => batch.length), [200, 200, 50]);
  const big = Array.from({ length: 5 }, (_, index) => ({ ...row(`b${index}`, "2026-12-01T00:00:00.000Z", "x".repeat(300_000)), deleted: undefined }));
  assert.deepEqual(batchChanges(big).map((batch) => batch.length), [2, 2, 1]);
  assert.deepEqual(batchChanges([]), []);
});

test("pulled rows: the newer edit wins", () => {
  const notes = byId([note("a", "2026-12-02T00:00:00.000Z", "local a"), note("b", "2026-12-05T00:00:00.000Z", "local b")]);
  const plan = planRemoteChanges([
    row("a", "2026-12-03T00:00:00.000Z", "remote a"), // newer than this device: applied
    row("b", "2026-12-04T00:00:00.000Z", "remote b"), // older than this device: ignored
    row("c", "2026-12-04T00:00:00.000Z", "new c"), // new here: added
  ], notes, new Map());
  assert.deepEqual(plan.save.map((item) => `${item.id}:${item.body}`), ["a:remote a", "c:new c"]);
  assert.deepEqual(plan.remove, []);
});

test("pulled rows never overwrite a newer local edit that is still waiting to be sent", () => {
  const notes = byId([note("a", "2026-12-02T00:00:00.000Z")]);
  const pending = byId<PendingChange>([{ id: "a", updatedAt: "2026-12-06T00:00:00.000Z", deleted: false }]);
  const plan = planRemoteChanges([row("a", "2026-12-03T00:00:00.000Z", "remote")], notes, pending);
  assert.deepEqual(plan, { save: [], remove: [], settle: [] });
  // A local deletion newer than the remote edit also stays.
  const deleted = byId<PendingChange>([{ id: "x", updatedAt: "2026-12-06T00:00:00.000Z", deleted: true }]);
  assert.deepEqual(planRemoteChanges([row("x", "2026-12-03T00:00:00.000Z")], new Map(), deleted).save, []);
});

test("pulled deletions remove the note and settle an older pending edit", () => {
  const notes = byId([note("a", "2026-12-02T00:00:00.000Z")]);
  const waiting: PendingChange = { id: "a", updatedAt: "2026-12-02T00:00:00.000Z", deleted: false };
  const plan = planRemoteChanges([row("a", "2026-12-04T00:00:00.000Z", "", true)], notes, byId([waiting]));
  assert.deepEqual(plan, { save: [], remove: ["a"], settle: [waiting] });
  // A deletion of a note this device never had changes nothing.
  assert.deepEqual(planRemoteChanges([row("z", "2026-12-04T00:00:00.000Z", "", true)], notes, new Map()).remove, []);
});

test("the server's own echo of a note is not written again", () => {
  const notes = byId([note("a", "2026-12-02T00:00:00Z")]);
  assert.equal(compareStamps("2026-12-02T00:00:00Z", "2026-12-02T00:00:00.000Z"), 0);
  assert.deepEqual(planRemoteChanges([row("a", "2026-12-02T00:00:00.000Z")], notes, new Map()).save, []);
});

test("sync requests are validated", () => {
  assert.deepEqual(parseSyncPush({}), { cursor: 0, changes: [] });
  const parsed = parseSyncPush({ cursor: 12, changes: [{ id: "a", body: "x", tags: ["t", "t"], updatedAt: "2026-12-02T00:00:00.000Z" }, { id: "b", deleted: true, updatedAt: "2026-12-02T00:00:00.000Z", body: "ignored" }] });
  assert.equal(parsed.cursor, 12);
  assert.deepEqual(parsed.changes[0], { id: "a", body: "x", tags: ["t"], createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z" });
  assert.deepEqual(parsed.changes[1], { id: "b", body: "", tags: [], createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z", deleted: true });
  for (const bad of [
    null, [], { cursor: -1 }, { cursor: 1.5 }, { changes: {} },
    { changes: Array.from({ length: 201 }, () => ({ id: "a", body: "", tags: [], updatedAt: "2026-12-02T00:00:00.000Z" })) },
    { changes: [{ id: "", body: "", tags: [], updatedAt: "2026-12-02T00:00:00.000Z" }] },
    { changes: [{ id: "a\n", body: "", tags: [], updatedAt: "2026-12-02T00:00:00.000Z" }] },
    { changes: [{ id: "a", body: "x".repeat(20_001), tags: [], updatedAt: "2026-12-02T00:00:00.000Z" }] },
    { changes: [{ id: "a", body: "", tags: ["x".repeat(61)], updatedAt: "2026-12-02T00:00:00.000Z" }] },
    { changes: [{ id: "a", body: "", tags: [], updatedAt: "tomorrow" }] },
  ]) {
    assert.throws(() => parseSyncPush(bad), InvalidSyncRequest, JSON.stringify(bad)?.slice(0, 80));
  }
});

test("note limits by plan", () => {
  assert.equal(syncNoteLimit("free"), 5000);
  assert.equal(syncNoteLimit("unknown"), 5000);
});
