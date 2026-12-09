import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAgenda, classifyTag, hasQueryToken, parseNaturalDate, parseQuery, readStoredTag, searchNotes, tagQueryToken,
  todayIn, toggleQueryToken, weekdayIndex,
} from "../lib/tags";

// Wednesday, 9 December 2026
const ctx = { today: "2026-12-09" };
const nat = (input: string) => parseNaturalDate(input, ctx);

test("reference day is a Wednesday", () => {
  assert.equal(weekdayIndex("2026-12-09"), 2);
});

test("todayIn uses the user's time zone, not the server's", () => {
  const instant = new Date("2026-12-09T17:30:00Z");
  assert.equal(todayIn("Asia/Seoul", instant), "2026-12-10");
  assert.equal(todayIn("America/Los_Angeles", instant), "2026-12-09");
});

test("strict date tags", () => {
  assert.deepEqual(classifyTag("2026-12-08 15:00", ctx), { kind: "date", key: "2026-12-08 15:00", label: "2026-12-08 15:00", date: "2026-12-08", time: "15:00" });
  assert.equal(classifyTag("2026-12-08", ctx)?.key, "2026-12-08");
  assert.equal(classifyTag("2026.12.8 9:05", ctx)?.key, "2026-12-08 09:05");
  assert.equal(classifyTag("#2026-12-08", ctx)?.kind, "date");
  assert.equal(classifyTag("2026-02-30", ctx)?.kind, "plain");
  assert.equal(classifyTag("2026-12-08 25:00", ctx)?.kind, "plain");
});

test("plain tags are cleaned and case-folded", () => {
  assert.deepEqual(classifyTag("  #여행  계획 ", ctx), { kind: "plain", key: "여행 계획", label: "여행 계획" });
  assert.equal(classifyTag("#Travel", ctx)?.key, "travel");
  assert.equal(classifyTag("   ", ctx), null);
  assert.equal(classifyTag("#", ctx), null);
});

test("a leading # keeps a word literal", () => {
  assert.deepEqual(classifyTag("#오늘", ctx), { kind: "plain", key: "오늘", label: "오늘" });
  assert.equal(classifyTag("오늘", ctx)?.key, "2026-12-09");
});

test("Korean relative days", () => {
  assert.deepEqual(nat("오늘"), { date: "2026-12-09" });
  assert.deepEqual(nat("내일"), { date: "2026-12-10" });
  assert.deepEqual(nat("모레"), { date: "2026-12-11" });
  assert.deepEqual(nat("내일모레"), { date: "2026-12-11" });
  assert.deepEqual(nat("글피"), { date: "2026-12-12" });
  assert.deepEqual(nat("어제"), { date: "2026-12-08" });
  assert.deepEqual(nat("3일 후"), { date: "2026-12-12" });
  assert.deepEqual(nat("2주 뒤"), { date: "2026-12-23" });
});

test("the headline example: 내일 3시", () => {
  assert.deepEqual(nat("내일 3시"), { date: "2026-12-10", time: "15:00" });
  assert.deepEqual(nat("내일 3시에"), { date: "2026-12-10", time: "15:00" });
  const tag = classifyTag("내일 3시", ctx);
  assert.equal(tag?.key, "2026-12-10 15:00");
  assert.equal(tag?.kind === "date" && tag.converted, true);
});

test("Korean times", () => {
  assert.equal(nat("오후 3시")?.time, "15:00");
  assert.equal(nat("오전 9시")?.time, "09:00");
  assert.equal(nat("오전 12시")?.time, "00:00");
  assert.equal(nat("오후 12시")?.time, "12:00");
  assert.equal(nat("9시")?.time, "09:00");
  assert.equal(nat("2시 반")?.time, "14:30");
  assert.equal(nat("10시 15분")?.time, "10:15");
  assert.equal(nat("저녁 7시")?.time, "19:00");
  assert.equal(nat("밤 11시")?.time, "23:00");
  assert.equal(nat("밤 12시")?.time, "00:00");
  assert.equal(nat("새벽 2시")?.time, "02:00");
  assert.equal(nat("정오")?.time, "12:00");
  assert.equal(nat("15:30")?.time, "15:30");
  assert.equal(nat("오후 3:30")?.time, "15:30");
  assert.deepEqual(nat("3시"), { date: "2026-12-09", time: "15:00" });
  assert.equal(nat("25시"), null);
});

