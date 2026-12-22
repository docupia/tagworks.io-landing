import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n-server";
import { text } from "@/lib/i18n";
import { BLOG_POSTS, newestFirst, postKind, postLang } from "@/lib/blog-posts";
import { PILLAR_TAG_KEYS, PILLARS, pillarToken, postPillars } from "@/lib/blog-pillars";
import { BLOG_INDEX, blogIndexJsonLd, blogUrl, jsonLd } from "@/lib/blog";
import {
  blogFilterHref, blogMonths, blogTags, filterBlogPosts, hasQueryToken, MAX_BLOG_QUERY_LENGTH, normalizeBlogQuery,
  toggleQueryToken,
} from "@/lib/blog-tags";
import { fill } from "@/lib/plans";
import { SubscribeBox } from "@/components/site/subscribe-form";
import { BlogCta } from "./blog-cta";
import home from "../brand-home.module.css";
import styles from "./blog.module.css";
import { OG_IMAGES } from "@/lib/seo";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filtered = normalizeBlogQuery((await searchParams).q) !== "";
  return {
    title: { absolute: BLOG_INDEX.title },
    description: BLOG_INDEX.description,
    alternates: { canonical: blogUrl() },
    // Filtered views are near-duplicates of /blog: keep them out of search results.
    // Filtered lists combine tags, so their links form endless combinations for crawlers
    // (ClaudeBot sent ~470K such requests in 12h on 2026-12-13): neither index nor follow them.
    robots: filtered ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: blogUrl(), title: BLOG_INDEX.title, description: BLOG_INDEX.description },
    twitter: { card: "summary_large_image", title: BLOG_INDEX.title, description: BLOG_INDEX.description },
  };
}

export default async function BlogIndexPage({ searchParams }: Props) {
  const query = normalizeBlogQuery((await searchParams).q);
  const posts = newestFirst(query ? filterBlogPosts(query) : BLOG_POSTS);
  const chip = (active: boolean) => (active ? `${styles.chip} ${styles.chipActive}` : styles.chip);
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={home.page}>
      <main id="main" className={styles.blog}>
        <div className={styles.wrap}>
          <PageHeader locale={locale} wide crumbs={[{ label: tx("Blog", "블로그") }]}
            title={tx("How things get made, and how to use them", "만드는 이야기와 쓰는 방법")}
            lead={tx(
              "Stories about the things I build, and practical guides for publishing AI-made pages with TagWorks Hosting.",
              "직접 만드는 것들의 이야기, 그리고 TagWorks Hosting으로 AI가 만든 페이지를 공개하는 실전 가이드예요.",
            )} />
          <section className={styles.filters} aria-label={tx("Filter posts", "글 필터")}>
            <div className={styles.chipRow}>
              <span className={styles.chipLabel}>{tx("Pillars", "분류")}</span>
              <Link prefetch={false} className={chip(!PILLARS.some((pillar) => hasQueryToken(query, pillarToken(pillar))))} href="/blog">
                {tx("All", "전체")} <span className={styles.chipCount}>{BLOG_POSTS.length}</span>
              </Link>
              {PILLARS.map((pillar) => {
                const token = pillarToken(pillar);
                const active = hasQueryToken(query, token);
                const count = BLOG_POSTS.filter((post) => postPillars(post).includes(pillar)).length;
                // A pillar with no posts yet is shown (it says what is coming) but is not a dead-end link.
                if (!count && !active) {
                  return (
                    <span key={pillar.id} className={`${styles.chip} ${styles.chipEmpty}`}>
                      {tx(...pillar.name)} <span className={styles.chipCount}>0</span>
                    </span>
                  );
                }
                return (
                  <Link prefetch={false} key={pillar.id} className={chip(active)} aria-current={active ? "true" : undefined}
                    rel="nofollow" href={blogFilterHref(active ? toggleQueryToken(query, token) : token)}>
                    {tx(...pillar.name)} <span className={styles.chipCount}>{count}</span>
                  </Link>
                );
              })}
            </div>
            <div className={styles.chipRow}>
              <span className={styles.chipLabel}>{tx("Topics", "주제")}</span>
              {blogTags().filter((tag) => !PILLAR_TAG_KEYS.has(tag.key)).map((tag) => {
                const active = hasQueryToken(query, tag.token);
                return (
                  <Link prefetch={false} key={tag.key} className={chip(active)} aria-current={active ? "true" : undefined}
                    rel="nofollow" href={blogFilterHref(toggleQueryToken(query, tag.token))}>
                    <span>#{tag.label}</span> <span className={styles.chipCount}>{tag.count}</span>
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
                    rel="nofollow" href={blogFilterHref(toggleQueryToken(query, month.token))}>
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
                {fill(tx("{count} of {total} posts match.", "글 {total}개 중 {count}개가 맞아요."), { count: posts.length, total: BLOG_POSTS.length })}{" "}
                <Link prefetch={false} href="/blog">{tx("Clear filter", "필터 지우기")}</Link>
              </p>
            ) : null}
          </section>
          {posts.length === 0 ? <p className={styles.empty}>{tx("No posts match this filter.", "이 조건에 맞는 글이 없어요.")}</p> : null}
          <div className={styles.grid}>
            {posts.map((post) => (
              <Link prefetch={false} key={post.slug} className={styles.card} href={`/blog/${post.slug}`}>
                <span className={styles.tag} lang={postLang(post)}>{post.tag}</span>
                <h2 lang={postLang(post)}>{post.short}</h2>
                <p lang={postLang(post)}>{post.card}</p>
                <span className={styles.more}>{postKind(post) === "guide" ? tx("Read guide", "가이드 읽기") : tx("Read the post", "글 읽기")} &rarr;</span>
              </Link>
            ))}
          </div>
          <SubscribeBox locale={locale} source="blog" />
          <BlogCta locale={locale} />
        </div>
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(blogIndexJsonLd()) }} />
    </div>
  );
}
