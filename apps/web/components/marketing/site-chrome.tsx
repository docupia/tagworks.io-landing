import Link from "next/link";
import { text, type Locale } from "@/lib/i18n";
import styles from "./site-chrome.module.css";

type Section = "affiliates" | "contact";

/**
 * TagWorks Hosting's own menu bar, under the site-wide header on the public
 * hosting pages (/hosting, /hosting/affiliates, /hosting/contact).
 */
export function HostingNav({ locale, signedIn, current }: { locale: Locale; signedIn: boolean; current?: Section }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const currentProps = (section: Section) => (current === section ? { "aria-current": "page" as const } : {});
  return (
    <div className={styles.bar}>
      <Link prefetch={false} className={styles.product} href="/hosting">TagWorks Hosting</Link>
      <nav className={styles.links} aria-label={tx("TagWorks Hosting menu", "TagWorks Hosting 메뉴")}>
        <Link prefetch={false} href="/hosting#how">{tx("How it works", "작동 방식")}</Link>
        <Link prefetch={false} href="/hosting#pricing">{tx("Pricing", "요금제")}</Link>
        <Link prefetch={false} href="/hosting#api-mcp">API &amp; MCP</Link>
        <Link prefetch={false} href="/hosting/affiliates" {...currentProps("affiliates")}>{tx("Affiliate", "어필리에이트")}</Link>
        <Link prefetch={false} href="/hosting/contact" {...currentProps("contact")}>{tx("Contact", "문의")}</Link>
      </nav>
      {signedIn
        ? <Link prefetch={false} className={styles.start} href="/hosting/dashboard">{tx("My pages", "내 페이지")}</Link>
        : <Link prefetch={false} className={styles.start} href="/account/signup">{tx("Start free", "무료로 시작하기")}</Link>}
    </div>
  );
}

/** PeerPush listing badge, shown at the end of the hosting landing page. */
export function PeerPushBadge() {
  return (
    <a href="https://peerpush.com/p/tagworks" target="_blank" rel="noopener" className={styles.peerpush}>
      <img src="https://peerpush.com/p/tagworks/badge.png" alt="TagWorks on PeerPush" width={230} height={65} loading="lazy" />
    </a>
  );
}
