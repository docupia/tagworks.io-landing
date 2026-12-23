import { HostingOverview, hostingSections } from "@/components/hosting/hosting-overview";
import { PeerPushBadge } from "@/components/marketing/site-chrome";
import { getCurrentUser } from "@/lib/current-user";
import { Feedback } from "@/components/feedback/feedback";
import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BLOG_POSTS, newestFirst, postLang, postWork } from "@/lib/blog-posts";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill } from "@/lib/plans";
import type { CSSProperties } from "react";
import { workKindLabel, workStatusLabel } from "@/components/site/work-card";
import { getWork, WORKS } from "@/lib/works";
import { WebdesignGallery } from "@/components/webdesign/gallery";
import { WEBDESIGNS } from "@/lib/webdesign";
import home from "../../brand-home.module.css";
import styles from "../labs.module.css";
import { jsonLd } from "@/lib/blog";
import { breadcrumbJsonLd, OG_IMAGES } from "@/lib/seo";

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
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url, title, description },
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
  const posts = newestFirst(BLOG_POSTS.filter((post) => postWork(post) === work.slug));
  // Hosting's page follows its own outline (features → … → guides by tool), which
  // replaces the generic "What it does" and "Writing about it" sections.
  const hosting = work.slug === "hosting";

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Labs", "랩스"), href: "/labs" }, { label: work.name }]}
            title={(
              <span className={styles.titleRow}>
                {work.image
                  ? <img className={styles.titleIcon} src={work.image} alt="" />
                  : <span className={styles.titleIcon} style={{ "--art-from": work.art.from, "--art-to": work.art.to } as CSSProperties} aria-hidden="true">{work.art.mark}</span>}
                <span>{work.name}</span>
              </span>
            )}
            lead={hosting ? tx("Publish AI-made HTML at one link and see how people respond.", "AI로 만든 HTML, 하나의 링크로 공개하고 반응까지 확인하세요.") : tx(...work.summary)} />
          {hosting ? (
            <p className={styles.prose}>{tx("Upload an HTML file or ask your AI to publish it, and you get a URL to share and a QR code. No hosting, domain or deployment setup: publish the page and see where visits come from and which links get clicked.", "HTML 파일을 업로드하거나 AI에 게시를 요청하면 공유용 URL과 QR 코드를 제공합니다. 별도의 호스팅·도메인·배포 설정 없이 페이지를 공개하고, 방문 유입과 링크 클릭을 확인하는 서비스입니다.")}</p>
          ) : null}
          <p className={styles.facts}>
            <span className={`${home.status}${work.status === "live" ? ` ${home.live}` : ""}`}>{workStatusLabel(locale, work.status)}</span>
            <span>{workKindLabel(locale, work.kind)}</span>
            <span>{fill(tx("Started {date}", "{date} 시작"), { date: month })}</span>
          </p>
          <ul className={styles.tagList} lang="ko">
            {work.tags.map((tag) => <li key={tag}><Link prefetch={false} href={`/labs?tag=${encodeURIComponent(tag)}`}>#{tag}</Link></li>)}
          </ul>
          <div className={home.heroActions}>
            <Link prefetch={false} className={home.primary} href={work.href}>{tx(...work.open)} →</Link>
            {work.recruiting ? (
              <Link prefetch={false} className={home.secondary} href={work.recruiting}>{tx("Become a beta tester", "베타 테스터 신청")}</Link>
            ) : null}
          </div>
          {hosting ? (
            <nav className={styles.jump} aria-label={tx("On this page", "이 페이지에서")}>
              {hostingSections(locale).map((section) => <a key={section.id} href={`#${section.id}`}>{section.label}</a>)}
            </nav>
          ) : null}
        </section>

        {hosting ? <HostingOverview locale={locale} signedIn={Boolean(user)} /> : null}

        {/* A package of experiments: the gallery grows from lib/webdesign.ts. */}
        {work.slug === "webdesign" ? (
          <section className={`${home.inner} ${home.section}`} aria-labelledby="experiments-title">
            <h2 id="experiments-title">{tx("Experiments", "실험")} <span className={styles.count}>{WEBDESIGNS.length}</span></h2>
            <WebdesignGallery locale={locale} headingLevel={3} kinetic />
          </section>
        ) : null}

        <section className={`${home.inner} ${home.section}`} aria-labelledby="why-title">
          <h2 id="why-title">{tx("Why I made it", "왜 만들었나")}</h2>
          <p className={styles.prose}>{tx(...work.why)}</p>
        </section>

        {hosting ? (
          <section className={home.inner} style={{ padding: "8px 0 56px" }} aria-label="PeerPush">
            <PeerPushBadge />
          </section>
        ) : (
          <>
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
          </>
        )}
        <Feedback locale={locale} page={`labs/${work.slug}`} className={home.inner} />
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([{ name: "Labs", path: "/labs" }, { name: work.name, path: `/labs/${work.slug}` }])) }} />
    </div>
  );
}
