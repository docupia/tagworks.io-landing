// TagWorks Notes beta testers: form rules shared by the apply page, its action and /admin.
// Database side: supabase/migrations/202612090005_notes_beta.sql.

import { LOCALES, type Locale } from "@/lib/i18n";

export const BETA_PATH = "/works/notes/beta";
export const BETA_DEVICES = ["iphone", "android", "mac", "windows", "other"] as const;
export type BetaDevice = (typeof BETA_DEVICES)[number];
export const BETA_STATUSES = ["applied", "selected", "declined", "withdrawn"] as const;
export type BetaStatus = (typeof BETA_STATUSES)[number];
/** Statuses the admin can set (withdrawing is the applicant's). */
export const ADMIN_BETA_STATUSES = ["applied", "selected", "declined"] as const;
export const BETA_USE_CASE_MAX = 1000;
/** How many testers the beta is looking for (shown on /admin). */
export const BETA_TARGET = { min: 15, max: 20 } as const;
/** Notes entitlement plan recorded for selected testers. */
export const BETA_TESTER_PLAN = "beta-tester";

export type BetaApplicationInput = { devices: BetaDevice[]; useCase: string; locale: Locale };

export function isBetaDevice(value: unknown): value is BetaDevice {
  return typeof value === "string" && (BETA_DEVICES as readonly string[]).includes(value);
}

/** Validates the apply form. */
export function parseBetaApplication(data: FormData, locale: string):
  { ok: true; value: BetaApplicationInput } | { ok: false; error: "devices" | "use_case" } {
  const devices = [...new Set(data.getAll("devices").filter(isBetaDevice))];
  if (!devices.length) return { ok: false, error: "devices" };
  const useCase = String(data.get("use_case") ?? "").replace(/\r\n?/g, "\n").trim();
  if (!useCase || useCase.length > BETA_USE_CASE_MAX) return { ok: false, error: "use_case" };
  return {
    ok: true,
    value: { devices, useCase, locale: (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : "en" },
  };
}

export function betaAdminEmail(input: BetaApplicationInput, email: string, siteUrl: string) {
  return {
    subject: "[TagWorks] Notes beta application",
    replyTo: email,
    text: [
      `Account: ${email}`,
      `Devices: ${input.devices.join(", ")}`,
      `Language: ${input.locale}`,
      "",
      "How they want to use Notes:",
      input.useCase,
      "",
      `Review: ${siteUrl}/admin#notes-beta`,
    ].join("\n"),
  };
}
