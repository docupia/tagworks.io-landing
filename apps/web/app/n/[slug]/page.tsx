import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NoteChips, NoteText } from "@/components/notes/note-view";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { noteTitle } from "@/lib/notes/format";
import { fill } from "@/lib/plans";
import { getPublicNote } from "@/lib/public-search";
import notes from "@/app/notes/notes.module.css";
import styles from "../public-note.module.css";
import { OG_IMAGES, SITE_ORIGIN } from "@/lib/seo";

// A note its writer made public in TagWorks Notes. Opens without logging in;
// making the note private (or deleting it) closes this page at once.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const load = cache((slug: string) => getPublicNote(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const note = await load(slug).catch(() => null);
  if (!note) return { title: "TagWorks Notes", robots: { index: false } };
  const title = noteTitle(note.body, 70) || "TagWorks Notes";
  return {
    title: `${title} · TagWorks Notes`,
    description: note.body.replace(/\s+/g, " ").slice(0, 160),
    alternates: { canonical: `${SITE_ORIGIN}/n/${slug}` },
    openGraph: { title, type: "article", siteName: "TagWorks", images: OG_IMAGES },
  };
}

export default async function PublicNotePage({ params }: Props) {
  const { slug } = await params;
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const note = await load(slug);
  if (!note) notFound();
  const localeTag = LOCALE_TAGS[locale];
  const date = new Intl.DateTimeFormat(localeTag, { dateStyle: "long", timeZone: "UTC" });
  const edited = note.updatedAt.slice(0, 10) !== note.publishedAt.slice(0, 10);

  return (
    <main className={styles.page}>
      <article className={styles.card}>
        {note.body ? <p className={`${notes.noteBody} ${styles.body}`}><NoteText body={note.body} localeTag={localeTag} /></p> : null}
        <NoteChips tags={note.tags} localeTag={localeTag} linkTags />
        <p className={styles.meta}>
          {fill(tx("Shared {date}", "{date} 공개"), { date: date.format(new Date(note.publishedAt)) })}
          {edited ? ` · ${fill(tx("updated {date}", "{date} 수정"), { date: date.format(new Date(note.updatedAt)) })}` : ""}
        </p>
      </article>
      <p className={styles.footer}>
        {tx("Written in TagWorks Notes.", "TagWorks Notes로 쓴 메모예요.")}{" "}
        <Link prefetch={false} href="/labs/notes">{tx("Write your own notes →", "나도 메모 써 보기 →")}</Link>
        {" · "}
        <Link prefetch={false} href="/search">{tx("Search TagWorks", "TagWorks 검색")}</Link>
      </p>
    </main>
  );
}
