// One answer to "what can this account use", across TagWorks apps.
//
// Hosting's plan comes from billing_accounts (PayPal ledger, get_account_plan);
// every other app reads public.entitlements, where no row means the app's free
// plan. See supabase/migrations/202612090003_app_entitlements.sql.

import type { AccountPlan } from "@/lib/account-plan";

export const APPS = ["hosting", "notes"] as const;
export type AppId = (typeof APPS)[number];
export type EntitlementStatus = "active" | "cancelled" | "expired";
export type EntitlementSource = "billing" | "default" | "manual" | "promo" | "paypal";

export interface Entitlement {
  app: AppId;
  /** Plan id within the app ("free", "starter", "pro", "custom" for hosting; "free" for notes). */
  plan: string;
  status: EntitlementStatus;
  source: EntitlementSource;
  /** When a paid period ends (or ended), ISO 8601. */
  periodEnd: string | null;
}

export interface AppEntitlementRow {
  app: string;
  plan: string;
  status: string;
  source: string;
  period_end: Date | string | null;
}

/** Free plan every account gets in apps without a row. */
export const DEFAULT_PLANS: Record<Exclude<AppId, "hosting">, string> = { notes: "free" };

const asIso = (value: Date | string | null) => (value ? new Date(value).toISOString() : null);

/** Hosting, read from the existing plan rules (already accounts for grace periods and downgrades). */
export function hostingEntitlement(account: Pick<AccountPlan, "plan" | "subscriptionStatus" | "subscriptionPeriodEnd" | "paypalSubscriptionId" | "superAdmin">): Entitlement {
  const status = (account.subscriptionStatus ?? "").toUpperCase();
  return {
    app: "hosting",
    plan: account.plan,
    status: status === "CANCELLED" ? "cancelled" : status === "EXPIRED" || status === "SUSPENDED" ? "expired" : "active",
    source: account.paypalSubscriptionId ? "paypal" : account.plan === "free" ? "default" : "billing",
    periodEnd: account.subscriptionPeriodEnd,
  };
}

/**
 * The full list, one entry per app in APPS order. Unknown apps in the rows are
 * ignored; a row whose period has ended counts as expired.
 */
export function combineEntitlements(hosting: Entitlement, rows: readonly AppEntitlementRow[], now: Date = new Date()): Entitlement[] {
  const byApp = new Map(rows.map((row) => [row.app, row]));
  return APPS.map((app): Entitlement => {
    if (app === "hosting") return hosting;
    const row = byApp.get(app);
    if (!row) return { app, plan: DEFAULT_PLANS[app], status: "active", source: "default", periodEnd: null };
    const periodEnd = asIso(row.period_end);
    const ended = periodEnd !== null && Date.parse(periodEnd) <= now.getTime();
    const status: EntitlementStatus = row.status === "cancelled" || row.status === "expired" ? row.status : "active";
    const source: EntitlementSource = row.source === "promo" || row.source === "paypal" ? row.source : "manual";
    return { app, plan: row.plan, status: ended && status !== "cancelled" ? "expired" : status, source, periodEnd };
  });
}

/**
 * The plan that applies right now: an expired paid row falls back to the free
 * plan; a cancelled one keeps working until its period ends.
 */
export function effectivePlan(entitlement: Entitlement, now: Date = new Date()): string {
  if (entitlement.app === "hosting") return entitlement.plan; // get_account_plan already did this
  if (entitlement.status === "expired") return DEFAULT_PLANS[entitlement.app];
  if (entitlement.status === "cancelled" && entitlement.periodEnd && Date.parse(entitlement.periodEnd) <= now.getTime()) {
    return DEFAULT_PLANS[entitlement.app];
  }
  return entitlement.plan;
}

export function hasPlan(entitlements: readonly Entitlement[], app: AppId, plans: readonly string[], now: Date = new Date()): boolean {
  const entitlement = entitlements.find((item) => item.app === app);
  return Boolean(entitlement && plans.includes(effectivePlan(entitlement, now)));
}

/** Loads the list for a signed-in user, with the hosting account it was read from (server only). */
export async function loadEntitlements(ownerId: string): Promise<{ account: AccountPlan; entitlements: Entitlement[] }> {
  const [{ getAccountPlan }, { getDatabase }] = await Promise.all([import("@/lib/account-plan"), import("@/lib/database")]);
  const sql = getDatabase();
  const [account, rows] = await Promise.all([
    getAccountPlan(ownerId),
    sql<AppEntitlementRow[]>`select * from public.get_app_entitlements(${ownerId}::uuid)`,
  ]);
  return { account, entitlements: combineEntitlements(hostingEntitlement(account), rows) };
}

export async function getEntitlements(ownerId: string): Promise<Entitlement[]> {
  return (await loadEntitlements(ownerId)).entitlements;
}

/** The plan in effect for one non-hosting app, without loading the hosting account (server only). */
export async function getAppPlan(ownerId: string, app: Exclude<AppId, "hosting">): Promise<string> {
  const { getDatabase } = await import("@/lib/database");
  const rows = await getDatabase()<AppEntitlementRow[]>`select * from public.get_app_entitlements(${ownerId}::uuid)`;
  const placeholder: Entitlement = { app: "hosting", plan: "free", status: "active", source: "default", periodEnd: null };
  const entitlement = combineEntitlements(placeholder, rows).find((item) => item.app === app);
  return entitlement ? effectivePlan(entitlement) : DEFAULT_PLANS[app];
}
