import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import Link from "next/link";
import grid from "@/components/site/card-grid.module.css";
import { NextWorkCard, WorkCard, workKindLabel } from "@/components/site/work-card";
import { tagKey } from "@/lib/blog-pillars";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { filterWorks, isWorkKind, LABS_STATUS_ORDER, sortWorks, WORK_KINDS, WORKS, type WorkStatus, workTags } from "@/lib/works";
import home from "../brand-home.module.css";
import styles from "./labs.module.css";
import { OG_IMAGES } from "@/lib/seo";

type SearchParams = Promise<{ kind?: string | string[]; tag?: string | string[] }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Labs — apps and experiments | TagWorks", "랩스 | TagWorks");
  const description = tx(
    "Apps and tools I have built and run: TagWorks Hosting and TagWorks Notes, with why each was made.",
    "직접 만들어 운영하는 앱과 도구. TagWorks Hosting과 TagWorks Notes, 그리고 각각을 만든 이유.",
  );
  const params = await searchParams;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://tagworks.io/labs" },
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: "https://tagworks.io/labs", title, description },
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
  return qs ? `/labs?${qs}` : "/labs";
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
  // Unfiltered, Labs is grouped by status so betas, experiments and works in progress each stand out
  // (2026-12-16). The cards and their /labs/<slug> pages are the same as before.
  const groupCopy: Record<WorkStatus, { title: string; lead: string }> = {
    beta: { title: tx("Beta", "베타"), lead: tx("Usable now, still changing.", "지금 쓸 수 있지만 아직 바뀌고 있어요.") },
    experiment: { title: tx("Experiments", "실험"), lead: tx("Try-outs, put out early to see how they get used.", "어떻게 쓰이는지 보려고 먼저 내놓은 시도예요.") },
    live: { title: tx("Released", "정식 운영"), lead: tx("Running for real users.", "실제 사용자를 위해 운영 중이에요.") },
  };
  const groups = LABS_STATUS_ORDER.map((status) => ({ status, works: all.filter((work) => work.status === status) }))
    .filter((group) => group.works.length);
  const renderGroup = ({ status, works }: (typeof groups)[number]) => (
    <section key={status} className={styles.group} aria-labelledby={`labs-${status}`}>
      <h2 id={`labs-${status}`} className={styles.groupTitle}>{groupCopy[status].title}</h2>
      <p className={styles.groupLead}>{groupCopy[status].lead}</p>
      <ul className={grid.grid}>
        {works.map((work) => <li key={work.slug}><WorkCard work={work} locale={locale} headingLevel={3} /></li>)}
      </ul>
    </section>
  );

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Labs", "랩스") }]}
            title={tx("Apps and experiments", "앱과 실험")}
            lead={tx(
              "Apps, tools and experiments made to cut out a little inefficiency. I planned, built and run each one myself; open one to see why it was made and what it does.",
              "비효율을 조금씩 줄이려고 만든 앱과 도구, 실험이에요. 모두 기획부터 개발, 운영까지 직접 하고 있어요. 하나씩 열어 보면 왜 만들었는지, 무엇을 하는지 볼 수 있어요.",
            )} />

          <nav className={styles.filters} aria-label={tx("Filter Labs", "랩스 필터")}>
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
              <Link prefetch={false} href="/labs">{tx("Show all", "전체 보기")}</Link>
            </p>
          ) : null}
          {filtered ? (
            <ul className={grid.grid}>
              {shown.map((work) => <li key={work.slug}><WorkCard work={work} locale={locale} headingLevel={2} /></li>)}
            </ul>
          ) : (
            <>
              {groups.filter((group) => group.status !== "live").map(renderGroup)}
              {/* Works in progress sit between the betas and experiments and the released works. */}
              <section className={styles.group} aria-labelledby="labs-next">
                <h2 id="labs-next" className={styles.groupTitle}>{tx("In development", "개발 중")}</h2>
                <p className={styles.groupLead}>{tx("What I'm building next. It shows up on the blog first.", "다음에 내놓을 것들이에요. 블로그에 먼저 올라와요.")}</p>
                <ul className={grid.grid}><li><NextWorkCard locale={locale} headingLevel={3} /></li></ul>
              </section>
              {groups.filter((group) => group.status === "live").map(renderGroup)}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
