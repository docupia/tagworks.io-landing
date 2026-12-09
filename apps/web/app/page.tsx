import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BLOG_POSTS, postLang } from "@/lib/blog-posts";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import styles from "./brand-home.module.css";

// TagWorks personal brand home: who makes this (the identity line from the
// 2026-12-10 brand decision), what is on the shelf, the latest writing and
// working together. The HTML hosting service lives at /hosting. Copy lives here.

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("TagWorks — a developer of 25 years who can't stand inefficiency", "TagWorks — 비효율을 보면 못 참는 25년차 개발자");
  const description = tx(
    "A developer of 25 years who can't stand inefficiency. I studied law, and this is where I work out better ways with AI. Apps and tools I build, writing on making, thinking and enjoying, and help with integrations, automation and AI.",
    "비효율을 보면 못 참는 25년차 개발자. 법학을 공부했고, AI와 함께 더 나은 방법을 만들어 보는 곳. 직접 만든 앱과 도구, 만들기·생각·취향에 관한 글, 그리고 연동·자동화·AI 도입을 함께하는 일.",
  );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://tagworks.io/" },
    openGraph: { type: "website", siteName: "TagWorks", url: "https://tagworks.io/", title, description },
  };
}

export default async function BrandHomePage({ searchParams }: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code } = await searchParams;
  // Supabase returns to the Site URL (this page) when it cannot use the requested callback.
  if (typeof code === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(code)) {
    redirect(`/auth/callback?code=${encodeURIComponent(code)}`);
  }
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);

  const works = [
    {
      href: "/hosting",
      name: "TagWorks Hosting",
      status: tx("Live", "운영 중"),
      live: true,
      summary: tx(
        "Publish an HTML page made with AI as a permanent link, and see where visitors come from and what they click.",
        "AI로 만든 HTML 페이지를 고정 링크로 공개하고, 방문자가 어디서 와서 무엇을 눌렀는지까지 봅니다.",
      ),
      action: tx("Take a look", "둘러보기"),
    },
    {
      href: "/notes",
      name: "TagWorks Notes",
      status: tx("Beta", "베타"),
      live: false,
      summary: tx(
        "Notes whose tags know what they are: a date tag puts the note on your agenda and reminds you, an amount tag adds up.",
        "태그가 스스로 종류를 알아보는 메모. 날짜 태그를 붙이면 일정이 되어 알림이 오고, 금액 태그는 합계가 됩니다.",
      ),
      action: tx("Try it", "써 보기"),
    },
  ];
  const latest = [...BLOG_POSTS].sort((a, b) => (a.published < b.published ? 1 : a.published > b.published ? -1 : 0)).slice(0, 3);

  return (
    <div className={styles.page}>

      <main id="main">
        <section className={`${styles.inner} ${styles.hero}`}>
          <p className={styles.eyebrow}>TagWorks</p>
          <h1>{tx("A developer of 25 years who can't stand inefficiency. I studied law, and this is where I work out better ways with AI.", "비효율을 보면 못 참는 25년차 개발자. 법학을 공부했고, AI와 함께 더 나은 방법을 만들어 보는 곳.")}</h1>
          <p className={styles.lead}>{tx("I've spent 25 years fixing inefficiency. Now I do it with AI.", "25년 동안 비효율을 고쳐 왔습니다. 지금은 AI와 함께.")}</p>
          <div className={styles.heroActions}>
            <Link prefetch={false} className={styles.primary} href="/works">{tx("See what I made", "만든 것 보기")}</Link>
            <Link prefetch={false} className={styles.secondary} href="/blog">{tx("Read the blog", "글 읽기")}</Link>
            <Link prefetch={false} className={styles.secondary} href="/consulting">{tx("Work with me", "함께 일하기")}</Link>
          </div>
        </section>

        <section id="works" className={`${styles.inner} ${styles.section}`} aria-labelledby="works-title">
          <h2 id="works-title">{tx("On the shelf", "진열대")}</h2>
          <p className={styles.sectionLead}>{tx("Things you can use today.", "지금 쓸 수 있는 것들이에요.")}</p>
          <ul className={styles.works}>
            {works.map((work) => (
              <li key={work.href}>
                <Link prefetch={false} href={work.href} className={styles.work}>
                  <span className={`${styles.status}${work.live ? ` ${styles.live}` : ""}`}>{work.status}</span>
                  <h3>{work.name}</h3>
                  <p>{work.summary}</p>
                  <span className={styles.more}>{work.action} →</span>
                </Link>
              </li>
            ))}
            <li>
              <Link prefetch={false} href="/blog" className={`${styles.work} ${styles.next}`}>
                <span className={styles.status}>{tx("In the workshop", "만드는 중")}</span>
                <h3>{tx("The next thing on the shelf", "다음 진열품")}</h3>
                <p>{tx("New things show up on the blog first, while they are being made.", "새로 만드는 것은 만드는 과정부터 블로그에 먼저 올라와요.")}</p>
                <span className={styles.more}>{tx("Read the blog", "글 읽기")} →</span>
              </Link>
            </li>
          </ul>
        </section>

        <section className={`${styles.inner} ${styles.section}`} aria-labelledby="latest-title">
          <h2 id="latest-title">{tx("Latest writing", "최신 글")}</h2>
          <ul className={styles.posts}>
            {latest.map((post) => (
              <li key={post.slug}>
                <Link prefetch={false} href={`/blog/${post.slug}`} className={styles.post}>
                  <span className={styles.postMeta}><time dateTime={post.published}>{post.published}</time> · <span lang={postLang(post)}>{post.tag}</span></span>
                  <strong lang={postLang(post)}>{post.short}</strong>
                </Link>
              </li>
            ))}
          </ul>
          <Link prefetch={false} className={styles.allPosts} href="/blog">{tx("All posts", "글 전체 보기")} →</Link>
        </section>

        <section className={`${styles.inner} ${styles.section} ${styles.together}`} aria-labelledby="together-title">
          <h2 id="together-title">{tx("Work with me", "함께 일하기")}</h2>
          <p>
            {tx(
              "If an integration won't connect, a task takes too many hands, or you are not sure where AI fits, let's talk.",
              "연동이 안 되거나, 손이 너무 많이 가거나, AI를 어디에 써야 할지 모르겠다면 이야기해 주세요.",
            )}
          </p>
          <Link prefetch={false} className={styles.primary} href="/consulting">{tx("Book a free 30-minute call", "무료 30분 상담 신청")}</Link>
        </section>
      </main>

    </div>
  );
}
