import type { Metadata } from "next";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { MatchaApp } from "@/components/matcha/matcha-app";

// TagWorks Matcha (2026-12-23): a made-up tea brand, a Web Design Lab page of its own.
// Not listed in the lab, the galleries or the sitemap, and kept out of search.
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: { absolute: "TagWorks Matcha" },
    description: text(
      locale,
      "Watch the name fill with matcha, then whisk your own bowl. A made-up tea brand by the TagWorks Web Design Lab.",
      "이름에 말차가 차오르고, 직접 한 잔을 저어 봐요. TagWorks 웹디자인 랩이 만든 가상 말차 브랜드예요.",
    ),
    robots: { index: false, follow: false },
  };
}

export default async function MatchaPage() {
  return <MatchaApp locale={await getLocale()} />;
}