test("Korean weekdays", () => {
  assert.deepEqual(nat("금요일"), { date: "2026-12-11" });
  assert.deepEqual(nat("수요일"), { date: "2026-12-09" }); // today
  assert.deepEqual(nat("월요일"), { date: "2026-12-14" });
  assert.deepEqual(nat("이번주 월요일"), { date: "2026-12-07" });
  assert.deepEqual(nat("다음주 금요일 오후 2시 반"), { date: "2026-12-18", time: "14:30" });
  assert.deepEqual(nat("다다음주 화요일"), { date: "2026-12-22" });
  assert.deepEqual(nat("지난주 금요일"), { date: "2026-12-04" });
  assert.deepEqual(nat("일요일"), { date: "2026-12-13" });
});

test("Korean month and day", () => {
  assert.deepEqual(nat("12월 25일"), { date: "2026-12-25" });
  assert.deepEqual(nat("12월 8일 오후 3시"), { date: "2026-12-08", time: "15:00" }); // yesterday stays this year
  assert.deepEqual(nat("1월 5일"), { date: "2027-01-05" });
  assert.deepEqual(nat("2027년 3월 1일"), { date: "2027-03-01" });
  assert.deepEqual(nat("12/24"), { date: "2026-12-24" });
  assert.deepEqual(nat("20일"), { date: "2026-12-20" });
  assert.deepEqual(nat("5일"), { date: "2027-01-05" });
  assert.equal(nat("2월 30일"), null);
});

test("English", () => {
  assert.deepEqual(nat("tomorrow 3pm"), { date: "2026-12-10", time: "15:00" });
  assert.deepEqual(nat("Tomorrow at 3"), { date: "2026-12-10", time: "15:00" });
  assert.deepEqual(nat("next friday 10:30am"), { date: "2026-12-18", time: "10:30" });
  assert.deepEqual(nat("friday"), { date: "2026-12-11" });
  assert.deepEqual(nat("Dec 25"), { date: "2026-12-25" });
  assert.deepEqual(nat("25 December 2027"), { date: "2027-12-25" });
  assert.deepEqual(nat("in 3 days"), { date: "2026-12-12" });
  assert.deepEqual(nat("noon"), { date: "2026-12-09", time: "12:00" });
  assert.deepEqual(nat("day after tomorrow"), { date: "2026-12-11" });
});

test("words around a date keep the tag plain", () => {
  for (const input of ["내일 할 일", "오늘의 커피", "3시의 인디밴드", "friday night lights", "회의", "2026 목표", "월요병", "1일1커밋"]) {
    assert.equal(nat(input), null, input);
    assert.equal(classifyTag(input, ctx)?.kind, "plain", input);
  }
});

test("stored keys are read back without guessing", () => {
  assert.equal(readStoredTag("2026-12-10 15:00").kind, "date");
  assert.equal(readStoredTag("내일").kind, "plain");
  assert.equal(readStoredTag("2026-13-01").kind, "plain");
});

const notes = [
  { id: "a", body: "제주 숙소 예약", tags: ["여행", "제주", "2026-12-20"] },
  { id: "b", body: "분기 회의록", tags: ["회의", "2026-12-10 15:00", "완료"] },
  { id: "c", body: "출장 준비", tags: ["출장", "2026-12-10 09:00"] },
  { id: "d", body: "읽을 책 목록", tags: ["독서"] },
  { id: "e", body: "Travel insurance", tags: ["여행", "2027-01-05"] },
];
const ids = (query: string) => searchNotes(notes, query, ctx).map((note) => note.id);

