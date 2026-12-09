import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { BETA_DEVICES, BETA_PATH, BETA_USE_CASE_MAX, type BetaDevice } from "@/lib/notes/beta";
import { getBetaApplication } from "@/lib/notes/beta-server";
import { fill } from "@/lib/plans";
import { BrandFooter, BrandHeader } from "../../../brand-chrome";
import home from "../../../brand-home.module.css";
import styles from "../../works.module.css";
import { applyForNotesBeta, withdrawFromNotesBeta } from "./actions";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ saved?: string; withdrawn?: string; error?: string }>;
};

// Only Notes recruits beta testers for now.
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ slug: "notes" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Become a TagWorks Notes beta tester", "TagWorks Notes 베타 테스터 모집");
  const description = tx(
    "I am looking for 15–20 people to try TagWorks Notes and tell me what to improve. Testers get one year free once Notes has paid features.",
    "TagWorks Notes를 써 보고 의견을 주실 15~20명을 모집해요. 나중에 유료 기능이 생기면 테스터는 1년 동안 무료로 쓸 수 있어요.",
  );
  return {
    title: { absolute: `${title} | TagWorks` },
    description,
    alternates: { canonical: `https://tagworks.io${BETA_PATH}` },
    openGraph: { type: "website", siteName: "TagWorks", url: `https://tagworks.io${BETA_PATH}`, title, description },
  };
}

