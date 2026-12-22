import type { Metadata } from "next";
import Link from "next/link";
import grid from "@/components/site/card-grid.module.css";
import { PageHeader } from "@/components/site/page-header";
import { EverydayAppCard } from "@/components/site/work-card";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { everydayApps } from "@/lib/works";
import home from "../brand-home.module.css";
import labs from "../labs/labs.module.css";
import { OG_IMAGES } from "@/lib/seo";

// Everyday Apps (2026-12-16): the apps people can use today (Notes, Account Book, Health Routine),
// each card opening the app itself. Same WORKS data as Labs, so a beta reads the same in both places.
// Labs keeps everything, including experiments and works in progress.

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Everyday Apps — small tools for everyday life | TagWorks", "생활 앱 | TagWorks");
  const description = tx(
    "Take notes, track spending, and stay on top of your routines. TagWorks Notes, Account Book and Health Routine, free to use in your browser.",
    "메모하고, 지출을 관리하고, 매일의 루틴을 챙기세요. TagWorks Notes, 가계부, 건강루틴 관리기를 브라우저에서 무료로 써 보세요.",
  );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://tagworks.io/everyday-apps" },
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: "https://tagworks.io/everyday-apps", title, description },
  };
}

export default async function EverydayAppsPage() {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${labs.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Everyday Apps", "생활 앱") }]}
            title={tx("Small tools for everyday life.", "일상을 위한 작은 도구들.")}
            lead={tx(
              "Take notes, track spending, and stay on top of your routines.",
              "메모하고, 지출을 관리하고, 매일의 루틴을 챙기세요.",
            )} />
          <ul className={grid.grid}>
            {everydayApps().map((work) => <li key={work.slug}><EverydayAppCard work={work} locale={locale} /></li>)}
          </ul>
          <p className={labs.empty}>
            {tx("Looking for betas and experiments?", "베타와 실험 중인 앱이 궁금하다면?")}{" "}
            <Link prefetch={false} href="/labs">{tx("See everything in Labs", "랩스에서 전부 보기")} →</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
