import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { getLocale } from "@/lib/i18n-server";
import { HostingNav } from "@/components/marketing/site-chrome";
import { AffiliateSection } from "./section";
import styles from "@/app/home.module.css";

export const metadata: Metadata = { title: "Affiliate" };

export default async function AffiliatesPage() {
  const locale = await getLocale();
  const user = await getCurrentUser();
  return (
    <div className={styles.page}>
      <HostingNav locale={locale} signedIn={Boolean(user)} current="affiliates" />
      <main id="main"><AffiliateSection signedIn={Boolean(user)} /></main>
    </div>
  );
}
