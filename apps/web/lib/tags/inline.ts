// Tags written inside the text of a note.
//
//   #여행          → plain tag "여행" (same as typing "#여행" in the tag box)
//   #12000원       → amount (exact formats keep their kind, like "#2026-12-10")
//   #[제주 여행]    → plain tag with a space
//   #[내일 3시]     → date tag; on save the text becomes #[2026-12-10 15:00]
//   #[12,000원]    → amount
//   @민수, @[김 민수] → person
//   📍강남역, 📍[강남역 2번 출구] → place
//
// "#" and "@" start a tag only at the beginning of the text or after a space
// or an opening bracket/quote, so URL fragments (a.com/#top), "C#", "##"
// headings, numbers (#1), colour codes (#2563eb, #fff0) and e-mail addresses
// (me@example.com) are left alone. A person name starts with a letter (@3pm is
// not a person). "📍" is unambiguous and may follow any character.

import { classifyTag, personTag, placeTag, type Tag, type TagContext } from "./recognize";

const OPEN = `(^|[\\s(（[{「『"'“‘,，、·])`;
const INLINE = new RegExp(
  `${OPEN}([#@])(?:\\[([^\\]\\n]{1,50})\\]|([\\p{L}\\p{N}_][\\p{L}\\p{N}_\\-.]*))`
  + `|📍(?:\\[([^\\]\\n]{1,48})\\]|([\\p{L}\\p{N}_][\\p{L}\\p{N}_\\-]*))`,
  "gu",
);

export interface InlineTagMatch {
  /** Index of the marker ("#", "@" or "📍"). */
  start: number;
  end: number;
  bracket: boolean;
  text: string;
  tag: Tag;
}

function ignoredWord(word: string): boolean {
  return /^\d+$/.test(word)
    || /^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(word)
    || (/^[0-9a-f]{3,4}$/i.test(word) && /\d/.test(word));
}

export function findInlineTags(body: string, context: TagContext): InlineTagMatch[] {
  const found: InlineTagMatch[] = [];
  for (const match of body.normalize("NFC").matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (match[1] === undefined) {
      // 📍 place
      const bracket = match[5] !== undefined;
      const name = bracket ? match[5] : match[6].replace(/[-_]+$/, "");
      const tag = placeTag(name);
      const length = bracket ? match[0].length : "📍".length + name.length;
      if (tag) found.push({ start: index, end: index + length, bracket, text: name, tag });
      continue;
    }
    const start = index + match[1].length;
    const marker = match[2];
    if (match[3] !== undefined) {
      const tag = marker === "@" ? personTag(match[3]) : classifyTag(match[3], context);
      if (tag) found.push({ start, end: index + match[0].length, bracket: true, text: match[3], tag });
      continue;
    }
    // "@kim.lee" keeps inner dots; a "#" tag ends at a dot ("#여행." → 여행). Trailing - _ . are dropped.
    const word = (marker === "@" ? match[4] : match[4].split(".")[0]).replace(/[-_.]+$/, "");
    if (!word) continue;
    if (marker === "@") {
      if (!/^\p{L}/u.test(word)) continue;
      const tag = personTag(word);
      if (tag) found.push({ start, end: start + 1 + word.length, bracket: false, text: word, tag });
      continue;
    }
    if (ignoredWord(word)) continue;
    const tag = classifyTag(`#${word}`, context);
    if (tag) found.push({ start, end: start + 1 + word.length, bracket: false, text: word, tag });
  }
  return found;
}

/** Unique tag keys written in the text, in order. */
export function inlineTagKeys(body: string, context: TagContext): string[] {
  return [...new Set(findInlineTags(body, context).map((item) => item.tag.key))];
}

/**
 * Pins relative dates in the text to the day they were written:
 * "#[내일 3시]" → "#[2026-12-10 15:00]". Everything else is left as typed.
 */
export function pinInlineDates(body: string, context: TagContext): string {
  const text = body.normalize("NFC");
  let result = "";
  let last = 0;
  for (const item of findInlineTags(text, context)) {
    if (!item.bracket || item.tag.kind !== "date" || !item.tag.converted) continue;
    result += `${text.slice(last, item.start)}#[${item.tag.key}]`;
    last = item.end;
  }
  return result + text.slice(last);
}
