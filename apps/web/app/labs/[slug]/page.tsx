import { HostingOverview } from "@/components/hosting/hosting-overview";
import { getCurrentUser } from "@/lib/current-user";
import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BLOG_POSTS, postLang, postWork } from "@/lib/blog-posts";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill } from "@/lib/plans";
import type { CSSProperties } from "react";
import { workKindLabel, workStatusLabel } from "@/components/site/work-card";
import { getWork, WORKS } from "@/lib/works";
import home from "../../brand-home.module.css";
import styles from "../labs.module.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return WORKS.map((work) => ({ slug: work.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const work = getWork((await params).slug);
  if (!work) return {};
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const url = `https://tagworks.io/labs/${work.slug}`;
  const title = `${work.name} | TagWorks`;
  const description = tx(...work.summary);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "TagWorks", url, title, description },
  };
}

export default async function WorkPage({ params }: Props) {
  const work = getWork((await params).slug);
  if (!work) notFound();
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const user = work.slug === "hosting" ? await getCurrentUser().catch(() => null) : null;
  const month = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { year: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${work.started}-01T00:00:00Z`));
  const posts = BLOG_POSTS.filter((post) => postWork(post) === work.slug)
    .sort((a, b) => (a.published < b.published ? 1 : a.published > b.published ? -1 : 0));

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Labs", "랩스"), href: "/labs" }, { label: work.name }]}
            title={work.name} lead={tx(...work.summary)} />
          <p className={styles.facts}>
            <span className={`${home.status}${work.status === "live" ? ` ${home.live}` : ""}`}>{workStatusLabel(locale, work.status)}</span>
            <span>{workKindLabel(locale, work.kind)}</span>
            <span>{fill(tx("Started {date}", "{date} 시작"), { date: month })}</span>
          </p>
          <ul className={styles.tagList} lang="ko">
            {work.tags.map((tag) => <li key={tag}><Link prefetch={false} href={`/labs?tag=${encodeURIComponent(tag)}`}>#{tag}</Link></li>)}
          </ul>
          {work.image
            ? <img className={styles.detailImage} src={work.image} alt="" />
            : <div className={styles.detailArt} style={{ "--art-from": work.art.from, "--art-to": work.art.to } as CSSProperties} aria-hidden="true">{work.art.mark}</div>}
          <div className={home.heroActions}>
            <Link prefetch={false} className={home.primary} href={work.href}>{tx(...work.open)} →</Link>
            {work.recruiting ? (
              <Link prefetch={false} className={home.secondary} href={work.recruiting}>{tx("Become a beta tester", "베타 테스터 신청")}</Link>
            ) : null}
          </div>
          {work.slug === "hosting" ? (
            <nav className={styles.jump} aria-label={tx("On this page", "이 페이지에서")}>
              <a href="#how">{tx("How it works", "작동 방식")}</a>
              <a href="#pricing">{tx("Pricing", "요금제")}</a>
              <a href="#api-mcp">API &amp; MCP</a>
              <a href="#affiliates">{tx("Affiliate", "어필리에이트")}</a>
            </nav>
          ) : null}
        </section>

        <section className={`${home.inner} ${home.section}`} aria-labelledby="why-title">
          <h2 id="why-title">{tx("Why I made it", "왜 만들었나")}</h2>
          <p className={styles.prose}>{tx(...work.why)}</p>
        </section>

        <section className={`${home.inner} ${home.section}`} aria-labelledby="features-title">
          <h2 id="features-title">{tx("What it does", "무엇을 하나")}</h2>
          <ul className={styles.features}>
            {work.features.map((feature) => <li key={feature[0]}>{tx(...feature)}</li>)}
          </ul>
        </section>

        <section className={`${home.inner} ${home.section}`} aria-labelledby="posts-title">
          <h2 id="posts-title">{tx("Writing about it", "관련 글")}</h2>
          {posts.length ? (
            <ul className={home.posts}>
              {posts.map((post) => (
                <li key={post.slug}>
                  <Link prefetch={false} href={`/blog/${post.slug}`} className={home.post}>
                    <span className={home.postMeta}><time dateTime={post.published}>{post.published}</time> · <span lang={postLang(post)}>{post.tag}</span></span>
                    <strong lang={postLang(post)}>{post.short}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>{tx("No posts yet. They will show up here.", "아직 글이 없어요. 글이 올라오면 여기에 모여요.")}</p>
          )}
          <Link prefetch={false} className={home.allPosts} href="/labs">← {tx("All of Labs", "랩스 전체")}</Link>
        </section>

        {work.slug === "hosting" ? <HostingOverview locale={locale} signedIn={Boolean(user)} /> : null}
      </main>
    </div>
  );
}
