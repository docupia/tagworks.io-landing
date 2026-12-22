import type { Metadata } from "next";
import Link from "next/link";
import { billingChoice, carriedDestination, destinationWithChoice, loginPathFor } from "@/lib/auth-destinations";
import { redirect } from "next/navigation";
import { signUp, signInWithGoogle } from "@/app/auth-actions";
import styles from "@/app/auth.module.css";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import { PasswordField } from "@/components/password-field";
import { createClient } from "@/lib/supabase/server";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { billingChoiceLine } from "@/lib/billing-choice-copy";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: text(locale, "Sign up", "회원가입"),
    // ?next=, ?plan= and ?error= show the same form: one address for search engines.
    alternates: { canonical: "https://tagworks.io/account/signup" },
  };
}

type SearchParams = Promise<{ error?: string; next?: string; plan?: string; interval?: string }>;

export default async function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const params = await searchParams;
  // Visitors who picked a paid plan on the pricing cards continue to billing after sign-up;
  // visitors from the affiliate page continue to the affiliate dashboard.
  const next = carriedDestination(params.next);
  const supabase = await createClient();
  const choice = next === "/hosting/billing" ? billingChoice(params.plan, params.interval) : null;
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(destinationWithChoice(next, choice));

  const plan = choice?.plan ?? null;
  // The home footer's shared "Create an account" link carries next=/account: that visitor may want
  // any TagWorks app, so the intro names the account and its apps instead of the hosting pitch.
  const general = next === "/account";
  // The notes sync link carries next=/notes: that visitor wants their notes on every device,
  // so the intro talks about syncing notes instead of the hosting pitch.
  const notes = next === "/notes";
  const loginHref = loginPathFor(next, choice);

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={`${styles.eyebrow} ${styles.hideOnCompact}`}>{tx("Create account", "계정 만들기")}</p>
        {/* On short mobile screens the intro collapses to one title line plus the free note,
            so the email fields and the "Create free account" button stay within the first screen. */}
        {general ? (
          <>
            <h1 className={styles.title}>{tx("Create your TagWorks account", "TagWorks 계정 만들기")}</h1>
            <p className={styles.freeNote}>{tx("With a free account, see your Account Book records on every device and use TagWorks Notes and Hosting too.", "무료 계정으로 가계부 기록을 여러 기기에서 보고, TagWorks Notes와 Hosting도 이용할 수 있어요.")}</p>
          </>
        ) : notes ? (
          <>
            <h1 className={styles.title}>{tx("Use your notes on every device", "노트를 여러 기기에서 쓰세요")}</h1>
            <p className={styles.freeNote}>{tx("Create a free account to sync your notes.", "무료 계정을 만들어 메모를 동기화하세요.")}</p>
          </>
        ) : (
          <>
            <h1 className={styles.title}>
              <span className={plan ? undefined : styles.hideOnCompact}>{tx("Ready to publish your first page?", "첫 페이지를 올려볼까요?")}</span>
              {plan ? null : <span className={styles.showOnCompact}>{tx("Create your free account", "무료 계정 만들기")}</span>}
            </h1>
            <p className={`${styles.description} ${styles.hideOnCompact}`}>{tx("Create an account, upload HTML, and get a permanent link right away.", "계정을 만들고 HTML을 업로드하면 바로 고정 링크가 생깁니다.")}</p>
            {plan ? null : (
              <p className={styles.freeNote}>{tx("Publish your first page free. No card required.", "첫 페이지는 무료로 발행할 수 있어요. 카드 등록도 필요 없어요.")}</p>
            )}
          </>
        )}
        {choice ? (
          <p className={styles.notice}>
            {billingChoiceLine(locale, choice, tx("Create your account to continue with {choice}.", "계정을 만들면 {choice} 결제로 이어집니다."))}
          </p>
        ) : null}
        {next === "/hosting/dashboard/affiliates" ? (
          <p className={styles.notice}>
            {tx("After you create your account, add your PayPal email to join the affiliate program.", "계정을 만든 뒤 PayPal 이메일을 등록하면 어필리에이트에 참여할 수 있어요.")}
          </p>
        ) : null}
        {params.error ? <p className={styles.error}>{params.error}</p> : null}
        <form action={signInWithGoogle}>
          <input type="hidden" name="screen" value="signup" />
          <input type="hidden" name="next" value={next} />
          {choice ? <input type="hidden" name="plan" value={choice.plan} /> : null}
          {choice ? <input type="hidden" name="interval" value={choice.interval} /> : null}
          <button type="submit" className={styles.googleButton}>
            {tx("Continue with Google", "Google로 계속하기")}
          </button>
        </form>

        <form className={styles.form} action={signUp}>
          <input type="hidden" name="next" value={next} />
          {choice ? <input type="hidden" name="plan" value={choice.plan} /> : null}
          {choice ? <input type="hidden" name="interval" value={choice.interval} /> : null}
          <label className={styles.field}>
            {tx("Email", "이메일")}
            <input name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <PasswordField
            id="signup-password"
            name="password"
            label={tx("Password", "비밀번호")}
            showLabel={tx("Show", "표시")}
            hideLabel={tx("Hide", "숨기기")}
            hint={tx("Use at least 8 characters.", "8자 이상 입력해 주세요.")}
            hintId="password-hint"
          />
          <PasswordField
            id="signup-password-confirm"
            name="passwordConfirm"
            label={tx("Confirm password", "비밀번호 확인")}
            showLabel={tx("Show", "표시")}
            hideLabel={tx("Hide", "숨기기")}
            matchId="signup-password"
            mismatchMessage={tx("The passwords don't match.", "비밀번호가 일치하지 않아요.")}
          />
          <AuthSubmitButton pendingLabel={tx("Creating account…", "처리 중…")}>{tx("Create free account", "무료 계정 만들기")}</AuthSubmitButton>
        </form>
        <p className={styles.switch}>
          {tx("Already have an account?", "이미 계정이 있나요?")} <Link href={loginHref}>{tx("Log in", "로그인")}</Link>
        </p>
      </section>
    </main>
  );
}