test("tag combinations", () => {
  assert.deepEqual(ids("여행"), ["a", "e"]);
  assert.deepEqual(ids("#여행 제주"), ["a"]);
  assert.deepEqual(ids("여행|출장"), ["a", "c", "e"]);
  assert.deepEqual(ids("-완료 2026-12-10"), ["c"]);
  assert.deepEqual(ids("\"회의록\""), ["b"]);
  assert.deepEqual(ids("\"INSURANCE\""), ["e"]);
  assert.deepEqual(ids(""), ["a", "b", "c", "d", "e"]);
});

test("date conditions", () => {
  assert.deepEqual(ids("내일"), ["b", "c"]);
  assert.deepEqual(ids("이번주"), ["b", "c"]);
  assert.deepEqual(ids("다음주"), ["a"]);
  assert.deepEqual(ids("이번달"), ["a", "b", "c"]);
  assert.deepEqual(ids("다음달"), ["e"]);
  assert.deepEqual(ids("2027-01"), ["e"]);
  assert.deepEqual(ids("2026-12-15..2027-01"), ["a", "e"]);
  assert.deepEqual(ids("여행 -이번달"), ["e"]);
  assert.deepEqual(ids("#내일"), []);
});

test("parseQuery ignores empty pieces", () => {
  assert.deepEqual(parseQuery("  # -  \"\" |  ", ctx), []);
  assert.deepEqual(parseQuery("-\"초안\"", ctx), [{ negate: true, condition: { type: "text", text: "초안" } }]);
});

test("tags with spaces, and chip tokens", () => {
  const spaced = [{ body: "", tags: ["claude code", "cursor"] }, { body: "claude code tips", tags: ["claude"] }];
  assert.equal(searchNotes(spaced, "#\"Claude Code\"", ctx).length, 1);
  assert.equal(searchNotes(spaced, "-#\"claude code\"", ctx).length, 1);
  assert.equal(searchNotes(spaced, "\"claude code\"", ctx).length, 2); // text search sees the body too

  assert.equal(tagQueryToken("claude"), "#claude");
  assert.equal(tagQueryToken("오늘"), "#오늘");
  assert.equal(tagQueryToken("claude code"), "#\"claude code\"");
  assert.equal(tagQueryToken("api & mcp"), "#\"api & mcp\"");
  for (const key of ["claude", "claude code", "오늘", "a|b", "-x"]) {
    const terms = parseQuery(tagQueryToken(key), ctx);
    assert.deepEqual(terms, [{ negate: false, condition: { type: "tags", anyOf: [key] } }], key);
  }

  assert.equal(toggleQueryToken("", "#claude"), "#claude");
  assert.equal(toggleQueryToken("#claude", "#\"claude code\""), "#claude #\"claude code\"");
  assert.equal(toggleQueryToken("#claude #\"claude code\"", "#\"claude code\""), "#claude");
  assert.equal(toggleQueryToken("  #claude  ", "#claude"), "");
  assert.equal(hasQueryToken("2026-11 #v0", "2026-11"), true);
  assert.equal(hasQueryToken("#claude", "claude"), false);
});

test("all-day items come before timed items on the same day", () => {
  const agenda = buildAgenda([
    { id: "t", tags: ["2026-12-10 08:00"] },
    { id: "d", tags: ["2026-12-10"] },
  ]);
  assert.deepEqual(agenda[0].items.map((item) => item.note.id), ["d", "t"]);
});

test("agenda groups by day, all-day first, then by time", () => {
  const agenda = buildAgenda(notes);
  assert.deepEqual(agenda.map((day) => day.date), ["2026-12-10", "2026-12-20", "2027-01-05"]);
  assert.deepEqual(agenda[0].items.map((item) => [item.note.id, item.time]), [["c", "09:00"], ["b", "15:00"]]);
  const december = buildAgenda(notes, { from: "2026-12-01", to: "2026-12-31" });
  assert.equal(december.length, 2);
});
