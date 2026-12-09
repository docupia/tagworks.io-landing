import { BrandMark } from "@/components/marketing/brand-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp, signInWithGoogle } from "@/app/auth-actions";
import { LanguageSwitcher } from "@/app/components/language-switcher";
import styles from "@/app/auth.module.css";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import { PasswordField } from "@/components/password-field";
import { createClient } from "@/lib/supabase/server";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill, PLANS } from "@/lib/plans";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: text(locale, "Sign up", "회원가입") };
}

type SearchParams = Promise<{ error?: string; next?: string; plan?: string }>;

export default async function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const params = await searchParams;
  // Visitors who picked a paid plan on the pricing cards continue to billing after sign-up;
  // visitors from the affiliate page continue to the affiliate dashboard.
  const next = params.next === "/hosting/billing" || params.next === "/hosting/dashboard/affiliates" ? params.next : "/hosting/dashboard";
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(next);

  const plan = next === "/hosting/billing" && (params.plan === "starter" || params.plan === "pro") ? params.plan : null;
  const loginHref = next === "/hosting/dashboard" ? "/login" : `/login?next=${encodeURIComponent(next)}${plan ? `&plan=${plan}` : ""}`;

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.authTopline}>
        <Link className="brand" href="/" aria-label={tx("TagWorks home", "TagWorks 홈")}>
          <BrandMark /><span>TagWorks</span>
        </Link>
        <LanguageSwitcher locale={locale} />
        </div>
        <p className={`${styles.eyebrow} ${styles.hideOnCompact}`}>{tx("Create account", "계정 만들기")}</p>
        {/* On short mobile screens the intro collapses to one title line plus the free note,
            so the email fields and the "Create free account" button stay within the first screen. */}
        <h1 className={styles.title}>
          <span className={plan ? undefined : styles.hideOnCompact}>{tx("Ready to publish your first page?", "첫 페이지를 올려볼까요?")}</span>
          {plan ? null : <span className={styles.showOnCompact}>{tx("Create your free account", "무료 계정 만들기")}</span>}
        </h1>
        <p className={`${styles.description} ${styles.hideOnCompact}`}>{tx("Create an account, upload HTML, and get a permanent link right away.", "계정을 만들고 HTML을 업로드하면 바로 고정 링크가 생깁니다.")}</p>
        {plan ? null : (
          <p className={styles.freeNote}>{tx("Publish your first page free. No card required.", "첫 페이지는 무료로 발행할 수 있어요. 카드 등록도 필요 없어요.")}</p>
        )}
        {plan ? (
          <p className={styles.notice}>
            {fill(tx("Create your account to continue with {plan}.", "계정을 만들면 {plan} 요금제 구독으로 이어집니다."), { plan: PLANS[plan].name })}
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
          {plan ? <input type="hidden" name="plan" value={plan} /> : null}
          <button type="submit" className={styles.googleButton}>
            {tx("Continue with Google", "Google로 계속하기")}
          </button>
        </form>

        <form className={styles.form} action={signUp}>
          <input type="hidden" name="next" value={next} />
          {plan ? <input type="hidden" name="plan" value={plan} /> : null}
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
