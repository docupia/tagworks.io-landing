import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { LOCALE_LABELS, LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import styles from "../../account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: text(locale, "Account", "계정 관리"), robots: { index: false, follow: false } };
}

// Settings → Account: who is signed in, how, and how to leave.
export default async function AccountSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=%2Faccount%2Fsettings");
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "long" });
  const providers = (user.app_metadata?.providers as string[] | undefined) ?? [user.app_metadata?.provider].filter(Boolean) as string[];
  const signIn = providers.map((provider) => (provider === "google" ? "Google" : provider === "email" ? tx("Email and password", "이메일과 비밀번호") : provider)).join(", ");

  return (
    <main className={styles.main}>
      <h1>{tx("Account", "계정 관리")}</h1>
      <dl className={styles.facts}>
        <div><dt>{tx("Email", "이메일")}</dt><dd>{user.email}</dd></div>
        {signIn ? <div><dt>{tx("Sign-in", "로그인 방식")}</dt><dd>{signIn}</dd></div> : null}
        {user.created_at ? <div><dt>{tx("Member since", "가입일")}</dt><dd>{date.format(new Date(user.created_at))}</dd></div> : null}
        <div><dt>{tx("Language", "언어")}</dt><dd>{LOCALE_LABELS[locale]} <span className={styles.note}>{tx("(change it from the language menu at the top)", "(위쪽 언어 메뉴에서 바꿀 수 있어요)")}</span></dd></div>
      </dl>

      <section className={styles.section} aria-labelledby="leave-title">
        <h2 id="leave-title">{tx("Log out or delete", "로그아웃 · 탈퇴")}</h2>
        <form action="/auth/signout" method="post">
          <button className={styles.button}>{tx("Log out", "로그아웃")}</button>
        </form>
        <p className={styles.meta}>
          {tx("To delete your account and everything in it, email", "계정과 모든 데이터를 지우려면 메일을 보내 주세요:")} <a href="mailto:info@tagworks.io">info@tagworks.io</a>
        </p>
      </section>
    </main>
  );
}
