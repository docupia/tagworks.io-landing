import Link from "next/link";
import { LOCALE_TAGS, text, type Locale } from "@/lib/i18n";
import { webdesignsNewestFirst } from "@/lib/webdesign";
import { KineticTitle } from "./kinetic/kinetic-title";
import { WebdesignPreview } from "./preview";
import styles from "./gallery.module.css";

/**
 * Experiments, newest first, with a still of each. Every one on /webdesign and /labs/webdesign;
 * the newest few (`limit`) on the home page. `kinetic`: titles burst into a speech bubble on
 * hover (0012) — only on /labs/webdesign; off on the home page and /webdesign (2026-12-23).
 */
export function WebdesignGallery({ locale, headingLevel = 2, limit, kinetic = false }: { locale: Locale; headingLevel?: 2 | 3; limit?: number; kinetic?: boolean }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <ol className={styles.gallery}>
      {webdesignsNewestFirst().slice(0, limit).map((item) => (
        <li key={item.id}>
          <Link prefetch={false} href={`/webdesign/${item.id}`} className={styles.card} data-kinetic-host={kinetic || undefined}>
            <WebdesignPreview id={item.id} poster={item.poster} locale={locale} />
            <span className={styles.body}>
              <span className={styles.meta}>
                <span className={styles.number}>{item.id}</span>
                {item.interactive ? <span className={styles.badge}>{tx("Interactive", "인터랙티브")}</span> : null}
                <time dateTime={item.made}>{date.format(new Date(`${item.made}T00:00:00Z`))}</time>
              </span>
              <Heading className={styles.title}>{kinetic ? <KineticTitle text={tx(...item.title)} mode="bubble" /> : tx(...item.title)}</Heading>
              <span className={limit ? `${styles.summary} ${styles.clamp}` : styles.summary}>{tx(...item.summary)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
