import type { Metadata } from "next";
import Link from "next/link";
import { NoteChips, NoteText } from "@/components/notes/note-view";
import { PageHeader } from "@/components/site/page-header";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { noteTitle } from "@/lib/notes/format";
import { publicNotePath } from "@/lib/notes/public";
import { fill } from "@/lib/plans";
import { SEARCH_LIMIT, SEARCH_TERM_MAX, searchPublicNotes, searchPublicPages } from "@/lib/public-search";
import home from "../brand-home.module.css";
import blog from "../blog/blog.module.css";
import notes from "../notes/notes.module.css";
import styles from "./search.module.css";

// What people made public in TagWorks apps: notes (by tag; text optional) and
// published Hosting pages (by title and description). Newest 10 of each.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search · TagWorks",
  description: "Search public notes and pages made with TagWorks.",
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ q?: string | string[]; body?: string | string[] }> };

/** A note's text after its first line (the title), shortened for the result list. */
const rest = (body: string) => body.trimStart().replace(/^[^\n]*\n?/, "").trim().slice(0, 400);

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const term = one(params.q).trim().slice(0, SEARCH_TERM_MAX);
  const includeBody = one(params.body) === "1";
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const localeTag = LOCALE_TAGS[locale];
  const date = new Intl.DateTimeFormat(localeTag, { dateStyle: "medium", timeZone: "UTC" });

  const [noteHits, pageHits] = await Promise.all([
    searchPublicNotes(term, includeBody).catch(() => null),
    searchPublicPages(term).catch(() => null),
  ]);
  const unavailable = <p className={styles.notice} role="alert">{tx("Search is unavailable right now. Please try again shortly.", "지금은 검색할 수 없어요. 잠시 후 다시 시도해 주세요.")}</p>;
  const host = (url: string) => { try { return new URL(url).host; } catch { return url; } };

  return (
    <div className={home.page}>
      <main id="main" className={blog.blog}>
        <div className={blog.wrap}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Search", "검색") }]}
            title={tx("Search", "검색")}
            lead={tx("Notes and pages people made public with TagWorks apps.", "TagWorks 앱에서 공개된 메모와 페이지를 찾아보세요.")} />

          <form className={styles.form} action="/search" method="get" role="search">
            <label className={styles.visuallyHidden} htmlFor="search-q">{tx("Search term", "검색어")}</label>
            <input id="search-q" className={styles.input} type="search" name="q" defaultValue={term} maxLength={SEARCH_TERM_MAX}
              placeholder={tx("#tag, or words in a page title", "#태그 또는 페이지 제목의 단어")} autoComplete="off" />
            <button className={styles.button} type="submit">{tx("Search", "검색")}</button>
            <label className={styles.option}>
              <input type="checkbox" name="body" value="1" defaultChecked={includeBody} />
              {tx("Also search note text", "메모 본문도 검색")}
            </label>
          </form>
          <p className={styles.hint}>
            {includeBody
              ? tx("Notes are matched by tag and text, pages by title and description. The newest 10 of each are shown.", "메모는 태그와 본문으로, 페이지는 제목과 설명으로 찾아요. 각각 최신 10개까지 보여요.")
              : tx("Notes are matched by tag, pages by title and description. The newest 10 of each are shown.", "메모는 태그로, 페이지는 제목과 설명으로 찾아요. 각각 최신 10개까지 보여요.")}
          </p>

          <section className={styles.section} aria-labelledby="notes-title">
            <h2 id="notes-title">{tx("Notes", "메모")} {noteHits ? <span className={styles.count}>{noteHits.length}{noteHits.length === SEARCH_LIMIT ? "+" : ""}</span> : null}</h2>
            {!noteHits ? unavailable : noteHits.length === 0 ? (
              <p className={styles.empty}>{term ? fill(tx("No public notes match “{term}”.", "“{term}”에 맞는 공개 메모가 없어요."), { term }) : tx("No public notes yet.", "아직 공개된 메모가 없어요.")}</p>
            ) : (
              <ul className={styles.list}>
                {noteHits.map((hit) => (
                  <li key={hit.slug} className={styles.item}>
                    <Link prefetch={false} className={styles.title} href={publicNotePath(hit.slug)}>{noteTitle(hit.body, 80) || tx("Untitled", "제목 없음")}</Link>
                    {/* The first line is the title above; the snippet is what follows. */}
                    {rest(hit.body) ? <p className={`${notes.noteBody} ${styles.snippet}`}><NoteText body={rest(hit.body)} localeTag={localeTag} /></p> : null}
                    <NoteChips tags={hit.tags} localeTag={localeTag} linkTags />
                    <p className={styles.meta}>TagWorks Notes · {date.format(new Date(hit.publishedAt))}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="pages-title">
            <h2 id="pages-title">{tx("Hosting pages", "Hosting 페이지")} {pageHits ? <span className={styles.count}>{pageHits.length}{pageHits.length === SEARCH_LIMIT ? "+" : ""}</span> : null}</h2>
            {!pageHits ? unavailable : pageHits.length === 0 ? (
              <p className={styles.empty}>{term ? fill(tx("No pages match “{term}”.", "“{term}”에 맞는 페이지가 없어요."), { term }) : tx("No pages yet.", "아직 공개된 페이지가 없어요.")}</p>
            ) : (
              <ul className={styles.list}>
                {pageHits.map((hit) => (
                  <li key={hit.url} className={styles.item}>
                    <a className={styles.title} href={hit.url} target="_blank" rel="noopener noreferrer">{hit.title} ↗</a>
                    {hit.description ? <p className={styles.snippet}>{hit.description}</p> : null}
                    <p className={styles.meta}>{host(hit.url)}{hit.publishedAt ? ` · ${date.format(new Date(hit.publishedAt))}` : ""}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
