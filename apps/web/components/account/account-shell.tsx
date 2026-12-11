import type { ReactNode } from "react";
import { getSuperAdmin } from "@/lib/admin";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { projectsInOrder } from "@/lib/works";
import { AccountNav, type NavApp } from "./account-nav";
import styles from "./account-shell.module.css";

/** Labs apps people can use: live or in beta. */
export function myApps(): NavApp[] {
  return projectsInOrder()
    .filter((work) => work.status === "live" || work.status === "beta")
    .map((work) => ({
      slug: work.slug,
      name: work.name.replace(/^TagWorks /, ""),
      href: work.href,
      badge: work.status === "beta" ? "beta" : undefined,
      from: work.art.from,
      to: work.art.to,
      mark: work.art.mark,
    }));
}

/**
 * The signed-in space (/account/*, /admin): my apps on the left, the page on the right.
 * Callers check sign-in themselves (the layouts redirect first).
 */
export async function AccountShell({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const isAdmin = Boolean(await getSuperAdmin().catch(() => null));
  const apps = myApps().map((app) => ({ ...app, badge: app.badge ? tx("Beta", "베타") : undefined }));
  return (
    <div className={styles.shell}>
      <AccountNav apps={apps} isAdmin={isAdmin} labels={{
        myApps: tx("My apps", "내 앱"),
        space: tx("My space", "내 공간"),
        collapse: tx("Fold the menu", "메뉴 접기"),
        expand: tx("Unfold the menu", "메뉴 펼치기"),
        settings: tx("Settings", "설정"),
        account: tx("Account", "계정 관리"),
        purchases: tx("Purchases", "구매 관리"),
        admin: tx("Admin", "관리자"),
        logout: tx("Log out", "로그아웃"),
        browse: tx("Browse Labs", "랩스 둘러보기"),
      }} />
      <div className={styles.content}>{children}</div>
    </div>
  );
}
