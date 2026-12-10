import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import Link from "next/link";
import { SubscribeForm } from "@/components/site/subscribe-form";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import home from "../brand-home.module.css";
import works from "../labs/labs.module.css";

type SearchParams = Promise<{ sent?: string; confirmed?: string; unsubscribed?: string; error?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Get new posts by email", "새 글을 메일로 받기");
  return {
    title: { absolute: `${title} | TagWorks` },
    description: tx("An email when new posts and works go up on TagWorks. Unsubscribe any time.", "TagWorks에 새 글과 작품이 올라오면 메일로 알려 드려요. 언제든 구독을 취소할 수 있어요."),
    alternates: { canonical: "https://tagworks.io/subscribe" },
  };
}

export default async function SubscribePage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const params = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  const errors: Record<string, string> = {
    email: tx("Enter a valid email address.", "올바른 이메일 주소를 입력해 주세요."),
    too_many: tx("I already sent several confirmation emails to this address today. Check your inbox and spam folder.", "오늘 이 주소로 확인 메일을 여러 번 보냈어요. 받은편지함과 스팸함을 확인해 주세요."),
    send: tx("The confirmation email could not be sent. Please try again later.", "확인 메일을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요."),
    link: tx("This link is not valid or has expired. Subscribe again to get a new one.", "링크가 올바르지 않거나 기간이 지났어요. 다시 구독하면 새 링크를 보내 드려요."),
  };
  const status = params.sent
    ? tx("Almost done! Open the confirmation email I just sent and click the link. If it isn't there, check your spam folder.", "거의 다 됐어요! 방금 보낸 확인 메일의 링크를 눌러 주세요. 메일이 안 보이면 스팸함도 확인해 주세요.")
    : params.confirmed
      ? tx("You're subscribed. I'll write when there is something new.", "구독이 확인됐어요. 새 소식이 생기면 메일로 알려 드릴게요.")
      : params.unsubscribed
        ? tx("You're unsubscribed. No more emails will be sent.", "구독을 취소했어요. 더 이상 메일을 보내지 않아요.")
        : null;

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${works.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Subscribe", "구독") }]}
            title={tx("Get new posts by email", "새 글을 메일로 받기")}
            lead={tx("An email when new posts and works go up. Not often, and never anything else.", "새 글과 작품이 올라올 때만 메일을 보내요. 자주 보내지 않고, 다른 내용은 보내지 않아요.")} />
          {status ? <p className={works.notice} role="status">{status}</p> : null}
          {params.error && errors[params.error] ? <p className={works.alert} role="alert">{errors[params.error]}</p> : null}
          {params.confirmed || params.sent ? (
            <div className={home.heroActions}>
              <Link prefetch={false} className={home.secondary} href="/blog">{tx("Read the blog", "글 읽기")}</Link>
              <Link prefetch={false} className={home.secondary} href="/">{tx("TagWorks home", "TagWorks 홈")}</Link>
            </div>
          ) : (
            <div className={works.panel}>
              <SubscribeForm locale={locale} source="subscribe" email={user?.email} />
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
