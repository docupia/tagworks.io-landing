import Link from "next/link";
import type { ReactNode } from "react";
import { text, type Locale } from "@/lib/i18n";
import styles from "./page-header.module.css";

export type Crumb = { label: ReactNode; href?: string; lang?: string };

/**
 * The one header for every second-level page (Labs, Labs → Notes, Blog, a post,
 * Consulting, Subscribe…): breadcrumb from Home, optional kicker, title, lead,
 * then whatever the page adds (facts, buttons, filters) as children.
 */
export function PageHeader({ locale, crumbs, kicker, title, lead, lang, wide = false, children }: {
  locale: Locale;
  /** Path after Home; the last one is the current page (no link). */
  crumbs: Crumb[];
  kicker?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  /** Language of title and lead when it differs from the page (e.g. a Korean post). */
  lang?: string;
  /** Let a short title and lead run the full page width, so each stays on one line on a PC (Blog). */
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className={wide ? `${styles.header} ${styles.wide}` : styles.header}>
      <nav className={styles.crumbs} aria-label={text(locale, "Breadcrumb", "이동 경로")}>
        <ol>
          <li><Link prefetch={false} href="/">{text(locale, "Home", "홈")}</Link></li>
          {crumbs.map((crumb, index) => (
            <li key={index} lang={crumb.lang}>
              {crumb.href && index < crumbs.length - 1
                ? <Link prefetch={false} href={crumb.href}>{crumb.label}</Link>
                : <span aria-current="page">{crumb.label}</span>}
            </li>
          ))}
        </ol>
      </nav>
      {kicker ? <p className={styles.kicker}>{kicker}</p> : null}
      <div lang={lang}>
        <h1 className={styles.title}>{title}</h1>
        {lead ? <p className={styles.lead}>{lead}</p> : null}
      </div>
      {children}
    </header>
  );
}

/** The one heading for sections on the home page (and section-like blocks on other pages). */
export function SectionHeader({ id, title, lead, more }: {
  id: string;
  title: ReactNode;
  lead?: ReactNode;
  more?: { href: string; label: ReactNode };
}) {
  return (
    <div className={styles.sectionHeader}>
      <div>
        <h2 id={id} className={styles.sectionTitle}>{title}</h2>
        {lead ? <p className={styles.sectionLead}>{lead}</p> : null}
      </div>
      {more ? <Link prefetch={false} className={styles.more} href={more.href}>{more.label} →</Link> : null}
    </div>
  );
}
