import type { CSSProperties, ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppBar } from "@/components/app/app-bar";
import bar from "@/components/app/app-bar.module.css";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

// Hosting's inner screens (/hosting/pages/*: upload, edit, analytics) under the same
// app bar as /hosting: "Hosting" leads back to My pages, "+ Upload HTML", Settings.
export async function HostingShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login");
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={bar.app} style={{ "--app-width": "1120px" } as CSSProperties}>
      <AppBar title="Hosting" titleHref="/hosting"
        action={{ href: "/hosting/pages/new", label: tx("Upload HTML", "HTML 업로드") }}
        settingsHref="/hosting?settings=1" settingsLabel={tx("Settings", "설정")} />
      {children}
    </div>
  );
}
