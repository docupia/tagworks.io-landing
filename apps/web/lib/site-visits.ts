import type { User } from "@supabase/supabase-js";

export const SITE_VISITOR_COOKIE = "tagworks-vid";
export const SITE_VISITOR_MAX_AGE = 365 * 24 * 60 * 60;
/** Set on a browser where the administrator has signed in: never counted again, signed in or not. */
export const SITE_OWNER_COOKIE = "tagworks-owner";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEMBER_PATHS = ["/hosting/dashboard", "/hosting/pages", "/hosting/billing", "/auth", "/api", "/account/profile", "/account/settings", "/account/purchases", "/admin"];

export type SiteVisitSummary = { range_days: number; visitors: number };

/** Parts of the site with their own visitor count on /admin (same names as in migration 202612230001). */
export const SITE_SECTIONS = ["hosting", "blog", "labs"] as const;
export type SiteSection = (typeof SITE_SECTIONS)[number];
export type SiteSectionVisitSummary = SiteVisitSummary & { section: SiteSection };

// Only public tagworks.io pages count; the member area and API do not.
export function isCountedSitePath(pathname: string) {
  // /account itself is the signed-in overview; /account/login and /account/signup stay public.
  if (pathname === "/account" || pathname === "/account/") return false;
  // A Web Design Lab sample shown inside another page's frame (0013) is not a visit of its own.
  if (/^\/webdesign\/[^/]+\/embed\/?$/.test(pathname)) return false;
  return !MEMBER_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** /hosting is a public page for visitors and the Hosting app for members, who are not counted there. */
export function isHostingApp(pathname: string) {
  return pathname === "/hosting" || pathname === "/hosting/";
}

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** Sections a counted page belongs to. The Hosting overview is part of Labs, so it is in both. */
export function siteSections(pathname: string): SiteSection[] {
  if (!isCountedSitePath(pathname)) return [];
  const sections: SiteSection[] = [];
  if (under(pathname, "/hosting") || under(pathname, "/labs/hosting")) sections.push("hosting");
  if (under(pathname, "/blog")) sections.push("blog");
  if (under(pathname, "/labs") || under(pathname, "/webdesign")) sections.push("labs");
  return sections;
}

/** Page path sent by the beacon, or null when it is not a plain site path. */
export function validVisitPath(value: unknown) {
  return typeof value === "string" && value.length <= 300 && /^\/(?!\/)[^?#\s]*$/.test(value) ? value : null;
}

export function validVisitorId(value: string | undefined) {
  return value && UUID.test(value) ? value.toLowerCase() : null;
}

export function canViewSiteVisits(user: Pick<User, "email" | "email_confirmed_at"> | null | undefined) {
  return user?.email?.toLowerCase() === "docupia@gmail.com" && Boolean(user.email_confirmed_at);
}
