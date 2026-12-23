import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Feedback } from "@/components/feedback/feedback";
import { PageHeader } from "@/components/site/page-header";
import { BeachCanvas } from "@/components/webdesign/beach-canvas";
import { OfficeOverlay } from "@/components/webdesign/office-overlay";
import { DesktopApp } from "@/components/webdesign/sample";
import { WebdesignStage } from "@/components/webdesign/stage";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import Link from "next/link";
import { getWebdesign, WEBDESIGNS, webdesignNeighbors } from "@/lib/webdesign";
import home from "../../brand-home.module.css";
import styles from "../webdesign.module.css";
import { jsonLd } from "@/lib/blog";
import { breadcrumbJsonLd, metaDescription, OG_IMAGES } from "@/lib/seo";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return WEBDESIGNS.map((item) => ({ id: item.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = getWebdesign((await params).id);
  if (!item) return {};
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const url = `https://tagworks.io/webdesign/${item.id}`;
  const title = `${item.id} ${tx(...item.title)} | TagWorks`;
  const description = metaDescription(tx(...item.summary));
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url, title, description },
  };
}

export default async function WebdesignPage({ params }: Props) {
  const item = getWebdesign((await params).id);
  if (!item) notFound();
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const { previous, next } = webdesignNeighbors(item.id);
  const made = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${item.made}T00:00:00Z`));

  const breadcrumb = (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([
      { name: "Labs", path: "/labs" },
      { name: "Web design", path: "/webdesign" },
      { name: `${item.id} ${item.title[0]}`, path: `/webdesign/${item.id}` },
    ])) }} />
  );

  // "overlay" experiments live on top of this page itself instead of on a stage (0005);
  // "canvas" ones are the page: a canvas fills the window and the text floats over it (0006).
  const overlay = item.layout === "overlay";
  const canvas = item.layout === "canvas";
  const desktop = item.layout === "desktop";
  if (canvas) {
    return (
      <div className={styles.canvasPage}>
        <main id="main" className={styles.canvasColumn}>
          <div className={styles.card}>
            <PageHeader locale={locale}
              crumbs={[{ label: tx("Labs", "랩스"), href: "/labs" }, { label: tx("Web design", "웹 디자인"), href: "/webdesign" }, { label: item.id }]}
              kicker={<><span className={styles.kickerNumber}>{item.id}</span> · <time dateTime={item.made}>{made}</time></>}
              title={tx(...item.title)}
              lead={tx(...item.summary)} />
          </div>
          <BeachCanvas locale={locale} />
          {item.article?.map((part) => (
            <section key={part.heading[0]} className={`${styles.card} ${styles.article}`}>
              <h2>{tx(...part.heading)}</h2>
              {part.paragraphs.map((paragraph) => <p key={paragraph[0]}>{tx(...paragraph)}</p>)}
            </section>
          ))}
          {item.controls ? (
            <section className={`${styles.card} ${styles.article}`} aria-labelledby="webdesign-controls">
              <h2 id="webdesign-controls">{tx("Try it", "해 보기")}</h2>
              <ul className={styles.controlList}>
                {item.controls.map((line) => <li key={line[0]}>{tx(...line)}</li>)}
              </ul>
            </section>
          ) : null}
          <Feedback locale={locale} page={`webdesign/${item.id}`} className={`${styles.card} ${styles.feedbackCard}`} />
          <nav className={`${styles.card} ${styles.pager}`} aria-label={tx("More experiments", "다른 실험")}>
            {previous ? (
              <Link prefetch={false} href={`/webdesign/${previous.id}`} className={styles.pagerLink} rel="prev">
                <span className={styles.pagerLabel}>← {previous.id}</span>
                <strong>{tx(...previous.title)}</strong>
              </Link>
            ) : <span />}
            <Link prefetch={false} href="/webdesign" className={styles.pagerAll}>{tx("All experiments", "모든 실험")}</Link>
            {next ? (
              <Link prefetch={false} href={`/webdesign/${next.id}`} className={`${styles.pagerLink} ${styles.pagerNext}`} rel="next">
                <span className={styles.pagerLabel}>{next.id} →</span>
                <strong>{tx(...next.title)}</strong>
              </Link>
            ) : <span />}
          </nav>
        </main>
        {breadcrumb}
      </div>
    );
  }

  return (
    <div className={`${home.page}${overlay ? ` ${styles.withDock}` : ""}`}>
      <main id="main">
        {desktop ? (
          <section className={styles.desktopWrap} aria-label={tx(...item.title)}>
            <DesktopApp id={item.id} locale={locale} />
          </section>
        ) : null}
        <section className={`${home.inner} ${styles.intro}`}>
          <PageHeader locale={locale}
            crumbs={[{ label: tx("Labs", "랩스"), href: "/labs" }, { label: tx("Web design", "웹 디자인"), href: "/webdesign" }, { label: item.id }]}
            kicker={<><span className={styles.kickerNumber}>{item.id}</span> · <time dateTime={item.made}>{made}</time></>}
            title={tx(...item.title)}
            lead={tx(...item.summary)} />
        </section>
        {overlay || desktop ? (
          <article id="webdesign-article" className={`${home.inner} ${styles.article}`}>
            {item.article?.map((part) => (
              <section key={part.heading[0]}>
                <h2>{tx(...part.heading)}</h2>
                {part.paragraphs.map((paragraph) => <p key={paragraph[0]}>{tx(...paragraph)}</p>)}
              </section>
            ))}
          </article>
        ) : (
          <section className={styles.stageWrap}>
            <WebdesignStage id={item.id} duration={item.duration} poster={item.poster} locale={locale} interactive={item.interactive}
              labels={{
                play: tx("Play", "재생"), pause: tx("Pause", "일시정지"), timeline: tx("Timeline", "타임라인"),
                live: tx("Playing live", "직접 조종 중"), replay: tx("Replay demo", "데모 다시 보기"),
                fullscreen: tx("Full screen", "전체화면"), exitFullscreen: tx("Exit full screen", "전체화면 끝내기"),
              }} />
          </section>
        )}
        {item.controls ? (
          <section className={`${home.inner} ${styles.howto} ${styles.controls}`} aria-labelledby="webdesign-controls">
            <h2 id="webdesign-controls" className={styles.howtoTitle}>{tx("How to play", "조작 방법")}</h2>
            <ul className={styles.controlList}>
              {item.controls.map((line) => <li key={line[0]}>{tx(...line)}</li>)}
            </ul>
          </section>
        ) : null}
        {overlay || desktop ? null : <section className={`${home.inner} ${styles.howto}`} aria-labelledby="webdesign-howto">
          <h2 id="webdesign-howto" className={styles.howtoTitle}>{tx("Use it as video material", "영상 재료로 쓰기")}</h2>
          <dl className={styles.howtoList}>
            <div>
              <dt>{tx("Freeze one moment", "한 순간에 멈추기")}</dt>
              <dd><a href={`/webdesign/${item.id}?t=${item.poster}`}><code>?t={item.poster}</code></a></dd>
            </div>
            <div>
              <dt>{tx("Full-screen 1920×1080 stage without controls", "조작 버튼 없는 1920×1080 전체 화면")}</dt>
              <dd><a href={`/webdesign/${item.id}?capture=1`}><code>?capture=1</code></a></dd>
            </div>
            <div>
              <dt>{tx("Step it frame by frame from a recorder", "녹화 도구에서 프레임 단위로 넘기기")}</dt>
              <dd><code>window.webdesign.seek(seconds)</code></dd>
            </div>
          </dl>
        </section>}
        <Feedback locale={locale} page={`webdesign/${item.id}`} className={home.inner} />
        <nav className={`${home.inner} ${styles.pager}`} aria-label={tx("More experiments", "다른 실험")}>
          {previous ? (
            <Link prefetch={false} href={`/webdesign/${previous.id}`} className={styles.pagerLink} rel="prev">
              <span className={styles.pagerLabel}>← {previous.id}</span>
              <strong>{tx(...previous.title)}</strong>
            </Link>
          ) : <span />}
          <Link prefetch={false} href="/webdesign" className={styles.pagerAll}>{tx("All experiments", "모든 실험")}</Link>
          {next ? (
            <Link prefetch={false} href={`/webdesign/${next.id}`} className={`${styles.pagerLink} ${styles.pagerNext}`} rel="next">
              <span className={styles.pagerLabel}>{next.id} →</span>
              <strong>{tx(...next.title)}</strong>
            </Link>
          ) : <span />}
        </nav>
      </main>
      {breadcrumb}
      {overlay ? <OfficeOverlay locale={locale} /> : null}
    </div>
  );
}
