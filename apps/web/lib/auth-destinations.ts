// Where a visitor may land after logging in or signing up (/account/login,
// /account/signup, Google sign-in and the e-mail confirmation link). Anything
// else falls back to TagWorks Hosting (/hosting, the app). Only these fixed paths, and
// pages with comments (RETURN_PAGE), are accepted, so a crafted ?next= can never send
// someone off-site.

export const DEFAULT_DESTINATION = "/hosting";

/** Destinations a login or sign-up screen can carry through (with their Google flow names). */
export const CARRIED_DESTINATIONS = {
  "/hosting/billing": "billing",
  "/hosting/dashboard/affiliates": "affiliates",
  "/account": "account",
  "/notes": "notes",
  "/labs/notes/beta": "notes-beta",
  // Account sync in the everyday apps (opt-in, from each app's settings).
  "/accountbook": "accountbook",
  "/healthroutine": "healthroutine",
  "/subscriptions": "subscriptions",
} as const;

/**
 * Labs, blog and Web Design Lab pages: logging in from "Log in to rate and comment" comes back
 * to the page. One plain slug and nothing else: no query, no dots, no second slash.
 */
const RETURN_PAGE = /^\/(?:labs|blog|webdesign)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isReturnPage(value: unknown): value is string {
  return typeof value === "string" && value.length <= 120 && RETURN_PAGE.test(value);
}

type FixedDestination = keyof typeof CARRIED_DESTINATIONS;
type FlowName = (typeof CARRIED_DESTINATIONS)[FixedDestination];

/** Where a password reset e-mail lands (after the auth callback signs the visitor in). */
export const RESET_PASSWORD_PATH = "/account/reset-password";

/** Short-lived cookie the callback sets when a reset e-mail link was opened; only then may a new password be set without the old one. */
export const RESET_PASSWORD_COOKIE = "tagworks-password-reset";

/** Every path the auth callback may redirect to. */
export const ALLOWED_DESTINATIONS: ReadonlySet<string> = new Set([
  // "/hosting/dashboard" stays allowed for links sent before 2026-12-10; it redirects to /hosting.
  DEFAULT_DESTINATION, "/hosting/dashboard", "/hosting/pages/new", RESET_PASSWORD_PATH, ...Object.keys(CARRIED_DESTINATIONS),
]);

export function isCarriedDestination(value: unknown): value is string {
  return typeof value === "string" && (Object.hasOwn(CARRIED_DESTINATIONS, value) || isReturnPage(value));
}

/** Whether the auth callback may redirect here. */
export function isAllowedDestination(value: string): boolean {
  return ALLOWED_DESTINATIONS.has(value) || isReturnPage(value);
}

/** The ?next= a login or sign-up screen keeps, or the default. */
export function carriedDestination(value: unknown): string {
  return isCarriedDestination(value) ? value : DEFAULT_DESTINATION;
}

/** Cookie value telling the callback where a Google sign-in should continue. */
export function googleFlowName(next: string, fromSignup: boolean): string {
  const flow = isReturnPage(next) ? `page:${next}` : isCarriedDestination(next) ? CARRIED_DESTINATIONS[next as FixedDestination] : null;
  if (fromSignup) return flow ? `signup-${flow}` : "signup";
  return flow ?? "login";
}

/** A paid plan and billing period picked on a pricing table, carried through login and sign-up to billing. */
export type BillingChoice = { plan: "starter" | "pro"; interval: "month" | "year" };

/**
 * The billing choice in a ?plan=&interval= pair, or null. Only paid plans count; a missing or
 * unknown interval means monthly (links made before 2026-12-17 carried the plan alone).
 */
export function billingChoice(plan: unknown, interval: unknown = null): BillingChoice | null {
  if (plan !== "starter" && plan !== "pro") return null;
  return { plan, interval: interval === "year" ? "year" : "month" };
}

/** "plan=starter&interval=year", or "" without a choice. */
export function billingQuery(choice: BillingChoice | null): string {
  return choice ? `plan=${choice.plan}&interval=${choice.interval}` : "";
}

/**
 * Where to go after logging in or signing up: billing keeps the chosen plan and billing period,
 * and a page with comments opens at its comments.
 */
export function destinationWithChoice(next: string, choice: BillingChoice | null): string {
  if (isReturnPage(next)) return `${next}#feedback`;
  return next === "/hosting/billing" && choice ? `/hosting/billing?${billingQuery(choice)}` : next;
}

/** Cookie value carrying a billing choice through Google sign-in ("starter:year"). */
export function billingChoiceCookie(choice: BillingChoice): string {
  return `${choice.plan}:${choice.interval}`;
}

export function billingChoiceFromCookie(value: string | undefined): BillingChoice | null {
  const [plan, interval] = (value ?? "").split(":");
  return billingChoice(plan, interval);
}

/** Login screen path that keeps the destination (and, for billing, the chosen plan and period). */
export function loginPathFor(next: string, choice: BillingChoice | null = null): string {
  if (next === "/hosting/billing") return `/account/login?next=/hosting/billing${choice ? `&${billingQuery(choice)}` : ""}`;
  return isCarriedDestination(next) ? `/account/login?next=${encodeURIComponent(next)}` : "/account/login";
}

/** "Forgot your password?" screen path that keeps the destination. */
export function forgotPasswordPathFor(next: string): string {
  return isCarriedDestination(next) ? `/account/forgot-password?next=${encodeURIComponent(next)}` : "/account/forgot-password";
}

/** New-password screen path (reached from the reset e-mail) that keeps the destination. */
export function resetPasswordPathFor(next: string): string {
  return isCarriedDestination(next) ? `${RESET_PASSWORD_PATH}?next=${encodeURIComponent(next)}` : RESET_PASSWORD_PATH;
}

/** Sign-up screen path that keeps the destination (and, for billing, the chosen plan and period). */
export function signupPathFor(next: string, plan: string | null = null, interval: string | null = null): string {
  if (next === "/hosting/billing") {
    const choice = billingChoice(plan, interval);
    return `/account/signup?next=/hosting/billing${choice ? `&${billingQuery(choice)}` : ""}`;
  }
  return isCarriedDestination(next) ? `/account/signup?next=${encodeURIComponent(next)}` : "/account/signup";
}

/** The destination stored in a Google flow cookie, if any. */
export function destinationForFlow(flow: string | undefined): string | null {
  if (!flow) return null;
  const name = flow.replace(/^signup-/, "") as FlowName;
  if (name.startsWith("page:")) {
    const page = name.slice("page:".length);
    return isReturnPage(page) ? page : null;
  }
  const entry = Object.entries(CARRIED_DESTINATIONS).find(([, value]) => value === name);
  return entry ? entry[0] : null;
}

export function isSignupFlow(flow: string | undefined): boolean {
  return flow === "signup" || Boolean(flow?.startsWith("signup-"));
}
