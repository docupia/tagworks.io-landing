"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { FEED_SIZE, mergeActivity, type ActivityApp, type ActivityItem } from "@/lib/activity";
import { LOCALE_TAGS, text, type Locale } from "@/lib/i18n";
import { noteTitle } from "@/lib/notes/format";
import { getSyncState, isStorageAvailable, loadRecentNotes } from "@/lib/notes/store";
import styles from "@/app/account/account.module.css";

export type FeedAppStyle = { name: string; from: string; to: string; mark: string };

function href(item: ActivityItem) {
  if (item.app === "hosting") return `/hosting/pages/${encodeURIComponent(item.itemId)}/analytics`;
  if (item.app === "notes") return "/notes";
  return "/bambooecho";
}

/**
 * My space feed: the account's newest items (read on the server from activity_items)
 * merged with the newest notes kept on this device, newest first, 20 at most.
 * Local notes are skipped when this device syncs Notes with another account.
 */
export function ActivityFeed({ initial, userId, locale, apps }: {
  initial: ActivityItem[] | null;
  userId: string;
  locale: Locale;
  apps: Record<ActivityApp, FeedAppStyle>;
}) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const [items, setItems] = useState<ActivityItem[]>(initial ?? []);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      let local: ActivityItem[] = [];
      try {
        if (isStorageAvailable()) {
          const sync = await getSyncState();
          if (!sync.owner || sync.owner === userId) {
            local = (await loadRecentNotes(FEED_SIZE)).map((note) => ({
              app: "notes" as const,
              itemId: note.id,
              kind: "note",
              title: note.body,
              occurredAt: new Date(note.updatedAt).toISOString(),
            }));
          }
        }
      } catch {
        // No local notes on this device (private mode, storage blocked): show the account's items.
      }
      if (active) {
        setItems(mergeActivity([initial ?? [], local]));
        setReady(true);
      }
    })();
    return () => { active = false; };
  }, [initial, userId]);

  const when = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "medium", timeStyle: "short" });
  const kindLabel = (item: ActivityItem) =>
    item.app === "hosting"
      ? item.kind === "published" ? tx("Live", "게시 중") : tx("Private", "비공개")
      : item.app === "notes" ? tx("Note", "메모") : "";

  if (!items.length) {
    return ready || initial ? (
      <p className={styles.feedEmpty}>{tx("Nothing yet. What you make in Hosting and Notes shows up here, newest first.", "아직 만든 콘텐츠가 없어요. Hosting과 Notes에서 만든 것이 최신순으로 여기에 모여요.")}</p>
    ) : null;
  }

  return (
    <ol className={styles.feed} aria-busy={!ready}>
      {items.map((item) => {
        const app = apps[item.app];
        const title = item.app === "notes" ? noteTitle(item.title, 80) : item.title;
        return (
          <li key={`${item.app}:${item.itemId}`}>
            <Link prefetch={false} className={styles.feedItem} href={href(item)}>
              <span className={styles.appIcon} style={{ "--from": app.from, "--to": app.to } as CSSProperties} aria-hidden="true">{app.mark}</span>
              <span className={styles.feedBody}>
                <strong>{title || tx("Untitled", "제목 없음")}</strong>
                <span className={styles.feedMeta}>
                  {app.name} · {kindLabel(item)}
                  {/* Times are written in the browser, in the viewer's own time zone. */}
                  {ready ? <> · <time dateTime={item.occurredAt}>{when.format(new Date(item.occurredAt))}</time></> : null}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
