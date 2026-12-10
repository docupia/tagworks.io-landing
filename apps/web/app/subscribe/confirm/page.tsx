import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { isToken, SUBSCRIBE_PATH } from "@/lib/newsletter";
import home from "../../brand-home.module.css";
import works from "../../labs/labs.module.css";
import { confirmSubscription } from "../actions";

export const metadata: Metadata = { title: "TagWorks", robots: { index: false } };

// The e-mail link only opens this page; the button confirms. Mail scanners
// that open links in advance can't confirm a subscription by themselves.
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!isToken(token)) redirect(`${SUBSCRIBE_PATH}?error=link`);
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${works.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Subscribe", "구독"), href: "/subscribe" }, { label: tx("Confirm your subscription", "구독 확인") }]}
            title={tx("Confirm your subscription", "구독 확인")}
            lead={tx("Press the button to start getting an email when new posts and works go up.", "버튼을 누르면 새 글과 작품 소식을 메일로 받기 시작해요.")} />
          <form action={confirmSubscription} className={home.heroActions}>
            <input type="hidden" name="token" value={token} />
            <button className={home.primary} style={{ border: 0, cursor: "pointer", font: "inherit", fontWeight: 700 }}>{tx("Confirm subscription", "구독 확인하기")}</button>
          </form>
        </section>
      </main>
    </div>
  );
}
