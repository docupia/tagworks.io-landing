import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAccountPlan } from "@/lib/account-plan";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { BrandMark } from "@/components/marketing/brand-mark";
import { LanguageSwitcher } from "./language-switcher";
import { MemberAccountMenu, MemberNav } from "./member-nav";
import styles from "./member-shell.module.css";

export async function MemberShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login");
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const email = user.email ?? "";
  const superAdmin = (await getAccountPlan(user.id).catch(() => null))?.superAdmin ?? false;

  return <div className={styles.shell}>
    <header className={styles.topbar}>
      <Link className={`brand ${styles.brand}`} href="/hosting/dashboard" aria-label={tx("My pages", "내 페이지")}>
        <BrandMark /><span>TagWorks</span>
      </Link>
      <MemberNav
        label={tx("Main navigation", "주요 메뉴")}
        items={[
          { href: "/hosting/dashboard", label: tx("My pages", "내 페이지"), icon: "pages" },
          { href: "/hosting/dashboard/api-keys", label: "API & MCP", icon: "api" },
          { href: "/hosting/billing", label: tx("Plans", "플랜"), icon: "plans" },
          { href: "/hosting/dashboard/affiliates", label: tx("Affiliate", "어필리에이트"), icon: "affiliate" },
        ]}
      />
      <MemberAccountMenu label={tx("Account menu", "계정 메뉴")} initial={(email[0] ?? "?").toUpperCase()}>
        <span className={styles.email}>{email}</span>
        <Link className={styles.menuItem} href="/account">{tx("My account", "내 계정")}</Link>
        <Link className={styles.menuItem} href="/">{tx("TagWorks home", "TagWorks 홈")}</Link>
        <Link className={styles.menuItem} href="/account/profile">{tx("Public username", "공개 사용자명")}</Link>
        {superAdmin ? <Link className={styles.menuItem} href="/admin">{tx("Admin", "관리자")}</Link> : null}
        <LanguageSwitcher locale={locale} />
        <form action="/auth/signout" method="post">
          <button className={styles.menuItem}>{tx("Log out", "로그아웃")}</button>
        </form>
      </MemberAccountMenu>
    </header>
    <div className={styles.content}>{children}</div>
  </div>;
}
