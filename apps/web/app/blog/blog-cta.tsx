import Link from "next/link";
import { text, type Locale } from "@/lib/i18n";
import type { Work } from "@/lib/works";
import styles from "./blog.module.css";

export function BlogCta({ locale }: { locale: Locale }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <section className={styles.cta}>
      <h2>{tx("Give your page a link", "페이지에 링크를 달아 보세요")}</h2>
      <p>{tx("Free forever for your first link. No card needed.", "첫 링크는 계속 무료예요. 카드 등록도 필요 없어요.")}</p>
      <Link prefetch={false} className={styles.ctaButton} href="/account/signup?utm_source=blog&utm_medium=guide">
        {tx("Start free", "무료로 시작하기")}
      </Link>
    </section>
  );
}

/** Ending of a story post: try the work it is about, or read more about it. */
export function WorkCta({ locale, work }: { locale: Locale; work: Work }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <section className={styles.cta}>
      <h2>{work.name}</h2>
      <p>{tx(...work.summary)}</p>
      <Link prefetch={false} className={styles.ctaButton} href={work.href}>{tx(...work.open)}</Link>{" "}
      <Link prefetch={false} className={styles.ctaLink} href={`/works/${work.slug}`}>{tx("About this work", "이 작품 소개")} →</Link>
    </section>
  );
}
