import Link from "next/link";
import type { CSSProperties } from "react";
import { text, type Locale } from "@/lib/i18n";
import type { Work, WorkKind, WorkStatus } from "@/lib/works";
import styles from "./work-card.module.css";
import { KineticTitle } from "@/components/webdesign/kinetic/kinetic-title";

export function workStatusLabel(locale: Locale, status: WorkStatus) {
  return {
    live: text(locale, "Live", "운영 중"),
    beta: text(locale, "Beta", "베타"),
    experiment: text(locale, "Experiment", "실험"),
  }[status];
}

export function workKindLabel(locale: Locale, kind: WorkKind) {
  return {
    app: text(locale, "App", "앱"),
    tool: text(locale, "Tool", "도구"),
    game: text(locale, "Game", "게임"),
    design: text(locale, "Design", "디자인"),
  }[kind];
}

/**
 * One card on /labs and the home page: picture (or drawn art), status, kind, summary, tags.
 * The title link stretches over the whole card; a work's `start` button sits on top of it,
 * so the card can link to the work's page and straight to its first step at once.
 */
export function WorkCard({ work, locale, headingLevel = 3, signedIn = false }: { work: Work; locale: Locale; headingLevel?: 2 | 3; signedIn?: boolean }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const art = { "--art-from": work.art.from, "--art-to": work.art.to } as CSSProperties;
  const start = work.start;
  return (
    <article className={`${styles.card} ${styles.linked}`} data-kinetic-host>
      {work.image
        ? <img className={styles.thumb} src={work.image} alt="" loading="lazy" />
        : <span className={`${styles.thumb} ${styles.art}`} style={art} aria-hidden="true"><span>{work.art.mark}</span></span>}
      <span className={styles.body}>
        <span className={styles.meta}>
          <span className={styles.status} data-status={work.status}>{workStatusLabel(locale, work.status)}</span>
          <span>{workKindLabel(locale, work.kind)}</span>
        </span>
        <Heading className={styles.title}>
          <Link prefetch={false} href={`/labs/${work.slug}`} className={styles.cardLink}>
            {/* Web Design Lab 0012: the name rewrites itself in pen on hover. */}
            <KineticTitle text={work.name} mode="hand" />
          </Link>
        </Heading>
        <span className={styles.summary}>{text(locale, ...work.summary)}</span>
        <span className={styles.tags} lang="ko">{work.tags.map((tag) => <span key={tag}>#{tag}</span>)}</span>
        <span className={styles.actions}>
          {start ? (
            <Link prefetch={false} className={styles.start} href={signedIn ? start.signedInHref : start.href}>
              {text(locale, ...(signedIn ? start.signedInLabel : start.label))}
            </Link>
          ) : null}
          <span className={styles.more} aria-hidden="true">{text(locale, "Read more", "자세히 보기")} →</span>
        </span>
      </span>
    </article>
  );
}

/**
 * One card on /everyday-apps: the whole card opens the app itself (not its Labs page).
 * Same WORKS entry as Labs; only betas carry a status badge. "About" goes to the Labs page.
 */
export function EverydayAppCard({ work, locale, headingLevel = 2 }: { work: Work; locale: Locale; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const art = { "--art-from": work.art.from, "--art-to": work.art.to } as CSSProperties;
  return (
    <article className={`${styles.card} ${styles.linked}`}>
      {work.image
        ? <img className={styles.thumb} src={work.image} alt="" loading="lazy" />
        : <span className={`${styles.thumb} ${styles.art}`} style={art} aria-hidden="true"><span>{work.art.mark}</span></span>}
      <span className={styles.body}>
        <span className={styles.meta}>
          {work.status === "beta"
            ? <span className={styles.status} data-status="beta">{workStatusLabel(locale, "beta")}</span>
            : null}
          <span>{workKindLabel(locale, work.kind)}</span>
        </span>
        <Heading className={styles.title}>
          <Link prefetch={false} href={work.href} className={styles.cardLink}>{work.name}</Link>
        </Heading>
        {work.everyday ? <span className={styles.tagline}>{text(locale, ...work.everyday)}</span> : null}
        {work.everydayExample ? <span className={styles.summary}>{text(locale, ...work.everydayExample)}</span> : null}
        <span className={styles.actions}>
          <span className={styles.more} aria-hidden="true">{text(locale, ...work.open)} →</span>
          <Link prefetch={false} className={styles.about} href={`/labs/${work.slug}`}
            aria-label={`${text(locale, "About", "소개")}: ${work.name}`}>{text(locale, "About", "소개")}</Link>
        </span>
      </span>
    </article>
  );
}

/** The dashed "next on the shelf" card that ends a list of works. */
export function NextWorkCard({ locale, headingLevel = 3 }: { locale: Locale; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <Link prefetch={false} href="/blog" className={`${styles.card} ${styles.next}`}>
      <span className={`${styles.thumb} ${styles.nextArt}`} aria-hidden="true"><span>+</span></span>
      <span className={styles.body}>
        <span className={styles.meta}><span className={styles.status}>{text(locale, "In the workshop", "만드는 중")}</span></span>
        <Heading className={styles.title}>{text(locale, "The next thing on the shelf", "다음 진열품")}</Heading>
        <span className={styles.summary}>{text(locale, "New things show up on the blog first, while they are being made.", "새로 만드는 것은 만드는 과정부터 블로그에 먼저 올라와요.")}</span>
        <span className={styles.more}>{text(locale, "Read the blog", "글 읽기")} →</span>
      </span>
    </Link>
  );
}
