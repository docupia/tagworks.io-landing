import { NextResponse, type NextRequest } from "next/server";
import { attachReferral } from "@/lib/affiliates";
import { createClient } from "@/lib/supabase/server";
import {
  ALLOWED_DESTINATIONS,
  billingChoice,
  billingChoiceFromCookie,
  DEFAULT_DESTINATION,
  destinationForFlow,
  destinationWithChoice,
  forgotPasswordPathFor,
  isCarriedDestination,
  isSignupFlow,
  RESET_PASSWORD_COOKIE,
  RESET_PASSWORD_PATH,
  resetPasswordPathFor,
} from "@/lib/auth-destinations";
import { LOCALE_COOKIE, normalizeLocale, text } from "@/lib/i18n";

export async function GET(request: NextRequest) {
  const locale = normalizeLocale(request.cookies.get(LOCALE_COOKIE)?.value);
  const code = request.nextUrl.searchParams.get("code");
  const pendingFlow = request.cookies.get("tagworks-google-flow")?.value;
  const pendingChoice = request.cookies.get("tagworks-billing-choice")?.value;
  const requestedNext = request.nextUrl.searchParams.get("next") ?? destinationForFlow(pendingFlow);
  function redirectTo(target: URL) {
    const response = NextResponse.redirect(target);
    if (pendingFlow) response.cookies.set("tagworks-google-flow", "", { path: "/auth/callback", maxAge: 0 });
    if (pendingChoice) response.cookies.set("tagworks-billing-choice", "", { path: "/auth/callback", maxAge: 0 });
    return response;
  }
  const next = requestedNext && ALLOWED_DESTINATIONS.has(requestedNext) ? requestedNext : DEFAULT_DESTINATION;
  // The plan and billing period picked on a pricing table: in the confirmation link's query,
  // or in a cookie for Google sign-in. Only billing uses it.
  const params = request.nextUrl.searchParams;
  const choice = next === "/hosting/billing"
    ? billingChoice(params.get("plan"), params.get("interval")) ?? billingChoiceFromCookie(pendingChoice)
    : null;

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data.user) await attachReferral(data.user.id);
      // Password reset e-mail: continue to the new-password screen, keeping where the visitor was headed.
      if (next === RESET_PASSWORD_PATH) {
        const response = redirectTo(new URL(resetPasswordPathFor(params.get("then") ?? ""), request.url));
        response.cookies.set(RESET_PASSWORD_COOKIE, "1", {
          httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: RESET_PASSWORD_PATH, maxAge: 30 * 60,
        });
        return response;
      }
      return redirectTo(new URL(destinationWithChoice(next, choice), request.url));
    }
  }

  if (next === RESET_PASSWORD_PATH) {
    const target = new URL(forgotPasswordPathFor(params.get("then") ?? ""), request.url);
    target.searchParams.set("error", text(locale, "The reset link is invalid or has expired. Request a new one.", "재설정 링크가 만료되었거나 올바르지 않아요. 새 링크를 요청해 주세요."));
    return redirectTo(target);
  }

  const flow = request.nextUrl.searchParams.get("flow") ?? (isSignupFlow(pendingFlow) ? "google-signup" : pendingFlow ? "google-login" : null);
  const google = flow === "google-login" || flow === "google-signup";
  const target = new URL(flow === "google-signup" ? "/account/signup" : "/account/login", request.url);
  if (next !== DEFAULT_DESTINATION && (flow === "google-login" || (flow === "google-signup" && isCarriedDestination(next)))) target.searchParams.set("next", next);
  if (choice && target.searchParams.get("next") === "/hosting/billing") {
    target.searchParams.set("plan", choice.plan);
    target.searchParams.set("interval", choice.interval);
  }
  if (google) {
    target.searchParams.set("error", text(locale, "Google sign-in did not complete. Try again.", "Google 로그인을 완료하지 못했습니다. 다시 시도해 주세요."));
    return redirectTo(target);
  }
  target.searchParams.set("error", text(locale, "The confirmation link is invalid or has expired.", "인증 링크가 만료되었거나 올바르지 않습니다."));
  return redirectTo(target);
}
