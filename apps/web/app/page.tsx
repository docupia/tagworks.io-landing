import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import grid from "@/components/site/card-grid.module.css";
import { SectionHeader } from "@/components/site/page-header";
import { SubscribeForm } from "@/components/site/subscribe-form";
import { NextWorkCard, WorkCard } from "@/components/site/work-card";
import { pillarToken, PILLARS, postPillars } from "@/lib/blog-pillars";
import { BLOG_POSTS, postLang } from "@/lib/blog-posts";
import { blogFilterHref } from "@/lib/blog-tags";
import { CONSULTING_CASES, CONSULTING_SERVICES } from "@/lib/consulting";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { WORKS } from "@/lib/works";
import styles from "./brand-home.module.css";

// TagWorks home, laid out as a portal: latest writing → newest apps from Labs →
// working together → [what I'm into lately: after public notes, step 9b] →
// e-mail subscription → links. No self-introduction here (2026-12-10: that
// goes in a blog post). A section with nothing to show is left out. The HTML hosting service
// lives at /hosting. Copy lives here; works, posts and services come from lib/.

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("TagWorks — latest writing and apps", "TagWorks — 최신 글과 앱");
  const description = tx(
    "New posts and apps from TagWorks Labs: tools that cut a little inefficiency, writing on making, thinking and enjoying, and help with integrations, automation and AI.",
    "TagWorks의 최신 글과 랩스의 새 앱. 비효율을 조금씩 줄이는 도구, 만들기·생각·취향에 관한 글, 그리고 연동·자동화·AI 도입을 함께하는 일.",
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
  const pick = (pair: [string, string]) => text(locale, pair[0], pair[1]);
  const user = await getCurrentUser().catch(() => null);

  // Newest apps first (start month), up to five plus the "next" card.
  const featured = [...WORKS].sort((a, b) => (a.started < b.started ? 1 : a.started > b.started ? -1 : 0)).slice(0, 5);
  const latest = [...BLOG_POSTS]
    .sort((a, b) => (a.published < b.published ? 1 : a.published > b.published ? -1 : 0))
    .slice(0, 6);
  const pillars = PILLARS
    .map((pillar) => ({ pillar, count: BLOG_POSTS.filter((post) => postPillars(post).includes(pillar)).length }))
    .filter((entry) => entry.count > 0);
  const cases = CONSULTING_CASES.slice(0, 2);

  return (
    <div className={styles.page}>
      <main id="main">
        <h1 className={styles.srOnly}>{tx("TagWorks: latest writing and apps", "TagWorks: 최신 글과 앱")}</h1>
        {latest.length ? (
          <section className={`${styles.inner} ${styles.section} ${styles.first}`} aria-labelledby="latest-title">
            <SectionHeader id="latest-title" title={tx("Blog", "블로그")}
              lead={tx("The newest posts on making, thinking and enjoying.", "만들기·생각·취향에 관한 최신 글이에요.")}
              more={{ href: "/blog", label: tx("All posts", "글 전체 보기") }} />
            {pillars.length ? (
              <nav className={styles.pillars} aria-label={tx("Pillars", "분류")}>
                {pillars.map(({ pillar, count }) => (
                  <Link prefetch={false} key={pillar.id} className={styles.pillar} href={blogFilterHref(pillarToken(pillar))}>
                    {pick(pillar.name)} <span>{count}</span>
                  </Link>
                ))}
              </nav>
            ) : null}
            <ul className={grid.grid}>
              {latest.map((post) => (
                <li key={post.slug}>
                  <Link prefetch={false} href={`/blog/${post.slug}`} className={styles.postCard}>
                    <span className={styles.postMeta}>
                      <time dateTime={post.published}>{post.published}</time>
                      {postPillars(post).length ? ` · ${postPillars(post).map((pillar) => pick(pillar.name)).join(" · ")}` : ""}
                    </span>
                    <strong lang={postLang(post)}>{post.short}</strong>
                    <span className={styles.postCardText} lang={postLang(post)}>{post.card}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {featured.length ? (
          <section id="labs" className={`${styles.inner} ${styles.section}`} aria-labelledby="labs-title">
            <SectionHeader id="labs-title" title={tx("Labs", "랩스")}
              lead={tx("Apps and experiments you can use today.", "지금 써 볼 수 있는 앱과 실험이에요.")}
              more={{ href: "/labs", label: tx("All of Labs", "랩스 전체") }} />
            <ul className={grid.grid}>
              {featured.map((work) => <li key={work.slug}><WorkCard work={work} locale={locale} signedIn={Boolean(user)} /></li>)}
              <li><NextWorkCard locale={locale} /></li>
            </ul>
          </section>
        ) : null}

        <section className={`${styles.inner} ${styles.section}`} aria-labelledby="consulting-title">
          <SectionHeader id="consulting-title" title={tx("Consulting", "컨설팅")}
            lead={tx(
              "If an integration won't connect, a task takes too many hands, or you are not sure where AI fits, let's talk.",
              "연동이 안 되거나, 손이 너무 많이 가거나, AI를 어디에 써야 할지 모르겠다면 이야기해 주세요.",
            )}
            more={{ href: "/consulting", label: tx("About consulting", "컨설팅 자세히 보기") }} />
          <ul className={styles.services}>
            {CONSULTING_SERVICES.map((service) => (
              <li key={service.topic}>
                <span className={styles.serviceIcon} aria-hidden="true">{service.icon}</span>
                <strong>{pick(service.name)}</strong>
              </li>
            ))}
          </ul>
          {cases.length ? (
            <ul className={styles.cases}>
              {cases.map((item) => (
                <li key={item.slug}>
                  {item.metric ? <strong>{pick(item.metric)}</strong> : null}
                  <span>{pick(item.title)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className={styles.heroActions}>
            <Link prefetch={false} className={styles.primary} href="/consulting#contact">{tx("Book a free 30-minute call", "무료 30분 상담 신청")}</Link>
          </div>
        </section>

        <section id="subscribe" className={`${styles.inner} ${styles.section}`} aria-labelledby="subscribe-title">
          <SectionHeader id="subscribe-title" title={tx("Get new posts by email", "새 글을 메일로 받기")}
            lead={tx("An email when new posts and works go up. Not often, and never anything else.", "새 글과 작품이 올라올 때만 메일을 보내요. 자주 보내지 않고, 다른 내용은 보내지 않아요.")} />
          <div className={styles.subscribe}>
            <SubscribeForm locale={locale} source="home" email={user?.email} />
          </div>
        </section>

        <nav className={`${styles.inner} ${styles.links}`} aria-label={tx("More of TagWorks", "TagWorks 둘러보기")}>
          <div>
            <h2>{tx("Labs", "랩스")}</h2>
            <ul>
              <li><Link prefetch={false} href="/hosting">TagWorks Hosting</Link></li>
              <li><Link prefetch={false} href="/notes">TagWorks Notes</Link></li>
              <li><Link prefetch={false} href="/labs">{tx("All of Labs", "랩스 전체")}</Link></li>
            </ul>
          </div>
          <div>
            <h2>{tx("Writing", "글")}</h2>
            <ul>
              <li><Link prefetch={false} href="/blog">{tx("Blog", "블로그")}</Link></li>
              <li><Link prefetch={false} href="/subscribe">{tx("Get new posts by email", "새 글을 메일로 받기")}</Link></li>
            </ul>
          </div>
          <div>
            <h2>{tx("Consulting", "컨설팅")}</h2>
            <ul>
              <li><Link prefetch={false} href="/consulting">{tx("Book a free 30-minute call", "무료 30분 상담 신청")}</Link></li>
              <li><a href="mailto:info@tagworks.io">info@tagworks.io</a></li>
            </ul>
          </div>
          <div>
            <h2>{tx("Account", "계정")}</h2>
            <ul>
              {user
                ? <li><Link prefetch={false} href="/account">{tx("My account", "내 계정")}</Link></li>
                : (
                  <>
                    <li><Link prefetch={false} href="/account/login?next=%2Faccount">{tx("Log in", "로그인")}</Link></li>
                    <li><Link prefetch={false} href="/account/signup">{tx("Create an account", "계정 만들기")}</Link></li>
                  </>
                )}
            </ul>
          </div>
        </nav>
      </main>
    </div>
  );
}
