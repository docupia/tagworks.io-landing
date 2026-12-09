import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { BrandFooter, BrandHeader } from "./brand-chrome";
import home from "./brand-home.module.css";

export const metadata: Metadata = { title: "404", robots: { index: false } };

export default async function NotFound() {
  const locale = await getLocale();
  const user = await getCurrentUser().catch(() => null);
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={home.page}>
      <BrandHeader locale={locale} signedIn={Boolean(user)} />
      <main id="main" className={`${home.inner} ${home.hero}`}>
        <p className={home.eyebrow}>404</p>
        <h1>{tx("This page isn't here.", "찾는 페이지가 없어요.")}</h1>
        <p className={home.lead}>
          {tx("The address may have changed, or the page was taken down. These might help:", "주소가 바뀌었거나 내려간 페이지예요. 여기서 다시 찾아보세요.")}
        </p>
        <div className={home.heroActions}>
          <Link prefetch={false} className={home.primary} href="/">{tx("TagWorks home", "TagWorks 홈")}</Link>
          <Link prefetch={false} className={home.secondary} href="/works">{tx("Works", "만든 것")}</Link>
          <Link prefetch={false} className={home.secondary} href="/blog">{tx("Blog", "블로그")}</Link>
        </div>
      </main>
      <BrandFooter locale={locale} />
    </div>
  );
}
