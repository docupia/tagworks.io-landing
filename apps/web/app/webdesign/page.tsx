import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/site/page-header";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { webdesignsNewestFirst } from "@/lib/webdesign";
import home from "../brand-home.module.css";
import styles from "./webdesign.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Web design experiments | TagWorks", "웹 디자인 실험 | TagWorks");
  const description = tx(
    "Moving web pages, made one experiment at a time. Each plays in the browser and can be stepped frame by frame to become video material.",
    "실험 하나에 페이지 하나, 움직이는 웹 디자인. 브라우저에서 재생되고, 프레임 단위로 멈춰 세울 수 있어 영상 재료로도 씁니다.",
  );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://tagworks.io/webdesign" },
    openGraph: { type: "website", siteName: "TagWorks", url: "https://tagworks.io/webdesign", title, description },
  };
}

export default async function WebdesignListPage() {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const items = webdesignsNewestFirst();

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Web design", "웹 디자인") }]}
            title={tx("Web design experiments", "웹 디자인 실험")}
            lead={tx(
              "Moving web pages, made one experiment at a time. Each plays in the browser and can be stepped frame by frame to become video material.",
              "실험 하나에 페이지 하나, 움직이는 웹 디자인. 브라우저에서 재생되고, 프레임 단위로 멈춰 세울 수 있어 영상 재료로도 씁니다.",
            )} />
          <ol className={styles.list}>
            {items.map((item) => (
              <li key={item.id}>
                <Link prefetch={false} href={`/webdesign/${item.id}`} className={styles.item}>
                  <span className={styles.number}>{item.id}</span>
                  <span className={styles.itemBody}>
                    <strong className={styles.itemTitle}>{tx(...item.title)}</strong>
                    <span className={styles.itemSummary}>{tx(...item.summary)}</span>
                    <time className={styles.itemDate} dateTime={item.made}>{date.format(new Date(`${item.made}T00:00:00Z`))}</time>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
