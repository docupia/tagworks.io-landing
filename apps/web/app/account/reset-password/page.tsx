import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { updatePassword } from "@/app/auth-actions";
import styles from "@/app/auth.module.css";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import { PasswordField } from "@/components/password-field";
import { carriedDestination, forgotPasswordPathFor, RESET_PASSWORD_COOKIE } from "@/lib/auth-destinations";
import { createClient } from "@/lib/supabase/server";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: text(locale, "Set a new password", "새 비밀번호 정하기"), robots: { index: false } };
}

type SearchParams = Promise<{ error?: string; next?: string }>;

/** Reached from the password reset e-mail: the auth callback has already signed the visitor in. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const params = await searchParams;
  const next = carriedDestination(params.next);
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  // Only right after opening the reset e-mail link (a signed-in visitor cannot skip the old password here).
  const fromResetEmail = Boolean((await cookies()).get(RESET_PASSWORD_COOKIE));
  if (!data.user || !fromResetEmail) {
    const message = tx("The reset link is invalid or has expired. Request a new one.", "재설정 링크가 만료되었거나 올바르지 않아요. 새 링크를 요청해 주세요.");
    const path = forgotPasswordPathFor(next);
    redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <h1 className={styles.title}>{tx("Set a new password", "새 비밀번호 정하기")}</h1>
        {data.user.email ? (
          <p className={styles.description}>
            {tx("For {email}", "{email} 계정").replace("{email}", data.user.email)}
          </p>
        ) : null}
        {params.error ? <p className={styles.error}>{params.error}</p> : null}
        <form className={styles.form} action={updatePassword}>
          <input type="hidden" name="next" value={next} />
          <PasswordField
            id="reset-password"
            name="password"
            label={tx("New password", "새 비밀번호")}
            showLabel={tx("Show", "표시")}
            hideLabel={tx("Hide", "숨기기")}
            hint={tx("Use at least 8 characters.", "8자 이상 입력해 주세요.")}
            hintId="reset-password-hint"
          />
          <PasswordField
            id="reset-password-confirm"
            name="passwordConfirm"
            label={tx("Confirm password", "비밀번호 확인")}
            showLabel={tx("Show", "표시")}
            hideLabel={tx("Hide", "숨기기")}
            matchId="reset-password"
            mismatchMessage={tx("The passwords don't match.", "비밀번호가 일치하지 않아요.")}
          />
          <AuthSubmitButton pendingLabel={tx("Saving…", "저장 중…")}>{tx("Save new password", "새 비밀번호 저장")}</AuthSubmitButton>
        </form>
      </section>
    </main>
  );
}
