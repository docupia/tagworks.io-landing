import type { Metadata } from "next";
import { EVERYDAY_COPY } from "@/components/app/everyday-copy";
import { LOCALE_TAGS } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { HEALTH_RECORD_COPY } from "./copy";
import { HealthRecordApp } from "./healthrecord-app";

// Health Record (beta, 2027-01-01): illnesses, injuries, operations and allergies with their timeline.
// Device only, on purpose: health data is sensitive, and the site has no privacy policy or
// separate consent for it yet. Add account sync only together with those.
export async function generateMetadata(): Promise<Metadata> {
  const copy = HEALTH_RECORD_COPY[await getLocale()];
  return {
    title: { absolute: copy.metaTitle },
    description: copy.metaDescription,
    // A personal screen: the public page is /labs/healthrecord.
    robots: { index: false, follow: false },
  };
}

export default async function HealthRecordPage() {
  const locale = await getLocale();
  return <HealthRecordApp copy={HEALTH_RECORD_COPY[locale]} common={EVERYDAY_COPY[locale]} localeTag={LOCALE_TAGS[locale]} />;
}
