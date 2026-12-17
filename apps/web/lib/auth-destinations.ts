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

/** Sign-up screen path that keeps the destination (and, for billing, the chosen plan). */
export function signupPathFor(next: string, plan: string | null = null): string {
  if (next === "/hosting/billing") return `/account/signup?next=/hosting/billing${plan ? `&plan=${plan}` : ""}`;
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
