import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getLocale } from "@/lib/i18n-server";
import { text } from "@/lib/i18n";
import { ALL_BLOG_POSTS, getBlogPost, postKind, postLang, postWork } from "@/lib/blog-posts";
import { canPreviewDrafts } from "@/lib/blog-drafts";
import { postPillars } from "@/lib/blog-pillars";
import { getWork } from "@/lib/works";
import { blogPostJsonLd, blogUrl, jsonLd, relatedPosts } from "@/lib/blog";
import { blogFilterHref, postTopicTags } from "@/lib/blog-tags";
import { tagQueryToken } from "@/lib/tags";
import { Feedback } from "@/components/feedback/feedback";
import { SubscribeBox } from "@/components/site/subscribe-form";
import { BlogCta, WorkCta } from "../blog-cta";
import home from "../../brand-home.module.css";
import styles from "../blog.module.css";
import { OG_IMAGES } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getBlogPost((await params).slug);
  if (!post) return {};
  const url = blogUrl(post.slug);
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    // Drafts are only for the author's preview.
    robots: post.draft ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type: "article",
      siteName: "TagWorks",
      images: OG_IMAGES,
      url,
      title: post.title,
      description: post.description,
      publishedTime: post.published,
      modifiedTime: post.updated,
      locale: postLang(post) === "ko" ? "ko_KR" : "en_US",
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const post = getBlogPost((await params).slug);
  if (!post) notFound();
  const user = await getCurrentUser();
  if (post.draft && !(await canPreviewDrafts(user?.id))) notFound();
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const lang = postLang(post);
  const work = postWork(post) ? getWork(postWork(post)!) : undefined;
  return (
    <div className={home.page}>
      <main id="main" className={styles.blog}>
        <article className={styles.narrow}>
          {post.draft ? (
            <p className={styles.draft} role="note">
              {tx("Draft preview. Only you can see this page; it is not listed or indexed until you publish it.", "초안 미리보기예요. 공개하기 전까지 목록과 검색에 나오지 않고, 관리자만 볼 수 있어요.")}
            </p>
          ) : null}
          <PageHeader locale={locale} lang={lang}
            crumbs={[{ label: tx("Blog", "블로그"), href: "/blog" }, { label: post.short, lang }]}
            kicker={<><span lang={lang}>{post.tag}</span> · {postKind(post) === "guide" ? tx("Guide", "가이드") : postPillars(post).map((pillar) => tx(...pillar.name)).join(" · ") || tx("Story", "이야기")}</>}
            title={post.h1} lead={post.lead}>
          <p className={styles.meta}>
            <time dateTime={post.updated}>{post.updated}</time> · {post.readMinutes} {tx("min read", "분 분량")}
            {lang === "en" && locale !== "en" ? <> · {tx("This guide is in English.", "이 가이드는 영어로 작성됐어요.")}</> : null}
            {lang === "ko" && locale !== "ko" ? <> · {tx("This post is in Korean.", "이 글은 한국어로 작성됐어요.")}</> : null}
          </p>
          </PageHeader>
          <ul className={styles.postTags} aria-label={tx("Tags", "태그")}>
            {postTopicTags(post).map((tag) => (
              <li key={tag.key}>
                <Link prefetch={false} className={styles.chip} href={blogFilterHref(tagQueryToken(tag.key))} lang={lang}>#{tag.label}</Link>
              </li>
            ))}
          </ul>
          <div className={styles.prose} lang={lang} dangerouslySetInnerHTML={{ __html: post.body }} />
          {post.faq.length ? (
            <section className={styles.faq} lang={lang} aria-labelledby="faq-title">
              <h2 id="faq-title">FAQ</h2>
              {post.faq.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </section>
          ) : null}
          {postKind(post) === "guide" && postWork(post) === "hosting" ? <BlogCta locale={locale} /> : work ? <WorkCta locale={locale} work={work} /> : null}
          {postKind(post) === "guide" ? null : <SubscribeBox locale={locale} source="post" />}
          <section className={styles.related} aria-labelledby="related-title">
            <h2 id="related-title">{tx("More posts", "다른 글")}</h2>
            <div className={styles.grid}>
              {relatedPosts(post).map((item) => (
                <Link prefetch={false} key={item.slug} className={styles.card} href={`/blog/${item.slug}`}>
                  <span className={styles.tag} lang={postLang(item)}>{item.tag}</span>
                  <h3 lang={postLang(item)}>{item.short}</h3>
                  <span className={styles.more}>{postKind(item) === "guide" ? tx("Read guide", "가이드 읽기") : tx("Read the post", "글 읽기")} &rarr;</span>
                </Link>
              ))}
            </div>
          </section>
          {/* Drafts take no feedback: the API doesn't know them until they are published. */}
          {post.draft ? null : <Feedback locale={locale} page={`blog/${post.slug}`} />}
        </article>
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(blogPostJsonLd(post)) }} />
    </div>
  );
}
