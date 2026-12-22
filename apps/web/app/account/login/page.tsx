import type { Metadata } from "next";
import Link from "next/link";
import { billingChoice, carriedDestination, destinationWithChoice, forgotPasswordPathFor, signupPathFor } from "@/lib/auth-destinations";
import { redirect } from "next/navigation";
import { signIn, signInWithGoogle } from "@/app/auth-actions";
import styles from "@/app/auth.module.css";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import { createClient } from "@/lib/supabase/server";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { billingChoiceLine } from "@/lib/billing-choice-copy";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: text(locale, "Log in", "로그인"),
    // ?next=, ?plan= and ?error= show the same form: one address for search engines.
    alternates: { canonical: "https://tagworks.io/account/login" },
  };
}

type SearchParams = Promise<{ error?: string; message?: string; next?: string; plan?: string; interval?: string }>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const supabase = await createClient();
  const params = await searchParams;
  const next = carriedDestination(params.next);
  const choice = next === "/hosting/billing" ? billingChoice(params.plan, params.interval) : null;
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(destinationWithChoice(next, choice));
  const signupHref = signupPathFor(next, choice?.plan ?? null, choice?.interval ?? null);

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>{tx("Welcome back", "다시 오신 것을 환영해요")}</p>
        <h1 className={styles.title}>{tx("Welcome back.", "다시 만나 반가워요.")}</h1>
        <p className={styles.description}>{tx("Log in to manage your uploaded pages and permanent links.", "로그인하고 업로드한 페이지와 고정 링크를 관리하세요.")}</p>
        {choice ? (
          <p className={styles.notice}>
            {billingChoiceLine(locale, choice, tx("Log in to continue with {choice}.", "로그인하면 {choice} 결제로 이어집니다."))}
          </p>
        ) : null}
        {params.message ? <p className={styles.notice}>{params.message}</p> : null}
        {params.error ? <p className={styles.error}>{params.error}</p> : null}
        <form action={signInWithGoogle}>
          <input type="hidden" name="screen" value="login" />
          <input type="hidden" name="next" value={next} />
          {choice ? <input type="hidden" name="plan" value={choice.plan} /> : null}
          {choice ? <input type="hidden" name="interval" value={choice.interval} /> : null}
          <button type="submit" className={styles.googleButton}>
            {tx("Continue with Google", "Google로 계속하기")}
          </button>
        </form>

        <form className={styles.form} action={signIn}>
          <input name="next" type="hidden" value={next} />
          {choice ? <input type="hidden" name="plan" value={choice.plan} /> : null}
          {choice ? <input type="hidden" name="interval" value={choice.interval} /> : null}
          <label className={styles.field}>
            {tx("Email", "이메일")}
            <input name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <label className={styles.field}>
            {tx("Password", "비밀번호")}
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <p className={styles.forgot}>
            <Link href={forgotPasswordPathFor(next)}>{tx("Forgot your password?", "비밀번호를 잊으셨나요?")}</Link>
          </p>
          <AuthSubmitButton pendingLabel={tx("Logging in…", "처리 중…")}>{tx("Log in", "로그인")}</AuthSubmitButton>
        </form>
        <p className={styles.switch}>
          {tx("New to TagWorks?", "처음이신가요?")} <Link href={signupHref}>{tx("Start free", "무료로 시작하기")}</Link>
        </p>
      </section>
    </main>
  );
}
