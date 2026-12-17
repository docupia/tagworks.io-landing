import type { Metadata } from "next";
import { LOCALE_TAGS } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { AccountBookApp } from "./accountbook-app";
import { ACCOUNT_BOOK_COPY } from "./copy";
import { SYNC_COPY } from "@/lib/app-sync/copy";

// Account Book (project 4): a household account book that books the month's misc
// budget as spent up front. Everything for the app lives in this folder, and the
// book itself is kept on the device; account sync is opt-in (app/api/accountbook/sync).
export async function generateMetadata(): Promise<Metadata> {
  const copy = ACCOUNT_BOOK_COPY[await getLocale()];
  return {
    title: { absolute: copy.metaTitle },
    description: copy.metaDescription,
    // A personal screen: the public page is /labs/accountbook.
    robots: { index: false, follow: false },
  };
}

export default async function AccountBookPage() {
  const locale = await getLocale();
  return <AccountBookApp copy={ACCOUNT_BOOK_COPY[locale]} syncCopy={SYNC_COPY[locale]} localeTag={LOCALE_TAGS[locale]} />;
}
