import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { getCurrentUser } from "@/lib/current-user";
import { effectivePlan, loadEntitlements } from "@/lib/entitlements";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill, isPlanId, PLANS } from "@/lib/plans";
import { BETA_PATH, BETA_TESTER_PLAN } from "@/lib/notes/beta";
import { getBetaApplication } from "@/lib/notes/beta-server";
import { getNotesSyncSummary } from "@/lib/notes/sync-server";
import { getWork } from "@/lib/works";
import { getActivityFeed } from "@/lib/activity-server";
import { ActivityFeed, type FeedAppStyle } from "@/components/account/activity-feed";
import styles from "../account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: text(locale, "My space", "내 공간"), robots: { index: false, follow: false } };
}

// The home of the signed-in space: one card per app in use. Account and purchases
// are under Settings in the left menu; the public username is a Hosting setting.
export default async function AccountPage() {
  // The layout sends signed-out visitors to log in, but it renders alongside this
  // page, so check here too rather than fail on a missing user.
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=%2Faccount");
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "long" });

  const [loaded, synced, beta, feed] = await Promise.all([
    loadEntitlements(user.id).catch(() => null),
    getNotesSyncSummary(user.id).catch(() => null),
    getBetaApplication(user.id).catch(() => null),
    getActivityFeed(user.id).catch(() => null),
  ]);
  const feedApps = Object.fromEntries((["hosting", "notes", "bambooecho"] as const).map((slug) => {
    const work = getWork(slug)!;
    return [slug, { name: work.name.replace(/^TagWorks /, ""), from: work.art.from, to: work.art.to, mark: work.art.mark }];
  })) as Record<"hosting" | "notes" | "bambooecho", FeedAppStyle>;
  const hosting = loaded?.entitlements.find((item) => item.app === "hosting");
  const notes = loaded?.entitlements.find((item) => item.app === "notes");
  const hostingPlan = hosting && isPlanId(effectivePlan(hosting)) ? PLANS[effectivePlan(hosting) as keyof typeof PLANS].name : null;
  const icon = (slug: "hosting" | "notes") => {
    const work = getWork(slug)!;
    return <span className={styles.appIcon} style={{ "--from": work.art.from, "--to": work.art.to } as CSSProperties} aria-hidden="true">{work.art.mark}</span>;
  };

  return (
    <main className={styles.main}>
      <h1>{tx("My space", "내 공간")}</h1>
      <p className={styles.email}>{user.email}</p>

      <section className={styles.section} aria-labelledby="feed-title">
        <h2 id="feed-title">{tx("Recent", "최근 콘텐츠")}</h2>
        {!feed ? <p className={styles.error} role="alert">{tx("Could not load your recent items. Notes on this device are still shown.", "최근 콘텐츠를 불러오지 못했어요. 이 기기의 메모는 그대로 보여요.")}</p> : null}
        <ActivityFeed initial={feed} userId={user.id} locale={locale} apps={feedApps} />
      </section>

      <section className={styles.section} aria-labelledby="apps-title">
        <h2 id="apps-title">{tx("My apps", "내 앱")}</h2>
        {!loaded ? <p className={styles.error} role="alert">{tx("Could not load your plans. Please try again.", "플랜 정보를 불러오지 못했어요. 다시 시도해 주세요.")}</p> : null}
        <ul className={styles.apps}>
          <li className={styles.app}>
            <div className={styles.appHead}>
              {icon("hosting")}
              <h3><Link prefetch={false} href="/hosting">TagWorks Hosting</Link></h3>
              {hostingPlan ? <span className={styles.plan}>{hostingPlan}</span> : null}
            </div>
            <p className={styles.meta}>{fill(tx("{count} live links", "공개 링크 {count}개"), { count: loaded?.account.liveLinks ?? 0 })}</p>
            <div className={styles.links}>
              <Link prefetch={false} href="/hosting">{tx("Open Hosting", "Hosting 열기")}</Link>
              <Link prefetch={false} href="/hosting/pages/new">{tx("Upload HTML", "HTML 업로드")}</Link>
            </div>
          </li>
          <li className={styles.app}>
            <div className={styles.appHead}>
              {icon("notes")}
              <h3><Link prefetch={false} href="/notes">TagWorks Notes</Link></h3>
              <span className={styles.plan}>
                {notes && effectivePlan(notes) === BETA_TESTER_PLAN
                  ? tx("Beta tester", "베타 테스터")
                  : notes && effectivePlan(notes) !== "free" ? effectivePlan(notes) : tx("Free · beta", "무료 · 베타")}
              </span>
            </div>
            <p className={styles.meta}>
              {synced?.lastSyncedAt
                ? fill(tx("{count} notes in your account · last synced {date}", "계정에 저장된 메모 {count}개 · 마지막 동기화 {date}"), {
                  count: synced.notes, date: date.format(new Date(synced.lastSyncedAt)),
                })
                : tx("Notes are saved on each device. Turn on sync in Notes to use them on your other devices too.", "메모는 기기마다 저장돼요. 노트 화면에서 동기화를 켜면 다른 기기에서도 쓸 수 있어요.")}
            </p>
            <div className={styles.links}>
              <Link prefetch={false} href="/notes">{tx("Open Notes", "노트 열기")}</Link>
              {beta?.status === "applied"
                ? <Link prefetch={false} href={BETA_PATH}>{tx("Beta application sent · edit", "베타 신청 완료 · 수정")}</Link>
                : !beta || beta.status === "withdrawn"
                  ? <Link prefetch={false} href={BETA_PATH}>{tx("Become a beta tester", "베타 테스터 신청")}</Link>
                  : null}
            </div>
          </li>
        </ul>
      </section>
    </main>
  );
}
