import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { SectionHeader } from "@/components/site/page-header";
import { SubscribeForm } from "@/components/site/subscribe-form";
import { workKindLabel, workStatusLabel } from "@/components/site/work-card";
import { BLOG_POSTS, postLang } from "@/lib/blog-posts";
import { CONSULTING_CASES, CONSULTING_SERVICES } from "@/lib/consulting";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill } from "@/lib/plans";
import { everydayApps, getWork, projectsInOrder, sortWorks } from "@/lib/works";
import styles from "./brand-home.module.css";

// TagWorks home, by project (2026-12-10): one block per project (what it is, how to
// start, one blog post about it) → consulting → e-mail subscription → links.
// Since 2026-12-16 it opens with "Small tools for everyday life." and two buttons side by side:
// Everyday Apps and Hosting (the paid product, reached without going through Labs).
// No self-introduction here (that goes in a blog post). A section with nothing to show is left out. The HTML hosting service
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

  // One block per project, each with one blog post.
  // Newest project first; the number stays the order they were started in.
  const started = projectsInOrder();
  const projects = sortWorks().map((work) => ({
    work,
    number: started.indexOf(work) + 1,
    post: work.homePost ? BLOG_POSTS.find((post) => post.slug === work.homePost) : undefined,
  }));
  const cases = CONSULTING_CASES.slice(0, 2);
  // Hosting sign-up right under the search box, so new visitors don't have to scroll past
  // every newer project to find it (가입 점검 2026-12-15). Same link as the Hosting card.
  const hostingStart = getWork("hosting")?.start;

  return (
    <div className={styles.page}>
      <main id="main">
        <section className={`${styles.inner} ${styles.homeHero}`} aria-labelledby="home-title">
          <h1 id="home-title">{tx("Small tools for everyday life.", "일상을 위한 작은 도구들.")}</h1>
          <p className={styles.lead}>{tx("Take notes, track spending, and stay on top of your routines.", "메모하고, 지출을 관리하고, 매일의 루틴을 챙기세요.")}</p>
          <div className={styles.heroActions}>
            <Link prefetch={false} className={styles.primary} href="/everyday-apps">{tx("Explore everyday apps", "생활 앱 둘러보기")}</Link>
            {/* Visitors see the Hosting page (pricing, Start free); members go straight to the upload. */}
            <Link prefetch={false} className={styles.secondary} href={user ? "/hosting/pages/new" : "/hosting"}>{tx("Publish an HTML page", "HTML 페이지 공개하기")}</Link>
          </div>
        </section>
        <form className={`${styles.inner} ${styles.homeSearch}`} action="/search" method="get" role="search">
          <label className={styles.srOnly} htmlFor="home-search">{tx("Search public notes and pages", "공개 메모와 페이지 검색")}</label>
          <input id="home-search" type="search" name="q" maxLength={100} autoComplete="off"
            placeholder={tx("#tag or a title", "#태그 또는 제목으로 검색")} />
          <button type="submit">{tx("Search", "검색")}</button>
        </form>
        {hostingStart && !user ? (
          <p className={`${styles.inner} ${styles.homeStart}`}>
            <Link prefetch={false} href={hostingStart.href}>
              {pick(hostingStart.label)}
              <span aria-hidden="true"> →</span>
            </Link>
          </p>
        ) : null}
        <section className={`${styles.inner} ${styles.section} ${styles.first}`} aria-labelledby="projects-title">
          <SectionHeader id="projects-title" title={tx("Projects", "프로젝트")}
            lead={tx("What I'm building and running now, one project at a time.", "지금 만들고 운영하는 것들이에요. 프로젝트마다 바로 써 보고, 관련 글도 읽어 보세요.")}
            more={{ href: "/labs", label: tx("All of Labs", "랩스 전체") }} />
          <ol className={styles.projects}>
            {projects.map(({ work, post, number }) => {
              const start = work.start;
              const primary = start
                ? { href: user ? start.signedInHref : start.href, label: pick(user ? start.signedInLabel : start.label) }
                : { href: work.href, label: pick(work.open) };
              return (
                <li key={work.slug} className={styles.project} aria-labelledby={`project-${work.slug}`}>
                  <Link prefetch={false} href={`/labs/${work.slug}`} className={styles.projectArt} tabIndex={-1} aria-hidden="true"
                    style={{ "--art-from": work.art.from, "--art-to": work.art.to } as CSSProperties}>
                    {work.image ? <img src={work.image} alt="" loading="lazy" /> : <span>{work.art.mark}</span>}
                  </Link>
                  <div className={styles.projectBody}>
                    <p className={styles.projectMeta}>
                      <span className={styles.projectNumber}>{fill(tx("Project {n}", "프로젝트 {n}"), { n: number })}</span>
                      <span className={`${styles.status}${work.status === "live" ? ` ${styles.live}` : ""}`}>{workStatusLabel(locale, work.status)}</span>
                      <span>{workKindLabel(locale, work.kind)}</span>
                    </p>
                    <h3 id={`project-${work.slug}`}><Link prefetch={false} href={`/labs/${work.slug}`}>{work.name}</Link></h3>
                    <p className={styles.projectSummary}>{pick(work.summary)}</p>
                    <div className={styles.projectActions}>
                      <Link prefetch={false} className={styles.primary} href={primary.href}>{primary.label}</Link>
                      <Link prefetch={false} className={styles.secondary} href={`/labs/${work.slug}`}>{tx("Read more", "자세히 보기")}</Link>
                    </div>
                    {post ? (
                      <Link prefetch={false} className={styles.projectPost} href={`/blog/${post.slug}`}>
                        <span className={styles.projectPostLabel}>{tx("From the blog", "블로그 글")}</span>
                        <strong lang={postLang(post)}>{post.short}</strong>
                        <span lang={postLang(post)}>{post.card}</span>
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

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
          {/* Same order as the header menu: Hosting | Everyday Apps | Labs | Blog | Consulting. */}
          <div>
            <h2>{tx("Hosting", "호스팅")}</h2>
            <ul>
              <li><Link prefetch={false} href="/hosting">TagWorks Hosting</Link></li>
              <li><Link prefetch={false} href="/hosting/pricing">{tx("Pricing", "요금")}</Link></li>
            </ul>
          </div>
          <div>
            <h2>{tx("Everyday Apps", "생활 앱")}</h2>
            <ul>
              {everydayApps().map((work) => <li key={work.slug}><Link prefetch={false} href={work.href}>{work.name}</Link></li>)}
              <li><Link prefetch={false} href="/everyday-apps">{tx("All everyday apps", "생활 앱 전체")}</Link></li>
            </ul>
          </div>
          <div>
            <h2>{tx("Labs", "랩스")}</h2>
            <ul>
              <li><Link prefetch={false} href="/bambooecho">Bamboo Echo</Link></li>
              <li><Link prefetch={false} href="/labs">{tx("All of Labs", "랩스 전체")}</Link></li>
            </ul>
          </div>
          <div>
            <h2>{tx("Blog", "블로그")}</h2>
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
                    <li><Link prefetch={false} href="/account/signup?next=%2Faccount">{tx("Create an account", "계정 만들기")}</Link></li>
                  </>
                )}
            </ul>
          </div>
        </nav>
      </main>
    </div>
  );
}
