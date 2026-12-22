import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import grid from "@/components/site/card-grid.module.css";
import { SectionHeader } from "@/components/site/page-header";
import { SubscribeForm } from "@/components/site/subscribe-form";
import { workKindLabel, workStatusLabel } from "@/components/site/work-card";
import { WebdesignGallery } from "@/components/webdesign/gallery";
import { CONSULTING_CASES, WEBSITE_SERVICES } from "@/lib/consulting";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill } from "@/lib/plans";
import { everydayApps, projectsInOrder, sortWorks } from "@/lib/works";
import styles from "./brand-home.module.css";
import { jsonLd } from "@/lib/blog";
import { OG_IMAGES, siteJsonLd } from "@/lib/seo";

// TagWorks home (2026-12-19): search → Web Design Lab (newest three experiments) → projects as
// compact cards, three to a row (what it is, how to start) → request a website (/consulting) →
// e-mail subscription → links.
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
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: "https://tagworks.io/", title, description },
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

  // Newest project first; the number stays the order they were started in.
  const started = projectsInOrder();
  const projects = sortWorks().filter((work) => work.home !== false).map((work) => ({
    work,
    number: started.indexOf(work) + 1,
  }));
  const cases = CONSULTING_CASES.slice(0, 2);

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
        <section className={`${styles.inner} ${styles.section} ${styles.first}`} aria-labelledby="webdesign-title">
          <SectionHeader id="webdesign-title" title="Web Design Lab"
            lead={tx("Moving web pages, one numbered experiment at a time. The newest three:", "번호를 붙여 하나씩 쌓아 가는 움직이는 웹 페이지 실험이에요. 최신 세 개를 보여 드려요.")}
            more={{ href: "/webdesign", label: tx("All experiments", "모든 실험") }} />
          <div className={styles.webdesign}>
            <WebdesignGallery locale={locale} headingLevel={3} limit={3} />
          </div>
        </section>

        <section className={`${styles.inner} ${styles.section}`} aria-labelledby="projects-title">
          <SectionHeader id="projects-title" title={tx("Projects", "프로젝트")}
            lead={tx("What I'm building and running now. Try one straight away.", "지금 만들고 운영하는 것들이에요. 바로 써 볼 수 있어요.")}
            more={{ href: "/labs", label: tx("All of Labs", "랩스 전체") }} />
          <ol className={`${grid.grid} ${styles.projects}`}>
            {projects.map(({ work, number }) => {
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
                      <Link prefetch={false} className={styles.projectMore} href={`/labs/${work.slug}`}>{tx("Read more", "자세히 보기")} →</Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className={`${styles.inner} ${styles.section}`} aria-labelledby="consulting-title">
          <SectionHeader id="consulting-title" title={tx("Request a Website", "웹사이트 개발 의뢰")}
            lead={tx(
              "Need a website built for you? Landing pages, sites for a small business or yourself, and redesigns of existing sites.",
              "웹사이트가 필요하신가요? 랜딩 페이지, 소규모 사업·개인 소개 사이트, 기존 사이트 개편을 만들어 드려요.",
            )}
            more={{ href: "/consulting", label: tx("About website requests", "웹사이트 개발 의뢰 자세히 보기") }} />
          <ul className={styles.services}>
            {WEBSITE_SERVICES.map((service) => (
              <li key={service.project}>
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
            <Link prefetch={false} className={styles.primary} href="/consulting#contact">{tx("Request a Website", "웹사이트 개발 의뢰하기")}</Link>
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
          {/* Same order as the header menu: Hosting | Everyday Apps | Labs | Blog | Request a Website. */}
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
            <h2>{tx("Request a Website", "웹사이트 개발 의뢰")}</h2>
            <ul>
              <li><Link prefetch={false} href="/consulting">{tx("Request a Website", "웹사이트 개발 의뢰하기")}</Link></li>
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteJsonLd()) }} />
    </div>
  );
}