export default async function NotesBetaPage({ params, searchParams }: Props) {
  if ((await params).slug !== "notes") notFound();
  const query = await searchParams;
  const locale = await getLocale();
  const user = await getCurrentUser();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const application = user ? await getBetaApplication(user.id).catch(() => undefined) : null;
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "long" });
  const deviceLabels: Record<BetaDevice, string> = {
    iphone: "iPhone · iPad",
    android: "Android",
    mac: "Mac",
    windows: "Windows",
    other: tx("Other", "기타"),
  };
  const open = !application || application.status === "applied" || application.status === "withdrawn";
  const login = `/account/login?next=${encodeURIComponent(BETA_PATH)}`;
  const signup = `/account/signup?next=${encodeURIComponent(BETA_PATH)}`;

  return (
    <div className={home.page}>
      <a className="skip-link" href="#main">{tx("Skip to content", "본문으로 바로가기")}</a>
      <BrandHeader locale={locale} signedIn={Boolean(user)} current="works" />
      <main id="main">
        <section className={`${home.inner} ${styles.intro}`}>
          <nav className={styles.crumbs} aria-label={tx("Breadcrumb", "이동 경로")}>
            <Link prefetch={false} href="/works">{tx("Works", "만든 것")}</Link> / <Link prefetch={false} href="/works/notes">TagWorks Notes</Link> / <span>{tx("Beta testers", "베타 테스터")}</span>
          </nav>
          <h1>{tx("Become a TagWorks Notes beta tester", "TagWorks Notes 베타 테스터 모집")}</h1>
          <p className={home.lead}>
            {tx(
              "I am looking for 15–20 people to use Notes in their day and tell me what gets in the way and what they wish it did.",
              "Notes를 평소처럼 써 보면서 불편한 점과 바라는 점을 알려 주실 분 15~20명을 모집해요.",
            )}
          </p>

          {query.saved ? <p className={styles.notice} role="status">{tx("Thanks! Your application is saved.", "고마워요! 신청을 저장했어요.")}</p> : null}
          {query.withdrawn ? <p className={styles.notice} role="status">{tx("Your application was withdrawn.", "신청을 취소했어요.")}</p> : null}
          {query.error ? (
            <p className={styles.alert} role="alert">
              {query.error === "devices"
                ? tx("Choose at least one device you will use.", "쓰실 기기를 하나 이상 골라 주세요.")
                : fill(tx("Tell me how you would use Notes (up to {count} characters).", "Notes를 어디에 쓰고 싶은지 적어 주세요({count}자까지)."), { count: BETA_USE_CASE_MAX })}
            </p>
          ) : null}
          {application === undefined ? (
            <p className={styles.alert} role="alert">{tx("Could not load your application. Please try again.", "신청 내용을 불러오지 못했어요. 다시 시도해 주세요.")}</p>
          ) : null}

          <div className={styles.panel}>
            <h2>{tx("What testers get", "테스터 혜택")}</h2>
            <p>{tx("Every Notes feature is free right now. When Notes gets paid features, beta testers can use them free for one year.", "지금은 Notes의 모든 기능이 무료예요. 나중에 유료 기능이 생기면, 베타 테스터는 1년 동안 무료로 쓸 수 있어요.")}</p>
            <h2>{tx("What I ask", "부탁드리는 것")}</h2>
            <p>
              {tx("Use Notes as you normally would, and send what gets in the way or what you wish it did to", "평소처럼 써 보시고, 불편한 점이나 바라는 점을 보내 주세요:")}{" "}
              <a href="mailto:info@tagworks.io">info@tagworks.io</a>
            </p>
            <h2>{tx("How testers are chosen", "선정 방법")}</h2>
            <p>{tx("I read every application and pick a mix of devices and uses. If you are chosen, I will write to your account email, and it will show on your account page.", "신청서를 모두 읽고 쓰는 기기와 쓰임새가 고르게 섞이도록 골라요. 선정되면 계정 이메일로 연락드리고, 내 계정 화면에서도 확인할 수 있어요.")}</p>
          </div>

          {!user ? (
            <div className={styles.panel}>
              <h2>{tx("Apply", "신청하기")}</h2>
              <p>{tx("Applying takes a TagWorks account, so your tester benefit can be added to it.", "테스터 혜택을 계정에 기록하려고, 신청은 TagWorks 계정으로 받아요.")}</p>
              <div className={styles.formActions}>
                <Link prefetch={false} className={home.primary} href={login}>{tx("Log in to apply", "로그인하고 신청하기")}</Link>
                <Link prefetch={false} className={home.secondary} href={signup}>{tx("Create an account", "계정 만들기")}</Link>
              </div>
            </div>
          ) : application?.status === "selected" ? (
            <div className={`${styles.panel} ${styles.selected}`}>
              <h2>{tx("You are a beta tester!", "베타 테스터로 선정됐어요!")}</h2>
              <p>{tx("Thank you for joining. Your tester benefit is saved on your account.", "함께해 주셔서 고마워요. 테스터 혜택은 계정에 기록돼 있어요.")}</p>
              <Link prefetch={false} className={home.primary} href="/notes">{tx("Open TagWorks Notes", "TagWorks Notes 열기")}</Link>
            </div>
          ) : application?.status === "declined" ? (
            <div className={styles.panel}>
              <h2>{tx("Thanks for applying", "신청해 주셔서 고마워요")}</h2>
              <p>{tx("This round is full, so I could not include you this time. Notes stays free to use, and I would still love to hear what you think.", "이번 모집에는 함께하지 못하게 됐어요. Notes는 계속 무료로 쓸 수 있고, 의견은 언제든 반가워요.")}</p>
            </div>
          ) : application !== undefined && open ? (
            <div className={styles.panel}>
              <h2>{tx("Apply", "신청하기")}</h2>
              {application?.status === "applied" ? (
                <p>{fill(tx("You applied on {date}. You can change your answers until testers are chosen.", "{date}에 신청했어요. 선정 전까지 내용을 고칠 수 있어요."), { date: date.format(new Date(application.createdAt)) })}</p>
              ) : null}
              <form className={styles.form} action={applyForNotesBeta}>
                <fieldset>
                  <legend>{tx("Devices you will use", "쓰실 기기")}</legend>
                  <div className={styles.choices}>
                    {BETA_DEVICES.map((device) => (
                      <label key={device}>
                        <input type="checkbox" name="devices" value={device}
                          defaultChecked={application?.status === "applied" && application.devices.includes(device)} />
                        {deviceLabels[device]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label className={styles.label} htmlFor="beta-use-case">{tx("What would you use Notes for?", "Notes를 어디에 쓰고 싶으세요?")}</label>
                  <textarea id="beta-use-case" name="use_case" required maxLength={BETA_USE_CASE_MAX}
                    defaultValue={application?.status === "applied" ? application.useCase : ""}
                    placeholder={tx("For example: appointments and expenses for my family, notes from client calls…", "예: 가족 일정과 지출 관리, 고객 미팅 메모…")} />
                  <p className={styles.hint}>{fill(tx("I will contact you at {email}.", "{email}(으)로 연락드려요."), { email: user.email ?? "" })}</p>
                </div>
                <div className={styles.formActions}>
                  <button className={home.primary}>{application?.status === "applied" ? tx("Save changes", "수정 저장") : tx("Apply", "신청하기")}</button>
                </div>
              </form>
              {application?.status === "applied" ? (
                <form action={withdrawFromNotesBeta} className={styles.formActions}>
                  <button className={styles.textButton}>{tx("Withdraw my application", "신청 취소")}</button>
                </form>
              ) : null}
            </div>
          ) : null}
        </section>
      </main>
      <BrandFooter locale={locale} />
    </div>
  );
}
