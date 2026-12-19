"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { attachReferral } from "@/lib/affiliates";
import {
  billingChoice,
  billingChoiceCookie,
  billingQuery,
  carriedDestination,
  DEFAULT_DESTINATION,
  destinationWithChoice,
  forgotPasswordPathFor,
  googleFlowName,
  RESET_PASSWORD_COOKIE,
  RESET_PASSWORD_PATH,
  resetPasswordPathFor,
  loginPathFor,
  signupPathFor,
  type BillingChoice,
} from "@/lib/auth-destinations";
import { getSiteUrl } from "@/lib/env";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
};

const withMessage = (path: string, key: "error" | "message", message: string) =>
  `${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}`;

const safeNext = (formData: FormData) => {
  const next = field(formData, "next");
  return carriedDestination(next);
};

/** The paid plan and billing period a visitor picked on a pricing table before logging in or signing up, if any. */
const chosenBilling = (formData: FormData, next: string): BillingChoice | null =>
  next === "/hosting/billing" ? billingChoice(field(formData, "plan"), field(formData, "interval")) : null;

/** Sign-up screen path that keeps the billing or affiliate destination and the billing choice. */
const signupPath = (next: string, choice: BillingChoice | null) => signupPathFor(next, choice?.plan ?? null, choice?.interval ?? null);

/** Google sign-in flow name stored in a cookie so the callback knows where to continue. */
const googleFlow = (next: string, fromSignup: boolean) => googleFlowName(next, fromSignup);

export async function signInWithGoogle(formData: FormData) {
  const locale = await getLocale();
  const next = safeNext(formData);
  const fromSignup = field(formData, "screen") === "signup";
  const choice = chosenBilling(formData, next);
  const callback = new URL("/auth/callback", getSiteUrl());

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.href },
  });

  if (error || !data.url) {
    const path = fromSignup ? signupPath(next, choice) : loginPathFor(next, choice);
    redirect(withMessage(path, "error", text(locale, "Could not start Google sign-in.", "Google 로그인을 시작하지 못했습니다.")));
  }

  const cookieStore = await cookies();
  const cookieOptions = {
    httpOnly: true,
    secure: callback.protocol === "https:",
    sameSite: "lax" as const,
    path: "/auth/callback",
    maxAge: 600,
  };
  cookieStore.set("tagworks-google-flow", googleFlow(next, fromSignup), cookieOptions);
  // The plan and billing period picked on a pricing table ride along to the billing screen.
  if (choice) cookieStore.set("tagworks-billing-choice", billingChoiceCookie(choice), cookieOptions);
  else cookieStore.delete({ name: "tagworks-billing-choice", path: "/auth/callback" });
  redirect(data.url);
}

export async function signIn(formData: FormData) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const email = field(formData, "email").toLowerCase();
  const password = field(formData, "password");
  const next = safeNext(formData);
  const choice = chosenBilling(formData, next);
  const loginPath = loginPathFor(next, choice);

  if (!email || !password) {
    redirect(withMessage(loginPath, "error", tx("Enter your email and password.", "이메일과 비밀번호를 입력해 주세요.")));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(withMessage(loginPath, "error", tx("Check your email and password.", "로그인 정보를 확인해 주세요.")));
  }

  redirect(destinationWithChoice(next, choice));
}

