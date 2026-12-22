import type { Metadata } from "next";
import { getSuperAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/current-user";
import { LOCALE_TAGS } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { BambooApp } from "./bamboo-app";
import { BAMBOO_COPY } from "./copy";
import { drawSequence, loadPosts, todayCount } from "./data";
import { BAMBOO_DAILY_LIMIT, BAMBOO_PAGE_SIZE } from "./rules";
import { OG_IMAGES } from "@/lib/seo";

// Bamboo Echo (project 3): an anonymous bamboo forest. Everything for the app
// lives in this folder; the data is in supabase/migrations/202612140001_bamboo_echo.sql.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const copy = BAMBOO_COPY[await getLocale()];
  return {
    title: { absolute: copy.metaTitle },
    description: copy.metaDescription,
    alternates: { canonical: "https://tagworks.io/bambooecho" },
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: "https://tagworks.io/bambooecho", title: "Bamboo Echo", description: copy.metaDescription },
  };
}

export default async function BambooEchoPage() {
  const locale = await getLocale();
  const [user, admin, order] = await Promise.all([
    getCurrentUser().catch(() => null),
    getSuperAdmin().catch(() => null),
    // A fresh shuffled reading order for every visit; null shows a retry message.
    drawSequence().catch(() => null),
  ]);
  const [posts, written] = await Promise.all([
    order ? loadPosts(order.slice(0, BAMBOO_PAGE_SIZE)).catch(() => []) : Promise.resolve([]),
    user && !admin ? todayCount(user.id).catch(() => null) : Promise.resolve(null),
  ]);

  return (
    <BambooApp
      copy={BAMBOO_COPY[locale]}
      localeTag={LOCALE_TAGS[locale]}
      initialOrder={order}
      initialPosts={posts}
      signedIn={Boolean(user)}
      isAdmin={Boolean(admin)}
      initialRemaining={written === null ? null : Math.max(0, BAMBOO_DAILY_LIMIT - written)}
      loginHref="/account/login?next=%2Fbambooecho"
    />
  );
}
