import type { Metadata, Viewport } from "next";
import { getLocale } from "@/lib/i18n-server";
import { text } from "@/lib/i18n";
import { getNotesVapid } from "@/lib/notes/push-server";
import { NotesApp } from "./notes-app";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: text(locale, "Notes", "노트"),
    description: text(locale, "Notes and schedule in one place. Add a date tag and the note shows up on your agenda.", "메모와 일정을 한곳에. 날짜 태그를 붙이면 일정에 나타나요."),
    // Its own install identity, separate from the main site's /manifest.webmanifest.
    manifest: "/notes/manifest.webmanifest",
    appleWebApp: { capable: true, title: "TagWorks Notes", statusBarStyle: "default" },
    // Beta: keep it out of search results until launch.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: "#2563eb" };

export default async function NotesPage() {
  const locale = await getLocale();
  // Reminders appear only when VAPID keys are configured (see README: Notes reminders).
  return <NotesApp locale={locale} vapidPublicKey={getNotesVapid()?.publicKey ?? null} />;
}
