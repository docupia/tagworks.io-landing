import Link from "next/link";
import { LOCALE_TAGS, text, type Locale } from "@/lib/i18n";
import { webdesignsNewestFirst } from "@/lib/webdesign";
import { WebdesignPreview } from "./preview";
import styles from "./gallery.module.css";

/** Every experiment, newest first, with a still of each. Used on /webdesign and /labs/webdesign. */
export function WebdesignGallery({ locale, headingLevel = 2 }: { locale: Locale; headingLevel?: 2 | 3 }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <ol className={styles.gallery}>
      {webdesignsNewestFirst().map((item) => (
        <li key={item.id}>
          <Link prefetch={false} href={`/webdesign/${item.id}`} className={styles.card}>
            <WebdesignPreview id={item.id} poster={item.poster} locale={locale} />
            <span className={styles.body}>
              <span className={styles.meta}>
                <span className={styles.number}>{item.id}</span>
                {item.interactive ? <span className={styles.badge}>{tx("Interactive", "인터랙티브")}</span> : null}
                <time dateTime={item.made}>{date.format(new Date(`${item.made}T00:00:00Z`))}</time>
              </span>
              <Heading className={styles.title}>{tx(...item.title)}</Heading>
              <span className={styles.summary}>{tx(...item.summary)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
