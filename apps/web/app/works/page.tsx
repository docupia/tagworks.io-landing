import type { Metadata } from "next";
import Link from "next/link";
import grid from "@/components/site/card-grid.module.css";
import { NextWorkCard, WorkCard, workKindLabel } from "@/components/site/work-card";
import { tagKey } from "@/lib/blog-pillars";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { filterWorks, isWorkKind, sortWorks, WORK_KINDS, WORKS, workTags } from "@/lib/works";
import home from "../brand-home.module.css";
import styles from "./works.module.css";

type SearchParams = Promise<{ kind?: string | string[]; tag?: string | string[] }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Works — what I have made | TagWorks", "만든 것 | TagWorks");
  const description = tx(
    "Apps and tools I have built and run: TagWorks Hosting and TagWorks Notes, with why each was made.",
    "직접 만들어 운영하는 앱과 도구. TagWorks Hosting과 TagWorks Notes, 그리고 각각을 만든 이유.",
  );
  const params = await searchParams;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://tagworks.io/works" },
    openGraph: { type: "website", siteName: "TagWorks", url: "https://tagworks.io/works", title, description },
    // Filtered views are the same list again.
    ...(params.kind || params.tag ? { robots: { index: false, follow: true } } : {}),
  };
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.slice(0, 60);

function worksHref(kind: string | undefined, tag: string | undefined) {
  const query = new URLSearchParams();
  if (kind) query.set("kind", kind);
  if (tag) query.set("tag", tag);
  const qs = query.toString();
  return qs ? `/works?${qs}` : "/works";
}

export default async function WorksPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const params = await searchParams;
  const kind = isWorkKind(one(params.kind)) ? one(params.kind) : undefined;
  const tag = one(params.tag)?.trim() || undefined;
  const tagActive = tag ? tagKey(tag) : null;
  const all = sortWorks(WORKS);
  const shown = filterWorks(all, { kind, tag });
  const filtered = Boolean(kind || tag);
  const kinds = WORK_KINDS.filter((value) => all.some((work) => work.kind === value));
  const chip = (active: boolean) => `${styles.chip}${active ? ` ${styles.chipActive}` : ""}`;

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <p className={home.eyebrow}>{tx("Works", "만든 것")}</p>
          <h1>{tx("What I have made so far", "지금까지 만든 것")}</h1>
          <p className={home.lead}>
            {tx(
              "Apps, tools and experiments made to cut out a little inefficiency. I planned, built and run each one myself; open one to see why it was made and what it does.",
              "비효율을 조금씩 줄이려고 만든 앱과 도구, 실험이에요. 모두 기획부터 개발, 운영까지 직접 하고 있어요. 하나씩 열어 보면 왜 만들었는지, 무엇을 하는지 볼 수 있어요.",
            )}
          </p>

          <nav className={styles.filters} aria-label={tx("Filter works", "만든 것 필터")}>
            <div className={styles.chipRow}>
              <Link prefetch={false} className={chip(!kind)} aria-current={!kind ? "true" : undefined} href={worksHref(undefined, tag)}>
                {tx("All", "전체")} <span className={styles.chipCount}>{all.length}</span>
              </Link>
              {kinds.map((value) => (
                <Link prefetch={false} key={value} className={chip(kind === value)} aria-current={kind === value ? "true" : undefined}
                  href={worksHref(kind === value ? undefined : value, tag)}>
                  {workKindLabel(locale, value)} <span className={styles.chipCount}>{all.filter((work) => work.kind === value).length}</span>
                </Link>
              ))}
            </div>
            <div className={styles.chipRow} lang="ko">
              {workTags(all).map((entry) => {
                const active = tagActive === entry.key;
                return (
                  <Link prefetch={false} key={entry.key} className={chip(active)} aria-current={active ? "true" : undefined}
                    href={worksHref(kind, active ? undefined : entry.label)}>
                    #{entry.label} <span className={styles.chipCount}>{entry.count}</span>
                  </Link>
                );
              })}
            </div>
          </nav>

          {filtered && !shown.length ? (
            <p className={styles.empty}>
              {tx("Nothing matches this filter yet.", "이 조건에 맞는 것이 아직 없어요.")}{" "}
              <Link prefetch={false} href="/works">{tx("Show all", "전체 보기")}</Link>
            </p>
          ) : null}
          <ul className={grid.grid}>
            {shown.map((work) => <li key={work.slug}><WorkCard work={work} locale={locale} headingLevel={2} /></li>)}
            {filtered ? null : <li><NextWorkCard locale={locale} headingLevel={2} /></li>}
          </ul>
        </section>
      </main>
    </div>
  );
}
