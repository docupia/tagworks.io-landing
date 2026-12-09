import Link from "next/link";
import { LanguageSwitcher } from "@/app/components/language-switcher";
import { BrandMark } from "@/components/marketing/brand-mark";
import { text, type Locale } from "@/lib/i18n";
import styles from "./brand-home.module.css";

// Header and footer of the personal brand pages: home (/), /works and /blog.
// The hosting service keeps its own (components/marketing/site-chrome.tsx).

type Section = "works" | "blog";

export function BrandHeader({ locale, signedIn, current }: { locale: Locale; signedIn: boolean; current?: Section }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const currentProps = (section: Section) => (current === section ? { "aria-current": "page" as const } : {});
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link prefetch={false} href="/" className={styles.brand} aria-label={tx("TagWorks home", "TagWorks 홈")}>
          <BrandMark className={styles.mark} />
          <span>TagWorks</span>
        </Link>
        <nav className={styles.nav} aria-label={tx("Main navigation", "주요 메뉴")}>
          <Link prefetch={false} href="/works" {...currentProps("works")}>{tx("Works", "만든 것")}</Link>
          <Link prefetch={false} href="/blog" {...currentProps("blog")}>{tx("Blog", "블로그")}</Link>
          {signedIn
            ? <Link prefetch={false} href="/account">{tx("My account", "내 계정")}</Link>
            : <Link prefetch={false} href="/account/login?next=%2Faccount">{tx("Log in", "로그인")}</Link>}
        </nav>
      </div>
    </header>
  );
}

export function BrandFooter({ locale }: { locale: Locale }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <footer className={styles.footer}>
      <div className={`${styles.inner} ${styles.footerInner}`}>
        <span>© {new Date().getFullYear()} TagWorks</span>
        <nav className={styles.footerLinks} aria-label={tx("Footer", "하단 메뉴")}>
          <Link prefetch={false} href="/works">{tx("Works", "만든 것")}</Link>
          <Link prefetch={false} href="/hosting">TagWorks Hosting</Link>
          <Link prefetch={false} href="/notes">TagWorks Notes</Link>
          <Link prefetch={false} href="/blog">{tx("Blog", "블로그")}</Link>
        </nav>
        <LanguageSwitcher locale={locale} />
      </div>
    </footer>
  );
}
