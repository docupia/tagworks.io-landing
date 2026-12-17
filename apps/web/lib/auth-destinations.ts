// Where a visitor may land after logging in or signing up (/account/login,
// /account/signup, Google sign-in and the e-mail confirmation link). Anything
// else falls back to TagWorks Hosting (/hosting, the app). Only these fixed paths are
// accepted, so a crafted ?next= can never send someone off-site.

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
} as const;

export type CarriedDestination = keyof typeof CARRIED_DESTINATIONS;
type FlowName = (typeof CARRIED_DESTINATIONS)[CarriedDestination];

/** Every path the auth callback may redirect to. */
export const ALLOWED_DESTINATIONS: ReadonlySet<string> = new Set([
  // "/hosting/dashboard" stays allowed for links sent before 2026-12-10; it redirects to /hosting.
  DEFAULT_DESTINATION, "/hosting/dashboard", "/hosting/pages/new", ...Object.keys(CARRIED_DESTINATIONS),
]);

export function isCarriedDestination(value: unknown): value is CarriedDestination {
  return typeof value === "string" && Object.hasOwn(CARRIED_DESTINATIONS, value);
}

/** The ?next= a login or sign-up screen keeps, or the default. */
export function carriedDestination(value: unknown): string {
  return isCarriedDestination(value) ? value : DEFAULT_DESTINATION;
}

/** Cookie value telling the callback where a Google sign-in should continue. */
export function googleFlowName(next: string, fromSignup: boolean): string {
  const flow = isCarriedDestination(next) ? CARRIED_DESTINATIONS[next] : null;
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

/** Where to go after logging in or signing up: billing keeps the chosen plan and billing period. */
export function destinationWithChoice(next: string, choice: BillingChoice | null): string {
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
  const entry = Object.entries(CARRIED_DESTINATIONS).find(([, value]) => value === name);
  return entry ? entry[0] : null;
}

export function isSignupFlow(flow: string | undefined): boolean {
  return flow === "signup" || Boolean(flow?.startsWith("signup-"));
}
