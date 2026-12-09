import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { getLocale } from "@/lib/i18n-server";
import { text } from "@/lib/i18n";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { BLOG_INDEX, blogIndexJsonLd, blogUrl, jsonLd } from "@/lib/blog";
import {
  blogFilterHref, blogMonths, blogTags, filterBlogPosts, hasQueryToken, MAX_BLOG_QUERY_LENGTH, normalizeBlogQuery,
  toggleQueryToken,
} from "@/lib/blog-tags";
import { fill } from "@/lib/plans";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { BlogCta } from "./blog-cta";
import home from "../home.module.css";
import styles from "./blog.module.css";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filtered = normalizeBlogQuery((await searchParams).q) !== "";
  return {
    title: { absolute: BLOG_INDEX.title },
    description: BLOG_INDEX.description,
    alternates: { canonical: blogUrl() },
    // Filtered views are near-duplicates of /blog: keep them out of search results.
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { type: "website", siteName: "TagWorks", url: blogUrl(), title: BLOG_INDEX.title, description: BLOG_INDEX.description },
    twitter: { card: "summary_large_image", title: BLOG_INDEX.title, description: BLOG_INDEX.description },
  };
}

export default async function BlogIndexPage({ searchParams }: Props) {
  const query = normalizeBlogQuery((await searchParams).q);
  const posts = query ? filterBlogPosts(query) : BLOG_POSTS;
  const chip = (active: boolean) => (active ? `${styles.chip} ${styles.chipActive}` : styles.chip);
  const locale = await getLocale();
  const user = await getCurrentUser();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={home.page}>
      <a className="skip-link" href="#main">{tx("Skip to content", "본문으로 바로가기")}</a>
      <SiteHeader locale={locale} member={user ? user.email ?? "Member" : undefined} current="blog" />
      <main id="main" className={styles.blog}>
        <div className={styles.wrap}>
          <nav className={styles.crumbs} aria-label={tx("Breadcrumb", "이동 경로")}>
            <Link prefetch={false} href="/">{tx("Home", "홈")}</Link> / <span>{tx("Blog", "블로그")}</span>
          </nav>
          <span className={styles.eyebrow}>{tx("Guides", "가이드")}</span>
          <h1>{tx("Publish AI-made pages, step by step", "AI로 만든 페이지, 단계별로 공개하기")}</h1>
          <p className={styles.lead}>
            {tx(
              "Practical guides for turning pages made with Claude, ChatGPT, Gemini and coding agents into permanent links you can share and track.",
              "Claude, ChatGPT, Gemini, 코딩 에이전트로 만든 페이지를 공유하고 분석할 수 있는 고정 링크로 바꾸는 실전 가이드예요.",
            )}
          </p>
          <section className={styles.filters} aria-label={tx("Filter guides", "가이드 필터")}>
            <div className={styles.chipRow}>
              <span className={styles.chipLabel}>{tx("Topics", "주제")}</span>
              {blogTags().map((tag) => {
                const active = hasQueryToken(query, tag.token);
                return (
                  <Link prefetch={false} key={tag.key} className={chip(active)} aria-current={active ? "true" : undefined}
                    href={blogFilterHref(toggleQueryToken(query, tag.token))}>
                    <span lang="en">#{tag.label}</span> <span className={styles.chipCount}>{tag.count}</span>
                  </Link>
                );
              })}
            </div>
            <div className={styles.chipRow}>
              <span className={styles.chipLabel}>{tx("By month", "발행 월")}</span>
              {blogMonths().map((month) => {
                const active = hasQueryToken(query, month.token);
                return (
                  <Link prefetch={false} key={month.month} className={chip(active)} aria-current={active ? "true" : undefined}
                    href={blogFilterHref(toggleQueryToken(query, month.token))}>
                    <time dateTime={month.month}>{month.month}</time> <span className={styles.chipCount}>{month.count}</span>
                  </Link>
                );
              })}
            </div>
            <form className={styles.filterForm} action="/blog" method="get" role="search">
              <label htmlFor="blog-q">{tx("Combine tags", "태그 조합")}</label>
              <input id="blog-q" name="q" type="search" defaultValue={query} maxLength={MAX_BLOG_QUERY_LENGTH}
                placeholder='#claude|#chatgpt -#"app builders"' autoComplete="off" spellCheck={false} />
              <button type="submit">{tx("Filter", "필터")}</button>
            </form>
            <p className={styles.filterHint}>
              {tx("A space means all tags, | means any of them, and - leaves one out.", "띄어쓰기는 모두 포함, |는 하나라도 포함, -는 제외예요.")}
            </p>
            {query ? (
              <p className={styles.filterStatus} role="status">
                {fill(tx("{count} of {total} guides match.", "가이드 {total}개 중 {count}개가 맞아요."), { count: posts.length, total: BLOG_POSTS.length })}{" "}
                <Link prefetch={false} href="/blog">{tx("Clear filter", "필터 지우기")}</Link>
              </p>
            ) : null}
          </section>
          {posts.length === 0 ? <p className={styles.empty}>{tx("No guides match this filter.", "이 조건에 맞는 가이드가 없어요.")}</p> : null}
          <div className={styles.grid} lang="en">
            {posts.map((post) => (
              <Link prefetch={false} key={post.slug} className={styles.card} href={`/blog/${post.slug}`}>
                <span className={styles.tag}>{post.tag}</span>
                <h2>{post.short}</h2>
                <p>{post.card}</p>
                <span className={styles.more} lang={locale}>{tx("Read guide", "가이드 읽기")} &rarr;</span>
              </Link>
            ))}
          </div>
          <BlogCta locale={locale} />
        </div>
      </main>
      <SiteFooter locale={locale} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(blogIndexJsonLd()) }} />
    </div>
  );
}
