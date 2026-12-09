import assert from "node:assert/strict";
import test from "node:test";
import { classifyTag, findInlineTags, inlineTagKeys, readStoredTag, searchNotes } from "../lib/tags";

const ctx = { today: "2026-12-09" };

test("person tags", () => {
  assert.deepEqual(classifyTag("@민수", ctx), { kind: "person", key: "@민수", label: "@민수", name: "민수" });
  assert.deepEqual(classifyTag("@Kim Lee", ctx), { kind: "person", key: "@kim lee", label: "@Kim Lee", name: "Kim Lee" });
  assert.equal(classifyTag("#@민수", ctx)?.kind, "person");
  assert.equal(classifyTag("@", ctx)?.kind, "plain");
  assert.equal(readStoredTag("@민수").kind, "person");
});

test("place tags", () => {
  assert.deepEqual(classifyTag("📍강남역", ctx), { kind: "place", key: "📍강남역", label: "📍강남역", name: "강남역" });
  assert.equal(classifyTag("장소: 강남역 2번 출구", ctx)?.key, "📍강남역 2번 출구");
  assert.equal(classifyTag("장소：성수동", ctx)?.key, "📍성수동");
  assert.equal(classifyTag("place: Blue Bottle", ctx)?.key, "📍blue bottle");
  assert.equal(classifyTag("장소", ctx)?.kind, "plain");
  assert.equal(readStoredTag("📍강남역").kind, "place");
});

test("people and places in the text", () => {
  const body = "점심 @민수 @[김 지영] 📍[강남역 2번 출구] 회의는📍성수동. 메일 me@example.com, @3pm, @kim.lee.";
  assert.deepEqual(findInlineTags(body, ctx).map((item) => item.tag.key), ["@민수", "@김 지영", "📍강남역 2번 출구", "📍성수동", "@kim.lee"]);
  assert.deepEqual(inlineTagKeys("#여행. 끝 #bad-word-", ctx), ["여행", "bad-word"]);
});

test("search reads tag terms like the tag box", () => {
  const notes = [
    { body: "a", tags: ["@민수", "📍강남역", "KRW 12000"] },
    { body: "b", tags: ["@지영", "📍성수동"] },
  ];
  const n = (query: string) => searchNotes(notes, query, ctx).map((note) => note.body);
  assert.deepEqual(n("@민수"), ["a"]);
  assert.deepEqual(n("장소:강남역"), ["a"]);
  assert.deepEqual(n("📍성수동"), ["b"]);
  assert.deepEqual(n("@민수|@지영"), ["a", "b"]);
  assert.deepEqual(n("12,000원"), ["a"]);
  assert.deepEqual(n("-@민수"), ["b"]);
});

test("작성:/created: periods use the note's creation time in the reader's time zone", () => {
  const notes = [
    { body: "dec-local", tags: [], createdAt: "2026-11-30T16:30:00.000Z" }, // 1 Dec 01:30 in Seoul, still 30 Nov in UTC
    { body: "nov", tags: [], createdAt: "2026-11-15T03:00:00.000Z" },
    { body: "today", tags: ["2027-01-05"], createdAt: "2026-12-09T01:00:00.000Z" },
    { body: "no-date", tags: [] },
  ];
  const seoul = { today: "2026-12-09", timeZone: "Asia/Seoul" };
  const n = (query: string, context = seoul) => searchNotes(notes, query, context).map((note) => note.body);
  assert.deepEqual(n("작성:이번달"), ["dec-local", "today"]);
  assert.deepEqual(n("작성:이번달", { today: "2026-12-09", timeZone: "UTC" }), ["today"]);
  assert.deepEqual(n("created:2026-11"), ["nov"]);
  assert.deepEqual(n("작성:오늘"), ["today"]);
  assert.deepEqual(n("작성:2026-11-01..2026-12-01"), ["dec-local", "nov"]);
  assert.deepEqual(n("-작성:이번달"), ["nov", "no-date"]);
  assert.deepEqual(n("이번달"), []); // date tags, not creation time
  assert.deepEqual(n("작성:이상한값"), []); // unknown period → treated as a tag that nobody has
});

test("titles unwrap people and places", async () => {
  const { noteTitle } = await import("../lib/notes/format");
  assert.equal(noteTitle("점심 @[김 지영] 📍[강남역 2번 출구] #[2026-12-10 12:30]"), "점심 @김 지영 📍강남역 2번 출구");
});

test("reminder lead options and computing with a chosen lead", async () => {
  const { computeReminders, isReminderLead, REMINDER_LEAD_OPTIONS } = await import("../lib/notes/reminders");
  assert.deepEqual([...REMINDER_LEAD_OPTIONS], [0, 5, 10, 30, 60, 1440]);
  assert.equal(isReminderLead(30), true);
  assert.equal(isReminderLead(15), false);
  const now = new Date("2026-12-09T00:00:00Z");
  const notes = [{ id: "a", tags: ["2026-12-10 15:00"] }];
  const at = (leadMinutes: number) => computeReminders(notes, { timeZone: "Asia/Seoul", now, leadMinutes })[0]?.fireAt;
  assert.equal(at(0), "2026-12-10T06:00:00.000Z");
  assert.equal(at(60), "2026-12-10T05:00:00.000Z");
  assert.equal(at(1440), "2026-12-09T06:00:00.000Z");
});
