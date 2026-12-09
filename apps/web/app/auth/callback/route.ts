import { NextResponse, type NextRequest } from "next/server";
import { attachReferral } from "@/lib/affiliates";
import { createClient } from "@/lib/supabase/server";
import { ALLOWED_DESTINATIONS, DEFAULT_DESTINATION, destinationForFlow, isCarriedDestination, isSignupFlow } from "@/lib/auth-destinations";
import { LOCALE_COOKIE, normalizeLocale, text } from "@/lib/i18n";

export async function GET(request: NextRequest) {
  const locale = normalizeLocale(request.cookies.get(LOCALE_COOKIE)?.value);
  const code = request.nextUrl.searchParams.get("code");
  const pendingFlow = request.cookies.get("tagworks-google-flow")?.value;
  const requestedNext = request.nextUrl.searchParams.get("next") ?? destinationForFlow(pendingFlow);
  function redirectTo(target: URL) {
    const response = NextResponse.redirect(target);
    if (pendingFlow) response.cookies.set("tagworks-google-flow", "", { path: "/auth/callback", maxAge: 0 });
    return response;
  }
  const next = requestedNext && ALLOWED_DESTINATIONS.has(requestedNext) ? requestedNext : DEFAULT_DESTINATION;

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data.user) await attachReferral(data.user.id);
      return redirectTo(new URL(next, request.url));
    }
  }

  const flow = request.nextUrl.searchParams.get("flow") ?? (isSignupFlow(pendingFlow) ? "google-signup" : pendingFlow ? "google-login" : null);
  const google = flow === "google-login" || flow === "google-signup";
  const target = new URL(flow === "google-signup" ? "/account/signup" : "/account/login", request.url);
  if (next !== DEFAULT_DESTINATION && (flow === "google-login" || (flow === "google-signup" && isCarriedDestination(next)))) target.searchParams.set("next", next);
  if (google) {
    target.searchParams.set("error", text(locale, "Google sign-in did not complete. Try again.", "Google 로그인을 완료하지 못했습니다. 다시 시도해 주세요."));
    return redirectTo(target);
  }
  target.searchParams.set("error", text(locale, "The confirmation link is invalid or has expired.", "인증 링크가 만료되었거나 올바르지 않습니다."));
  return redirectTo(target);
}
