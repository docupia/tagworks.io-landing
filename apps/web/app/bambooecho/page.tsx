import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/site/page-header";
import { SubscribeBox } from "@/components/site/subscribe-form";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getWork } from "@/lib/works";
import home from "../brand-home.module.css";
import labs from "../labs/labs.module.css";

// Bamboo Echo (project 3) is still being planned. This preview page holds its address
// until the app itself is built here; replace this file with the app.

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const work = getWork("bambooecho")!;
  const description = text(locale, ...work.summary);
  return {
    title: { absolute: text(locale, "Bamboo Echo — a bamboo forest for the AI age", "Bamboo Echo — AI 시대의 대나무숲") },
    description,
    alternates: { canonical: "https://tagworks.io/bambooecho" },
    openGraph: { type: "website", siteName: "TagWorks", url: "https://tagworks.io/bambooecho", title: "Bamboo Echo", description },
  };
}

export default async function BambooEchoPreview() {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const work = getWork("bambooecho")!;
  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${labs.intro}`}>
          <PageHeader locale={locale}
            crumbs={[{ label: tx("Labs", "랩스"), href: "/labs" }, { label: "Bamboo Echo" }]}
            title="Bamboo Echo" lead={tx(...work.summary)}>
            <p className={labs.notice} role="status">
              {tx("Still being made. When it opens, you can use it right here at this address.", "아직 만들고 있어요. 공개되면 바로 이 주소에서 쓸 수 있어요.")}
            </p>
            <div className={home.heroActions}>
              <Link prefetch={false} className={home.primary} href="/blog/bamboo-echo-plan">{tx("Read the plan", "기획 소개 글 읽기")}</Link>
              <Link prefetch={false} className={home.secondary} href="/labs/bambooecho">{tx("Read more", "자세히 보기")}</Link>
            </div>
          </PageHeader>
          <SubscribeBox locale={locale} source="bambooecho" />
        </section>
      </main>
    </div>
  );
}
