import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/site/page-header";
import { WebdesignGallery } from "@/components/webdesign/gallery";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import home from "../brand-home.module.css";
import styles from "./webdesign.module.css";
import { OG_IMAGES } from "@/lib/seo";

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
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: "https://tagworks.io/webdesign", title, description },
  };
}

export default async function WebdesignListPage() {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <PageHeader locale={locale}
            crumbs={[{ label: tx("Labs", "랩스"), href: "/labs" }, { label: tx("Web design", "웹 디자인") }]}
            title={tx("Web design experiments", "웹 디자인 실험")}
            lead={tx(
              "Moving web pages, made one experiment at a time. Each plays in the browser and can be stepped frame by frame to become video material.",
              "실험 하나에 페이지 하나, 움직이는 웹 디자인. 브라우저에서 재생되고, 프레임 단위로 멈춰 세울 수 있어 영상 재료로도 씁니다.",
            )}>
            <p className={styles.about}>
              <Link prefetch={false} href="/labs/webdesign">{tx("About Web Design Lab", "Web Design Lab 소개")} →</Link>
            </p>
          </PageHeader>
        </section>
        <section className={`${home.inner} ${styles.galleryWrap}`}>
          <WebdesignGallery locale={locale} />
        </section>
      </main>
    </div>
  );
}
