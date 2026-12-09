import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { LanguageSwitcher } from "@/app/components/language-switcher";
import { BrandMark } from "@/components/marketing/brand-mark";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import styles from "../account.module.css";

// Signed-in account area shared by every TagWorks app (/account, /account/profile).
// The login and sign-up screens live next to this group and stay public.
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=%2Faccount");
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.inner}>
          <Link prefetch={false} href="/" className={styles.brand} aria-label={tx("TagWorks home", "TagWorks 홈")}>
            <BrandMark className={styles.mark} />
            <span>TagWorks</span>
          </Link>
          <nav className={styles.nav} aria-label={tx("Account", "계정")}>
            <Link prefetch={false} href="/account">{tx("My account", "내 계정")}</Link>
            <Link prefetch={false} href="/hosting/dashboard">TagWorks Hosting</Link>
            <Link prefetch={false} href="/notes">TagWorks Notes</Link>
          </nav>
        </div>
      </header>
      <div className={styles.inner}>{children}</div>
      <footer className={`${styles.inner} ${styles.footer}`}>
        <LanguageSwitcher locale={locale} />
        <form action="/auth/signout" method="post">
          <button className={styles.textButton}>{tx("Log out", "로그아웃")}</button>
        </form>
      </footer>
    </div>
  );
}
