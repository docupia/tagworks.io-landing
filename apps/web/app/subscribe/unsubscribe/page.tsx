import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { isToken, SUBSCRIBE_PATH } from "@/lib/newsletter";
import home from "../../brand-home.module.css";
import works from "../../labs/labs.module.css";
import { unsubscribe } from "../actions";

export const metadata: Metadata = { title: "TagWorks", robots: { index: false } };

// The link in every e-mail opens this page; the button unsubscribes. Mail scanners
// that open links in advance cannot unsubscribe anyone by themselves.
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!isToken(token)) redirect(`${SUBSCRIBE_PATH}?error=link`);
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${works.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Subscribe", "구독"), href: "/subscribe" }, { label: tx("Unsubscribe", "구독 취소") }]}
            title={tx("Unsubscribe", "구독 취소")}
            lead={tx("Press the button and no more emails will be sent to you.", "버튼을 누르면 더 이상 메일을 보내지 않아요.")} />
          <form action={unsubscribe} className={home.heroActions}>
            <input type="hidden" name="token" value={token} />
            <button className={home.primary} style={{ border: 0, cursor: "pointer", font: "inherit", fontWeight: 700 }}>{tx("Unsubscribe", "구독 취소하기")}</button>
          </form>
        </section>
      </main>
    </div>
  );
}
