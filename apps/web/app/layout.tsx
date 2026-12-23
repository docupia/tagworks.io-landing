import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { getLocale } from "@/lib/i18n-server";
import { text } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/current-user";
import { GlobalHeader } from "@/components/site/global-header";
import { RouteProgress } from "@/components/site/route-progress";
import { SiteVisitBeacon } from "./components/site-visit-beacon";
import { OG_IMAGES, SITE_ORIGIN } from "@/lib/seo";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    metadataBase: new URL(SITE_ORIGIN),
    // Pages without their own openGraph take this one; Next fills in their title and description.
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES },
    twitter: { card: "summary_large_image" },
    title: {
      default: text(locale, "TagWorks — latest writing and apps", "TagWorks — 최신 글과 앱"),
      template: "%s · TagWorks",
    },
    description: text(locale, "New posts and apps from TagWorks Labs: tools that cut a little inefficiency, writing on making, thinking and enjoying, and help with integrations, automation and AI.", "TagWorks의 최신 글과 랩스의 새 앱. 비효율을 조금씩 줄이는 도구, 만들기·생각·취향에 관한 글, 그리고 연동·자동화·AI 도입을 함께하는 일."),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const user = await getCurrentUser().catch(() => null);
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>
        {/* The loading bar for clicked links, on every page (it reads the URL, so it waits in Suspense). */}
        <Suspense fallback={null}><RouteProgress /></Suspense>
        <a className="skip-link" href="#content">{text(locale, "Skip to content", "본문으로 바로가기")}</a>
        <GlobalHeader locale={locale} signedIn={Boolean(user)} />
        <div id="content">{children}</div>
        <SiteVisitBeacon />
      </body>
    </html>
  );
}
