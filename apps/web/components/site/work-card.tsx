import Link from "next/link";
import type { CSSProperties } from "react";
import { text, type Locale } from "@/lib/i18n";
import type { Work, WorkKind, WorkStatus } from "@/lib/works";
import styles from "./work-card.module.css";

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
  }[kind];
}

/** One card on /works and the home page: picture (or drawn art), status, kind, summary, tags. */
export function WorkCard({ work, locale, headingLevel = 3 }: { work: Work; locale: Locale; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const art = { "--art-from": work.art.from, "--art-to": work.art.to } as CSSProperties;
  return (
    <Link prefetch={false} href={`/works/${work.slug}`} className={styles.card}>
      {work.image
        ? <img className={styles.thumb} src={work.image} alt="" loading="lazy" />
        : <span className={`${styles.thumb} ${styles.art}`} style={art} aria-hidden="true"><span>{work.art.mark}</span></span>}
      <span className={styles.body}>
        <span className={styles.meta}>
          <span className={styles.status} data-status={work.status}>{workStatusLabel(locale, work.status)}</span>
          <span>{workKindLabel(locale, work.kind)}</span>
        </span>
        <Heading className={styles.title}>{work.name}</Heading>
        <span className={styles.summary}>{text(locale, ...work.summary)}</span>
        <span className={styles.tags} lang="ko">{work.tags.map((tag) => <span key={tag}>#{tag}</span>)}</span>
        <span className={styles.more}>{text(locale, "Read more", "자세히 보기")} →</span>
      </span>
    </Link>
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
