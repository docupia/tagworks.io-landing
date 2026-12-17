import type { Metadata } from "next";
import { LOCALE_TAGS } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { SYNC_COPY } from "@/lib/app-sync/copy";
import { ROUTINE_COPY } from "./copy";
import { RoutineApp } from "./routine-app";

// Health Routine (project 5): daily exercise routines and the morning weight.
// Everything for the app lives in this folder, and the records stay on the device; account sync is opt-in (app/api/healthroutine/sync).
export async function generateMetadata(): Promise<Metadata> {
  const copy = ROUTINE_COPY[await getLocale()];
  return {
    title: { absolute: copy.metaTitle },
    description: copy.metaDescription,
    // A personal screen: the public page is /labs/healthroutine.
    robots: { index: false, follow: false },
  };
}

export default async function HealthRoutinePage() {
  const locale = await getLocale();
  return <RoutineApp copy={ROUTINE_COPY[locale]} syncCopy={SYNC_COPY[locale]} localeTag={LOCALE_TAGS[locale]} />;
}
