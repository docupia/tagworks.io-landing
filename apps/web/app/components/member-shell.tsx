import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { MemberNav } from "./member-nav";
import styles from "./member-shell.module.css";

// Signed-in TagWorks Hosting screens (and /admin). The site-wide header from the root
// layout sits on top; this adds Hosting's own menu: a bar on desktop, tabs at the bottom on phones.
export async function MemberShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login");
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);

  return <div className={styles.shell}>
    <div className={styles.topbar}>
      <Link className={styles.product} href="/hosting/dashboard">TagWorks Hosting</Link>
      <MemberNav
        label={tx("TagWorks Hosting menu", "TagWorks Hosting 메뉴")}
        items={[
          { href: "/hosting/dashboard", label: tx("My pages", "내 페이지"), icon: "pages" },
          { href: "/hosting/dashboard/api-keys", label: "API & MCP", icon: "api" },
          { href: "/hosting/billing", label: tx("Plans", "플랜"), icon: "plans" },
          { href: "/hosting/dashboard/affiliates", label: tx("Affiliate", "어필리에이트"), icon: "affiliate" },
        ]}
      />
    </div>
    <div className={styles.content}>{children}</div>
  </div>;
}
