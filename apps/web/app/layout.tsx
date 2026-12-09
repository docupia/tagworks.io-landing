import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale } from "@/lib/i18n-server";
import { text } from "@/lib/i18n";
import { brandCopy } from "@/lib/brand-copy";
import { getCurrentUser } from "@/lib/current-user";
import { GlobalHeader } from "@/components/site/global-header";
import { SiteVisitBeacon } from "./components/site-visit-beacon";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const brand = brandCopy[locale];
  return {
    title: {
      default: `TagWorks — ${brand.title}`,
      template: "%s · TagWorks",
    },
    description: brand.description,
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
