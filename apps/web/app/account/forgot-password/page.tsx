import type { Metadata } from "next";
import Link from "next/link";
import { requestPasswordReset } from "@/app/auth-actions";
import styles from "@/app/auth.module.css";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import { carriedDestination, loginPathFor } from "@/lib/auth-destinations";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: text(locale, "Reset your password", "비밀번호 재설정"), robots: { index: false } };
}

type SearchParams = Promise<{ error?: string; message?: string; next?: string }>;

export default async function ForgotPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const params = await searchParams;
  const next = carriedDestination(params.next);

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <h1 className={styles.title}>{tx("Reset your password", "비밀번호 재설정")}</h1>
        <p className={styles.description}>
          {tx(
            "Enter the email you signed up with. We'll send you a link to set a new password.",
            "가입할 때 쓴 이메일을 입력하세요. 새 비밀번호를 정할 수 있는 링크를 보내 드려요.",
          )}
        </p>
        {params.message ? <p className={styles.notice}>{params.message}</p> : null}
        {params.error ? <p className={styles.error}>{params.error}</p> : null}
        <form className={styles.form} action={requestPasswordReset}>
          <input name="next" type="hidden" value={next} />
          <label className={styles.field}>
            {tx("Email", "이메일")}
            <input name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <AuthSubmitButton pendingLabel={tx("Sending…", "보내는 중…")}>{tx("Send reset link", "재설정 링크 보내기")}</AuthSubmitButton>
        </form>
        <p className={styles.switch}>
          {tx("Remembered it?", "비밀번호가 기억나셨나요?")} <Link href={loginPathFor(next)}>{tx("Log in", "로그인")}</Link>
        </p>
      </section>
    </main>
  );
}
