import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { WORKS } from "@/lib/works";
import { BrandFooter, BrandHeader } from "../brand-chrome";
import home from "../brand-home.module.css";
import styles from "./works.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Works — what I have made | TagWorks", "만든 것 | TagWorks");
  const description = tx(
    "Apps and tools I have built and run: TagWorks Hosting and TagWorks Notes, with why each was made.",
    "직접 만들어 운영하는 앱과 도구. TagWorks Hosting과 TagWorks Notes, 그리고 각각을 만든 이유.",
  );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://tagworks.io/works" },
    openGraph: { type: "website", siteName: "TagWorks", url: "https://tagworks.io/works", title, description },
  };
}

export default async function WorksPage() {
  const locale = await getLocale();
  const user = await getCurrentUser();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={home.page}>
      <a className="skip-link" href="#main">{tx("Skip to content", "본문으로 바로가기")}</a>
      <BrandHeader locale={locale} signedIn={Boolean(user)} current="works" />
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <p className={home.eyebrow}>{tx("Works", "만든 것")}</p>
          <h1>{tx("What I have made so far", "지금까지 만든 것")}</h1>
          <p className={home.lead}>
            {tx(
              "Each one I planned, built and run myself. Open one to see why it was made and what it does.",
              "모두 기획부터 개발, 운영까지 직접 하고 있어요. 하나씩 열어 보면 왜 만들었는지, 무엇을 하는지 볼 수 있어요.",
            )}
          </p>
          <ul className={home.works}>
            {WORKS.map((work) => (
              <li key={work.slug}>
                <Link prefetch={false} href={`/works/${work.slug}`} className={home.work}>
                  <span className={`${home.status}${work.status === "live" ? ` ${home.live}` : ""}`}>
                    {work.status === "live" ? tx("Live", "운영 중") : tx("Beta", "베타")}
                  </span>
                  <h2 className={home.workTitle}>{work.name}</h2>
                  <p>{tx(...work.summary)}</p>
                  <span className={home.more}>{tx("Read more", "자세히 보기")} →</span>
                </Link>
              </li>
            ))}
            <li>
              <Link prefetch={false} href="/blog" className={`${home.work} ${home.next}`}>
                <span className={home.status}>{tx("In the workshop", "만드는 중")}</span>
                <h2 className={home.workTitle}>{tx("The next thing on the shelf", "다음 진열품")}</h2>
                <p>{tx("New things show up on the blog first, while they are being made.", "새로 만드는 것은 만드는 과정부터 블로그에 먼저 올라와요.")}</p>
                <span className={home.more}>{tx("Read the blog", "글 읽기")} →</span>
              </Link>
            </li>
          </ul>
        </section>
      </main>
      <BrandFooter locale={locale} />
    </div>
  );
}
