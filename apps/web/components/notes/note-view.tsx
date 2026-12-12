import type React from "react";
import { findInlineTags, formatAmount, readStoredTag, type Tag } from "@/lib/tags";
import { formatDateTag } from "@/lib/notes/format";
import styles from "@/app/notes/notes.module.css";

// A note shown outside the notes app (/n/<slug>, /search): the text with its #tags
// written like the app's chips. Rendered on the server, so dates are shown as dates,
// never as "today" or "tomorrow" (no "today" is assumed).
const NO_TODAY = { today: "1970-01-01" };

export function describeNoteTag(tag: Tag, localeTag: string): string {
  if (tag.kind === "date") return formatDateTag(tag, localeTag, NO_TODAY.today);
  if (tag.kind === "amount") return formatAmount(tag, localeTag);
  if (tag.kind === "person" || tag.kind === "place") return tag.label;
  return `#${tag.label}`;
}

function chipClass(tag: Tag) {
  switch (tag.kind) {
    case "date": return `${styles.chip} ${styles.dateChip}`;
    case "amount": return `${styles.chip} ${styles.amountChip}`;
    case "person": return `${styles.chip} ${styles.personChip}`;
    case "place": return `${styles.chip} ${styles.placeChip}`;
    default: return styles.chip;
  }
}

export function NoteText({ body, localeTag }: { body: string; localeTag: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const item of findInlineTags(body, NO_TODAY)) {
    if (item.start > last) parts.push(body.slice(last, item.start));
    const kind = item.tag.kind;
    parts.push(
      <mark key={item.start} className={`${styles.inlineMark}${kind === "amount" ? ` ${styles.inlineAmount}` : kind === "person" ? ` ${styles.inlinePerson}` : kind === "place" ? ` ${styles.inlinePlace}` : ""}`}>
        {describeNoteTag(item.tag, localeTag)}
      </mark>,
    );
    last = item.end;
  }
  if (last < body.length) parts.push(body.slice(last));
  return <>{parts}</>;
}

export function NoteChips({ tags, localeTag, linkTags = false }: { tags: readonly string[]; localeTag: string; linkTags?: boolean }) {
  if (!tags.length) return null;
  return (
    <ul className={styles.chips}>
      {tags.map((key) => {
        const tag = readStoredTag(key);
        const label = describeNoteTag(tag, localeTag);
        return (
          <li key={key}>
            {linkTags && tag.kind === "plain"
              ? <a className={chipClass(tag)} href={`/search?q=${encodeURIComponent(`#${tag.label}`)}`}>{label}</a>
              : <span className={chipClass(tag)}>{label}</span>}
          </li>
        );
      })}
    </ul>
  );
}
