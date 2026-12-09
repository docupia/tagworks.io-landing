import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale } from "@/lib/i18n-server";
import { text } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/current-user";
import { GlobalHeader } from "@/components/site/global-header";
import { SiteVisitBeacon } from "./components/site-visit-beacon";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: {
      default: text(locale, "TagWorks — a developer of 25 years who can't stand inefficiency", "TagWorks — 비효율을 보면 못 참는 25년차 개발자"),
      template: "%s · TagWorks",
    },
    description: text(locale, "A developer of 25 years who can't stand inefficiency. I studied law, and this is where I work out better ways with AI.", "비효율을 보면 못 참는 25년차 개발자. 법학을 공부했고, AI와 함께 더 나은 방법을 만들어 보는 곳."),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const user = await getCurrentUser().catch(() => null);
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#content">{text(locale, "Skip to content", "본문으로 바로가기")}</a>
        <GlobalHeader locale={locale} signedIn={Boolean(user)} />
        <div id="content">{children}</div>
        <SiteVisitBeacon />
      </body>
    </html>
  );
}
