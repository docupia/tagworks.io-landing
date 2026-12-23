import type { Metadata } from "next";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { WorkAloneApp } from "./workalone-app";

// Work Alone (beta, 2026-12-23): Web Design Lab 0004 as an everyday to-do app.
// No login: the list is kept in this browser (localStorage), so it belongs to the device.
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: { absolute: text(locale, "Work Alone (beta) | TagWorks", "나홀로 일해 (베타) | TagWorks") },
    description: text(
      locale,
      "A to-do list as an office mini-game. No account: your list stays on this device.",
      "할 일 관리를 사무실 미니게임으로. 계정 없이 쓰고, 할 일은 이 기기에 저장돼요.",
    ),
    // A personal screen: the public page is /labs/workalone.
    robots: { index: false, follow: false },
  };
}

export default async function WorkAlonePage() {
  return <WorkAloneApp locale={await getLocale()} />;
}
