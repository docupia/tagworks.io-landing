import type { Metadata } from "next";
import { EVERYDAY_COPY } from "@/components/app/everyday-copy";
import { SYNC_COPY } from "@/lib/app-sync/copy";
import { LOCALE_TAGS, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { SUBSCRIPTIONS_COPY } from "./copy";
import type { Currency } from "./subscriptions";
import { SubscriptionsApp } from "./subscriptions-app";

// Subscriptions (beta, 2027-01-01): what is paid every month, and what to cancel.
// The list stays on the device; account sync is opt-in (app/api/subscriptions/sync).

/** The suggested currency for totals; the person can change it in settings. */
const BASE: Record<Locale, Currency> = { ko: "KRW", en: "USD", ja: "JPY", es: "EUR", de: "EUR", zh: "CNY" };

export async function generateMetadata(): Promise<Metadata> {
  const copy = SUBSCRIPTIONS_COPY[await getLocale()];
  return {
    title: { absolute: copy.metaTitle },
    description: copy.metaDescription,
    // A personal screen: the public page is /labs/subscriptions.
    robots: { index: false, follow: false },
  };
}

export default async function SubscriptionsPage() {
  const locale = await getLocale();
  return <SubscriptionsApp copy={SUBSCRIPTIONS_COPY[locale]} common={EVERYDAY_COPY[locale]} syncCopy={SYNC_COPY[locale]} localeTag={LOCALE_TAGS[locale]} baseCurrency={BASE[locale]} />;
}
