import assert from "node:assert/strict";
import test from "node:test";
import {
  amountKey, classifyTag, findInlineTags, formatAmount, inlineTagKeys, parseAmount, pinInlineDates, readAmountKey,
  readStoredTag, searchNotes, sumAmounts,
} from "../lib/tags";
import { boxTags, createNote, updateNote, withInlineTags } from "../lib/notes/model";

const ctx = { today: "2026-12-09" };
const key = (input: string) => {
  const amount = parseAmount(input);
  return amount ? amountKey(amount) : null;
};

test("amounts in Korean won", () => {
  assert.equal(key("12,000원"), "KRW 12000");
  assert.equal(key("12000원"), "KRW 12000");
  assert.equal(key("₩45,000"), "KRW 45000");
  assert.equal(key("￦ 45000"), "KRW 45000");
  assert.equal(key("4만 5천원"), "KRW 45000");
  assert.equal(key("4만5천원"), "KRW 45000");
  assert.equal(key("4.5만원"), "KRW 45000");
  assert.equal(key("3천원"), "KRW 3000");
  assert.equal(key("1억 2천만원"), "KRW 120000000");
  assert.equal(key("KRW 9900"), "KRW 9900");
  assert.equal(key("12.5원"), null); // no fractions of a won
  assert.equal(key("12,00원"), null); // badly placed comma
  assert.equal(key("5천만"), null);   // no currency
});

test("amounts in other currencies", () => {
  assert.equal(key("$12.50"), "USD 12.50");
  assert.equal(key("$12.5"), "USD 12.50");
  assert.equal(key("$1,200"), "USD 1200.00");
  assert.equal(key("10달러"), "USD 10.00");
  assert.equal(key("12.99 usd"), "USD 12.99");
  assert.equal(key("€9"), "EUR 9.00");
  assert.equal(key("9.90 euros"), "EUR 9.90");
  assert.equal(key("¥1500"), "JPY 1500");
  assert.equal(key("1500엔"), "JPY 1500");
  assert.equal(key("£3.20"), "GBP 3.20");
  assert.equal(key("30위안"), "CNY 30.00");
  assert.equal(key("$12.345"), null);
  assert.equal(key("$0"), null);
});

test("not amounts: plain words and dates stay what they were", () => {
  for (const input of ["원", "100", "v0", "2026-12-10", "내일 3시", "원두", "1일1커밋", "$", "만원의 행복"]) {
    assert.equal(parseAmount(input), null, input);
  }
  assert.equal(classifyTag("내일 3시", ctx)?.kind, "date");
  assert.equal(classifyTag("만원의 행복", ctx)?.kind, "plain");
});

test("amount tags: classify, store, read back, format", () => {
  const tag = classifyTag("12,000원", ctx);
  assert.deepEqual(tag, { kind: "amount", key: "KRW 12000", label: "KRW 12000", currency: "KRW", minor: 12000 });
  assert.equal(classifyTag("#₩45,000", ctx)?.kind, "amount"); // an exact format keeps its kind after "#"
  assert.equal(readStoredTag("USD 12.50").kind, "amount");
  assert.equal(readStoredTag("usd 12.50").kind, "plain");
  assert.equal(readAmountKey("USD 12.5"), null);
  assert.equal(formatAmount({ currency: "KRW", minor: 45000 }, "ko-KR"), "₩45,000");
  assert.equal(formatAmount({ currency: "USD", minor: 1250 }, "en-US"), "$12.50");
  assert.equal(formatAmount({ currency: "EUR", minor: 990 }, "de-DE"), "9,90\u00a0€");
});

test("sumAmounts totals per currency", () => {
  const result = sumAmounts([
    { tags: ["KRW 12000", "점심"] },
    { tags: ["KRW 33000", "USD 4.50"] },
    { tags: ["여행"] },
    { tags: ["USD 10.00"] },
  ]);
  assert.deepEqual(result, { totals: [{ currency: "KRW", minor: 45000 }, { currency: "USD", minor: 1450 }], notes: 3 });
});

test("inline tags: what counts", () => {
  const body = [
    "#여행 계획 — 제주 #[제주 여행] (#숙소)",
    "점심 #12000원, 커피 #[4,500원]",
    "회의 #[내일 3시] 준비 · #2026-12-24",
    "안 되는 것: https://a.com/#top C# ## 제목 #1 #2563eb #fff0 #",
    "#bad-word- 끝",
  ].join("\n");
  const found = findInlineTags(body, ctx).map((item) => item.tag.key);
  assert.deepEqual(found, ["여행", "제주 여행", "숙소", "KRW 12000", "KRW 4500", "2026-12-10 15:00", "2026-12-24", "bad-word"]);
  assert.deepEqual(inlineTagKeys("#여행 #여행 #Travel #travel", ctx), ["여행", "travel"]);
  assert.deepEqual(inlineTagKeys("#오늘 할 일", ctx), ["오늘"]); // a bare word is literal, like the tag box
});

test("relative dates in the text are pinned when saved", () => {
  assert.equal(pinInlineDates("회의 #[내일 3시] 준비, #[12,000원], #[2026.12.24]", ctx), "회의 #[2026-12-10 15:00] 준비, #[12,000원], #[2026.12.24]");
  assert.equal(pinInlineDates("그대로 #[제주 여행]", ctx), "그대로 #[제주 여행]");
});

test("saving and editing: text tags join the tag box and leave with the text", () => {
  const draft = withInlineTags({ body: "점심 #[12,000원] 회의 #[내일 3시] #팀", tags: ["업무", "팀"] }, ctx);
  assert.equal(draft.body, "점심 #[12,000원] 회의 #[2026-12-10 15:00] #팀");
  assert.deepEqual(draft.tags, ["업무", "팀", "KRW 12000", "2026-12-10 15:00"]);
  const note = createNote(draft, "n1", new Date("2026-12-09T00:00:00Z"))!;

  // A week later the pinned date still reads the same, so the tag box shows only typed tags.
  const later = { today: "2026-12-16" };
  assert.deepEqual(boxTags(note, later), ["업무"]);

  // Removing "#[12,000원]" from the text removes the amount tag.
  const edited = updateNote(note, withInlineTags({ body: "점심 회의 #[2026-12-10 15:00] #팀", tags: boxTags(note, later) }, later))!;
  assert.deepEqual(edited.tags, ["업무", "2026-12-10 15:00", "팀"]);
  assert.equal(searchNotes([edited], "#팀 2026-12-10", later).length, 1);
});

test("note titles drop date markers and unwrap bracket tags", async () => {
  const { noteTitle } = await import("../lib/notes/format");
  assert.equal(noteTitle("팀 점심 #회식 #[2026-12-10 12:30]\n커피 #[$4.50]"), "팀 점심 #회식");
  assert.equal(noteTitle("\n  #[제주 여행] 준비 #[12,000원]"), "제주 여행 준비 12,000원");
  assert.equal(noteTitle("#[2026-12-10]"), "");
});
