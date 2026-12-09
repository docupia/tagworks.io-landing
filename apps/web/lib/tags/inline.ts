// Tags written inside the text of a note.
//
//   #여행          → plain tag "여행" (same as typing "#여행" in the tag box)
//   #12000원       → amount (exact formats keep their kind, like "#2026-12-10")
//   #[제주 여행]    → plain tag with a space
//   #[내일 3시]     → date tag; on save the text becomes #[2026-12-10 15:00]
//   #[12,000원]    → amount
//
// A "#" starts a tag only at the beginning of the text or after a space or an
// opening bracket/quote, so URL fragments (a.com/#top), "C#", "##" headings,
// numbers (#1) and colour codes (#2563eb, #fff0) are left alone.

import { classifyTag, type Tag, type TagContext } from "./recognize";

const INLINE = /(^|[\s(（[{「『"'“‘,，、·])#(?:\[([^\]\n]{1,50})\]|([\p{L}\p{N}_][\p{L}\p{N}_\-]*))/gu;

export interface InlineTagMatch {
  /** Index of the "#". */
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
    const start = (match.index ?? 0) + match[1].length;
    const end = (match.index ?? 0) + match[0].length;
    if (match[2] !== undefined) {
      const tag = classifyTag(match[2], context);
      if (tag) found.push({ start, end, bracket: true, text: match[2], tag });
      continue;
    }
    const word = match[3].replace(/[-_]+$/, "");
    if (!word || ignoredWord(word)) continue;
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
