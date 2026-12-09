import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { getPublisherUrl } from "@/lib/env";
import { effectivePlan, loadEntitlements, type Entitlement } from "@/lib/entitlements";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill, isPlanId, PLANS } from "@/lib/plans";
import { BETA_PATH, BETA_TESTER_PLAN } from "@/lib/notes/beta";
import { getBetaApplication } from "@/lib/notes/beta-server";
import { getNotesSyncSummary } from "@/lib/notes/sync-server";
import { getPublicUsername } from "@/lib/public-username";
import styles from "../account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: text(locale, "My account", "내 계정"), robots: { index: false, follow: false } };
}

export default async function AccountPage() {
  const user = (await getCurrentUser())!; // the layout already sent signed-out visitors to /account/login
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "long" });

  const [loaded, username, synced, beta] = await Promise.all([
    loadEntitlements(user.id).catch(() => null),
    getPublicUsername(user.id).catch(() => null),
    getNotesSyncSummary(user.id).catch(() => null),
    getBetaApplication(user.id).catch(() => null),
  ]);

  const statusLine = (entitlement: Entitlement) => {
    if (!entitlement.periodEnd) return null;
    const when = date.format(new Date(entitlement.periodEnd));
    if (entitlement.status === "cancelled") return fillDate(tx("Cancelled · works until {date}", "해지됨 · {date}까지 이용"), when);
    if (entitlement.status === "expired") return fillDate(tx("Ended on {date}", "{date}에 종료됨"), when);
    return fillDate(tx("Renews on {date}", "다음 갱신일 {date}"), when);
  };

  const hosting = loaded?.entitlements.find((item) => item.app === "hosting");
  const notes = loaded?.entitlements.find((item) => item.app === "notes");
  const hostingPlan = hosting && isPlanId(effectivePlan(hosting)) ? PLANS[effectivePlan(hosting) as keyof typeof PLANS].name : null;

  return (
    <main className={styles.main}>
      <h1>{tx("My account", "내 계정")}</h1>
      <p className={styles.email}>{user.email}</p>

      <section className={styles.section} aria-labelledby="apps-title">
        <h2 id="apps-title">{tx("Your apps", "이용 중인 앱")}</h2>
        {!loaded ? <p className={styles.error} role="alert">{tx("Could not load your plans. Please try again.", "플랜 정보를 불러오지 못했어요. 다시 시도해 주세요.")}</p> : null}
        <ul className={styles.apps}>
          <li className={styles.app}>
            <div className={styles.appHead}>
              <h3>TagWorks Hosting</h3>
              {hostingPlan ? <span className={styles.plan}>{hostingPlan}</span> : null}
            </div>
            {hosting ? <p className={styles.meta}>{statusLine(hosting) ?? fill(tx("{count} live links", "공개 링크 {count}개"), { count: loaded?.account.liveLinks ?? 0 })}</p> : null}
            <div className={styles.links}>
              <Link prefetch={false} href="/hosting/dashboard">{tx("My pages", "내 페이지")}</Link>
              <Link prefetch={false} href="/hosting/billing">{tx("Manage plan", "플랜 관리")}</Link>
            </div>
          </li>
          <li className={styles.app}>
            <div className={styles.appHead}>
              <h3>TagWorks Notes</h3>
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

      <section className={styles.section} aria-labelledby="profile-title">
        <h2 id="profile-title">{tx("Public username", "공개 사용자명")}</h2>
        <p className={styles.meta}>
          {username
            ? <>{new URL(getPublisherUrl()).host}/p/<strong>{username}</strong>/…</>
            : tx("Not set yet. With a username, your page addresses can include your name.", "아직 없어요. 사용자명을 정하면 페이지 주소에 내 이름을 넣을 수 있어요.")}
        </p>
        <div className={styles.links}>
          <Link prefetch={false} href="/account/profile">{username ? tx("Change", "변경") : tx("Set a username", "사용자명 정하기")}</Link>
        </div>
      </section>

      <section className={styles.section} aria-label={tx("Session", "로그인")}>
        <div className={styles.links}>
          {loaded?.account.superAdmin ? <Link prefetch={false} href="/admin">{tx("Admin", "관리자")}</Link> : null}
          <form action="/auth/signout" method="post">
            <button className={styles.textButton}>{tx("Log out", "로그아웃")}</button>
          </form>
        </div>
      </section>
    </main>
  );
}

function fillDate(template: string, when: string) {
  return fill(template, { date: when });
}
