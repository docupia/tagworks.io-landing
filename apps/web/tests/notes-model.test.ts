import assert from "node:assert/strict";
import test from "node:test";
import {
  addTag, createNote, exportNotes, ImportError, mergeNotes, MAX_TAGS, noteTags, parseBackup, removeTag, sortNotes, updateNote,
  type Note,
} from "../lib/notes/model";

const ctx = { today: "2026-12-09" };
const at = (iso: string) => new Date(iso);

test("addTag classifies, converts natural language and skips duplicates", () => {
  const first = addTag([], "내일 3시", ctx);
  assert.equal(first.ok, true);
  assert.deepEqual(first.tags, ["2026-12-10 15:00"]);
  assert.equal(first.tag?.kind, "date");

  const second = addTag(first.tags, "#여행", ctx);
  assert.deepEqual(second.tags, ["2026-12-10 15:00", "여행"]);

  const again = addTag(second.tags, "2026-12-10 15:00", ctx);
  assert.equal(again.ok, false);
  assert.equal(!again.ok && again.reason, "duplicate");

  const empty = addTag(second.tags, "  # ", ctx);
  assert.equal(!empty.ok && empty.reason, "empty");

  const full = Array.from({ length: MAX_TAGS }, (_, index) => `t${index}`);
  assert.equal(addTag(full, "one more", ctx).ok, false);

  assert.deepEqual(removeTag(second.tags, "여행"), ["2026-12-10 15:00"]);
});

test("createNote trims, refuses empty drafts and stamps times", () => {
  assert.equal(createNote({ body: "   \n ", tags: [] }, "x"), null);
  const note = createNote({ body: "회의 준비\r\n자료 챙기기  \n", tags: ["회의", "회의"] }, "n1", at("2026-12-09T08:00:00Z"));
  assert.deepEqual(note, {
    id: "n1", body: "회의 준비\n자료 챙기기", tags: ["회의"],
    createdAt: "2026-12-09T08:00:00.000Z", updatedAt: "2026-12-09T08:00:00.000Z",
  });
  assert.ok(createNote({ body: "", tags: ["2026-12-24"] }, "tag-only"), "a note may be only tags");
});

test("updateNote keeps the timestamp when nothing changed", () => {
  const note = createNote({ body: "a", tags: ["x"] }, "n", at("2026-12-01T00:00:00Z"))!;
  assert.equal(updateNote(note, { body: "a", tags: ["x"] }, at("2026-12-09T00:00:00Z")), note);
  const edited = updateNote(note, { body: "b", tags: ["x"] }, at("2026-12-09T00:00:00Z"))!;
  assert.equal(edited.updatedAt, "2026-12-09T00:00:00.000Z");
  assert.equal(edited.createdAt, note.createdAt);
  assert.equal(updateNote(note, { body: "", tags: [] }), null);
});

test("sortNotes puts the latest edit first", () => {
  const notes = [
    { id: "a", updatedAt: "2026-12-01T00:00:00.000Z" },
    { id: "b", updatedAt: "2026-12-09T00:00:00.000Z" },
    { id: "c", updatedAt: "2026-12-05T00:00:00.000Z" },
  ];
  assert.deepEqual(sortNotes(notes).map((note) => note.id), ["b", "c", "a"]);
});

test("noteTags reads date and plain tags back", () => {
  assert.deepEqual(noteTags({ tags: ["2026-12-10 15:00", "여행"] }).map((tag) => tag.kind), ["date", "plain"]);
});

const sample: Note[] = [
  { id: "a", body: "one", tags: ["x"], createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" },
  { id: "b", body: "two", tags: ["2026-12-24"], createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-03T00:00:00.000Z" },
];

test("export and import round-trip", () => {
  const text = exportNotes(sample, at("2026-12-09T00:00:00Z"));
  assert.deepEqual(parseBackup(text), sortNotes(sample));
});

test("parseBackup rejects anything that is not our backup", () => {
  const code = (text: string) => {
    try {
      parseBackup(text);
      return "ok";
    } catch (error) {
      assert.ok(error instanceof ImportError);
      return error.code;
    }
  };
  assert.equal(code("not json"), "not_json");
  assert.equal(code("{}"), "wrong_format");
  assert.equal(code(JSON.stringify({ format: "tagworks-notes", version: 2, notes: [] })), "newer_version");
  assert.equal(code(JSON.stringify({ format: "tagworks-notes", version: 1, notes: [{ id: "a" }] })), "bad_note");
  assert.equal(code(JSON.stringify({ format: "tagworks-notes", version: 1, notes: [{ ...sample[0], tags: [42] }] })), "bad_note");
  assert.equal(code(JSON.stringify({ format: "tagworks-notes", version: 1, notes: [] })), "ok");
});

test("mergeNotes adds new notes and keeps the newer edit", () => {
  const older = { ...sample[1], body: "old", updatedAt: "2026-12-02T00:00:00.000Z" };
  const newer = { ...sample[0], body: "newer", updatedAt: "2026-12-08T00:00:00.000Z" };
  const fresh: Note = { id: "c", body: "new", tags: [], createdAt: "2026-12-09T00:00:00.000Z", updatedAt: "2026-12-09T00:00:00.000Z" };
  const result = mergeNotes(sample, [older, newer, fresh]);
  assert.equal(result.added, 1);
  assert.equal(result.updated, 1);
  assert.deepEqual(result.changed.map((note) => note.id), ["a", "c"]);
  assert.deepEqual(result.notes.map((note) => [note.id, note.body]), [["c", "new"], ["a", "newer"], ["b", "two"]]);
});

test("date formatting prints the stored wall-clock value", async () => {
  const { formatDateTag, formatDay, formatTime, relativeDay } = await import("../lib/notes/format");
  assert.equal(formatDateTag({ date: "2026-12-10", time: "15:00" }, "ko-KR", "2026-12-09"), "12월 10일 (목) 오후 3:00");
  assert.equal(formatDay("2027-01-05", "ko-KR", "2026-12-09"), "2027년 1월 5일 (화)");
  assert.equal(formatTime("09:05", "de-DE"), "09:05");
  assert.equal(formatDateTag({ date: "2026-12-10" }, "en-US", "2026-12-09"), "Thu, Dec 10");
  assert.equal(relativeDay("2026-12-10", "2026-12-09"), "tomorrow");
  assert.equal(relativeDay("2026-12-09", "2026-12-09"), "today");
  assert.equal(relativeDay("2026-12-01", "2026-12-09"), null);
});