export async function signUp(formData: FormData) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const email = field(formData, "email").toLowerCase();
  const password = field(formData, "password");
  const passwordConfirm = field(formData, "passwordConfirm");
  const next = safeNext(formData);
  const choice = chosenBilling(formData, next);
  const retryPath = signupPath(next, choice);

  if (!email || email.length > 254) {
    redirect(withMessage(retryPath, "error", tx("Enter a valid email address.", "올바른 이메일을 입력해 주세요.")));
  }
  if (password.length < 8) {
    redirect(withMessage(retryPath, "error", tx("Your password must be at least 8 characters.", "비밀번호는 8자 이상이어야 합니다.")));
  }
  if (password !== passwordConfirm) {
    redirect(withMessage(retryPath, "error", tx("The passwords do not match.", "비밀번호가 서로 다릅니다.")));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=${next}${choice ? `&${billingQuery(choice)}` : ""}`,
    },
  });

  if (error) {
    if (
      error.code === "email_address_not_authorized" ||
      error.code === "over_email_send_rate_limit"
    ) {
      redirect(
        withMessage(
          retryPath,
          "error",
          tx("Email verification is temporarily unavailable. Please try again shortly.", "인증 메일 발송 설정이 아직 준비되지 않았습니다. 잠시 후 다시 시도해 주세요."),
        ),
      );
    }

    redirect(withMessage(retryPath, "error", tx("We could not create your account. Please try again shortly.", "회원가입을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.")));
  }

  if (data.user) await attachReferral(data.user.id);
  if (data.session) redirect(destinationWithChoice(next, choice));

  redirect(
    withMessage(
      loginPathFor(next, choice),
      "message",
      tx("We sent a confirmation email. Open its link, then log in.", "확인 이메일을 보냈습니다. 이메일의 링크를 연 뒤 로그인해 주세요."),
    ),
  );
}

/** Sends a password reset e-mail. The reply is the same whether or not the address has an account. */
export async function requestPasswordReset(formData: FormData) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const email = field(formData, "email").toLowerCase();
  const next = safeNext(formData);
  const retryPath = forgotPasswordPathFor(next);

  if (!email || email.length > 254 || !email.includes("@")) {
    redirect(withMessage(retryPath, "error", tx("Enter a valid email address.", "올바른 이메일을 입력해 주세요.")));
  }

  const callback = new URL("/auth/callback", getSiteUrl());
  callback.searchParams.set("next", RESET_PASSWORD_PATH);
  if (next !== DEFAULT_DESTINATION) callback.searchParams.set("then", next);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback.href });

  if (error && (error.code === "over_email_send_rate_limit" || error.status === 429)) {
    redirect(withMessage(retryPath, "error", tx("Too many requests. Please wait a minute and try again.", "요청이 너무 많아요. 1분 정도 뒤에 다시 시도해 주세요.")));
  }
  if (error && error.code === "email_address_not_authorized") {
    redirect(
      withMessage(
        retryPath,
        "error",
        tx("Email sending is temporarily unavailable. Please try again shortly.", "메일 발송을 잠시 사용할 수 없어요. 잠시 후 다시 시도해 주세요."),
      ),
    );
  }

  redirect(
    withMessage(
      retryPath,
      "message",
      tx(
        "If an account uses that email, we sent a link to reset your password. Check your inbox and spam folder.",
        "이 이메일로 가입한 계정이 있다면 비밀번호 재설정 링크를 보냈어요. 받은편지함과 스팸함을 확인해 주세요.",
      ),
    ),
  );
}

/** Sets a new password for the visitor signed in through a password reset e-mail. */
export async function updatePassword(formData: FormData) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const password = field(formData, "password");
  const passwordConfirm = field(formData, "passwordConfirm");
  const next = safeNext(formData);
  const retryPath = resetPasswordPathFor(next);

  if (password.length < 8) {
    redirect(withMessage(retryPath, "error", tx("Your password must be at least 8 characters.", "비밀번호는 8자 이상이어야 합니다.")));
  }
  if (password !== passwordConfirm) {
    redirect(withMessage(retryPath, "error", tx("The passwords do not match.", "비밀번호가 서로 다릅니다.")));
  }

  const cookieStore = await cookies();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user || !cookieStore.get(RESET_PASSWORD_COOKIE)) {
    redirect(
      withMessage(
        forgotPasswordPathFor(next),
        "error",
        tx("The reset link is invalid or has expired. Request a new one.", "재설정 링크가 만료되었거나 올바르지 않아요. 새 링크를 요청해 주세요."),
      ),
    );
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const message = error.code === "same_password"
      ? tx("Choose a password different from your old one.", "이전과 다른 비밀번호를 입력해 주세요.")
      : tx("We could not change your password. Please try again shortly.", "비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.");
    redirect(withMessage(retryPath, "error", message));
  }

  cookieStore.delete({ name: RESET_PASSWORD_COOKIE, path: RESET_PASSWORD_PATH });
  redirect(next);
}
