import Link from "next/link";
import { LanguageSwitcher } from "@/app/components/language-switcher";
import { BrandMark } from "@/components/marketing/brand-mark";
import { text, type Locale } from "@/lib/i18n";
import { GlobalHeaderLink } from "./global-header-link";
import styles from "./global-header.module.css";

// The one header of tagworks.io, rendered by the root layout on every page
// (brand pages, hosting, notes, account, admin): logo, the public menu, language, log in / account.
// App-specific menus (hosting, notes) sit below it as their own bars. There is no shared footer.
export function GlobalHeader({ locale, signedIn }: { locale: Locale; signedIn: boolean }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <header className={styles.header}>
      <Link prefetch={false} href="/" className={styles.brand} aria-label={tx("TagWorks home", "TagWorks 홈")}>
        <BrandMark className={styles.mark} />
        <span className={styles.wordmark}>TagWorks</span>
      </Link>
      <nav className={styles.nav} aria-label={tx("Main navigation", "주요 메뉴")}>
        {/* Public menu (2026-12-16): Hosting | Everyday Apps | Labs | Blog | Request a Website (/consulting,
            renamed from Consulting 2026-12-18). Hosting, the paid product, is reached directly, not through Labs. */}
        <GlobalHeaderLink href="/hosting" className={styles.link}>{tx("Hosting", "호스팅")}</GlobalHeaderLink>
        <GlobalHeaderLink href="/everyday-apps" className={styles.link}>{tx("Everyday Apps", "생활 앱")}</GlobalHeaderLink>
        <GlobalHeaderLink href="/labs" className={styles.link}>{tx("Labs", "랩스")}</GlobalHeaderLink>
        <GlobalHeaderLink href="/blog" className={styles.link}>{tx("Blog", "블로그")}</GlobalHeaderLink>
        <GlobalHeaderLink href="/consulting" className={styles.link}>{tx("Request a Website", "웹사이트 개발 의뢰")}</GlobalHeaderLink>
      </nav>
      <div className={styles.end}>
        <LanguageSwitcher locale={locale} variant="header" />
        {signedIn
          ? (
            <GlobalHeaderLink href="/account" className={styles.account}>
              <svg className={styles.accountIcon} viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.3 3.9-5 7-5s5.8 1.7 7 5" />
              </svg>
              <span className={styles.accountLabel}>{tx("My account", "내 계정")}</span>
            </GlobalHeaderLink>
          )
          : <Link prefetch={false} href="/account/login?next=%2Faccount" className={styles.account}>{tx("Log in", "로그인")}</Link>}
      </div>
    </header>
  );
}
