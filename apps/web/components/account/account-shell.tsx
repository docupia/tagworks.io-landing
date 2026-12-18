import type { ReactNode } from "react";
import { getSuperAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { projectsInOrder } from "@/lib/works";
import { AccountNav, type NavApp } from "./account-nav";
import styles from "./account-shell.module.css";

/** Labs works kept out of the left menu; they stay on /labs and open at their own address. */
const HIDDEN_FROM_MY_APPS: ReadonlySet<string> = new Set(["bambooecho", "webdesign"]);

/** Labs apps people can use: live, in beta, or an open experiment, minus HIDDEN_FROM_MY_APPS (Bamboo Echo, since 2026-12-16). */
export function myApps(): NavApp[] {
  return projectsInOrder()
    .filter((work) => work.status === "live" || work.status === "beta" || work.status === "experiment")
    .filter((work) => !HIDDEN_FROM_MY_APPS.has(work.slug))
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
 * The space every app sits in (/account/*, /admin, /notes, /hosting/*): my apps on
 * the left, the page on the right. Signed out (Notes works without an account), the
 * menu still lists the apps and offers Log in where Settings would be.
 */
export async function AccountShell({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const user = await getCurrentUser().catch(() => null);
  const isAdmin = user ? Boolean(await getSuperAdmin().catch(() => null)) : false;
  const apps = myApps().map((app) => ({ ...app, badge: app.badge ? tx("Beta", "베타") : undefined }));
  return (
    <div className={styles.shell}>
      <AccountNav apps={apps} isAdmin={isAdmin} signedIn={Boolean(user)} labels={{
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
        login: tx("Log in", "로그인"),
      }} />
      <div className={styles.content}>{children}</div>
    </div>
  );
}
