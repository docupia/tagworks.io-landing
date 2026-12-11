import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { effectivePlan, loadEntitlements, type Entitlement } from "@/lib/entitlements";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill, isPlanId, PLANS } from "@/lib/plans";
import { BETA_TESTER_PLAN } from "@/lib/notes/beta";
import styles from "../../account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: text(locale, "Purchases", "구매 관리"), robots: { index: false, follow: false } };
}

// Settings → Purchases: each app's plan and where to change it.
export default async function PurchasesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=%2Faccount%2Fpurchases");
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "long" });
  const loaded = await loadEntitlements(user.id).catch(() => null);
  const hosting = loaded?.entitlements.find((item) => item.app === "hosting");
  const notes = loaded?.entitlements.find((item) => item.app === "notes");
  const hostingPlan = hosting && isPlanId(effectivePlan(hosting)) ? PLANS[effectivePlan(hosting) as keyof typeof PLANS].name : PLANS.free.name;

  const statusLine = (entitlement: Entitlement | undefined) => {
    if (!entitlement?.periodEnd) return tx("No renewal: this plan has no end date.", "갱신 없음: 기간 제한이 없는 플랜이에요.");
    const when = date.format(new Date(entitlement.periodEnd));
    if (entitlement.status === "cancelled") return fill(tx("Cancelled · works until {date}", "해지됨 · {date}까지 이용"), { date: when });
    if (entitlement.status === "expired") return fill(tx("Ended on {date}", "{date}에 종료됨"), { date: when });
    return fill(tx("Renews on {date}", "다음 갱신일 {date}"), { date: when });
  };

  return (
    <main className={styles.main}>
      <h1>{tx("Purchases", "구매 관리")}</h1>
      <p className={styles.email}>{tx("Payments are handled by PayPal.", "결제는 PayPal에서 처리돼요.")}</p>
      {!loaded ? <p className={styles.error} role="alert">{tx("Could not load your plans. Please try again.", "플랜 정보를 불러오지 못했어요. 다시 시도해 주세요.")}</p> : null}
      <ul className={`${styles.apps} ${styles.section}`}>
        <li className={styles.app}>
          <div className={styles.appHead}>
            <h3>TagWorks Hosting</h3>
            <span className={styles.plan}>{hostingPlan}</span>
          </div>
          <p className={styles.meta}>{statusLine(hosting)}</p>
          <div className={styles.links}>
            <Link prefetch={false} href="/hosting/billing">{tx("Change plan or cancel", "플랜 변경·해지")}</Link>
            <Link prefetch={false} href="/labs/hosting#pricing">{tx("Compare plans", "요금제 비교")}</Link>
          </div>
        </li>
        <li className={styles.app}>
          <div className={styles.appHead}>
            <h3>TagWorks Notes</h3>
            <span className={styles.plan}>
              {notes && effectivePlan(notes) === BETA_TESTER_PLAN ? tx("Beta tester", "베타 테스터") : tx("Free · beta", "무료 · 베타")}
            </span>
          </div>
          <p className={styles.meta}>
            {tx("Notes has no paid plan yet. When paid features arrive, beta testers get a year free.", "Notes에는 아직 유료 플랜이 없어요. 유료 기능이 생기면 베타 테스터는 1년 무료예요.")}
          </p>
        </li>
      </ul>
    </main>
  );
}
