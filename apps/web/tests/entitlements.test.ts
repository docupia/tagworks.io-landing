import assert from "node:assert/strict";
import test from "node:test";
import { combineEntitlements, effectivePlan, hasPlan, hostingEntitlement } from "../lib/entitlements";

const now = new Date("2026-12-09T00:00:00Z");
const hostingFree = hostingEntitlement({ plan: "free", subscriptionStatus: null, subscriptionPeriodEnd: null, paypalSubscriptionId: null, superAdmin: false });

test("hosting comes from the existing plan", () => {
  assert.deepEqual(hostingFree, { app: "hosting", plan: "free", status: "active", source: "default", periodEnd: null });
  const pro = hostingEntitlement({ plan: "pro", subscriptionStatus: "ACTIVE", subscriptionPeriodEnd: "2027-01-01T00:00:00.000Z", paypalSubscriptionId: "I-1", superAdmin: false });
  assert.deepEqual(pro, { app: "hosting", plan: "pro", status: "active", source: "paypal", periodEnd: "2027-01-01T00:00:00.000Z" });
  assert.equal(hostingEntitlement({ plan: "pro", subscriptionStatus: "CANCELLED", subscriptionPeriodEnd: null, paypalSubscriptionId: "I-1", superAdmin: false }).status, "cancelled");
  assert.equal(hostingEntitlement({ plan: "custom", subscriptionStatus: null, subscriptionPeriodEnd: null, paypalSubscriptionId: null, superAdmin: false }).source, "billing");
});

test("apps without a row get their free plan", () => {
  assert.deepEqual(combineEntitlements(hostingFree, [], now), [
    hostingFree,
    { app: "notes", plan: "free", status: "active", source: "default", periodEnd: null },
  ]);
});

test("rows are read, unknown apps ignored, ended periods expire", () => {
  const list = combineEntitlements(hostingFree, [
    { app: "notes", plan: "plus", status: "active", source: "promo", period_end: new Date("2026-12-01T00:00:00Z") },
    { app: "rocket", plan: "x", status: "active", source: "manual", period_end: null },
  ], now);
  assert.equal(list.length, 2);
  assert.deepEqual(list[1], { app: "notes", plan: "plus", status: "expired", source: "promo", periodEnd: "2026-12-01T00:00:00.000Z" });
  assert.equal(effectivePlan(list[1], now), "free");
  assert.equal(hasPlan(list, "notes", ["plus"], now), false);
});

test("a cancelled plan keeps working until its period ends", () => {
  const [, notes] = combineEntitlements(hostingFree, [
    { app: "notes", plan: "plus", status: "cancelled", source: "paypal", period_end: "2026-12-20T00:00:00Z" },
  ], now);
  assert.equal(notes.status, "cancelled");
  assert.equal(effectivePlan(notes, now), "plus");
  assert.equal(effectivePlan(notes, new Date("2026-12-21T00:00:00Z")), "free");
  assert.equal(hasPlan([hostingFree, notes], "notes", ["plus"], now), true);
  assert.equal(hasPlan([hostingFree, notes], "hosting", ["starter", "pro"], now), false);
});

test("login destinations: only fixed paths, and Google flows map both ways", async () => {
  const { carriedDestination, destinationForFlow, googleFlowName, isSignupFlow, ALLOWED_DESTINATIONS, signupPathFor } = await import("../lib/auth-destinations");
  assert.equal(carriedDestination("/account"), "/account");
  assert.equal(carriedDestination("/hosting/billing"), "/hosting/billing");
  assert.equal(carriedDestination("https://evil.example"), "/hosting");
  assert.equal(carriedDestination("//evil.example"), "/hosting");
  assert.equal(carriedDestination(undefined), "/hosting");
  // The flow names the existing Google sign-ins already use stay the same.
  assert.equal(googleFlowName("/hosting/billing", false), "billing");
  assert.equal(googleFlowName("/hosting/billing", true), "signup-billing");
  assert.equal(googleFlowName("/hosting/dashboard/affiliates", true), "signup-affiliates");
  assert.equal(googleFlowName("/hosting", false), "login");
  assert.equal(googleFlowName("/hosting", true), "signup");
  assert.equal(googleFlowName("/account", false), "account");
  for (const next of ["/hosting/billing", "/hosting/dashboard/affiliates", "/account", "/notes", "/labs/notes/beta"]) {
    assert.equal(destinationForFlow(googleFlowName(next, false)), next);
    assert.equal(destinationForFlow(googleFlowName(next, true)), next);
  }
  assert.equal(destinationForFlow("login"), null);
  assert.equal(destinationForFlow("signup"), null);
  assert.equal(destinationForFlow(undefined), null);
  assert.equal(isSignupFlow("signup-account"), true);
  assert.equal(isSignupFlow("account"), false);
  assert.ok(ALLOWED_DESTINATIONS.has("/hosting/pages/new"));
  assert.ok(!ALLOWED_DESTINATIONS.has("/admin"));
  // A plan without a billing period (links from before 2026-12-17) continues as monthly.
  assert.equal(signupPathFor("/hosting/billing", "pro"), "/account/signup?next=/hosting/billing&plan=pro&interval=month");
  assert.equal(signupPathFor("/hosting/billing", "pro", "year"), "/account/signup?next=/hosting/billing&plan=pro&interval=year");
  assert.equal(signupPathFor("/hosting/billing", "custom", "year"), "/account/signup?next=/hosting/billing");
  assert.equal(signupPathFor("/hosting/dashboard/affiliates"), "/account/signup?next=%2Fhosting%2Fdashboard%2Faffiliates");
  assert.equal(signupPathFor("/notes"), "/account/signup?next=%2Fnotes");
  assert.equal(signupPathFor("/hosting"), "/account/signup");
});

test("billing choice: the plan and billing period picked on a pricing table reach billing", async () => {
  const {
    billingChoice, billingChoiceCookie, billingChoiceFromCookie, billingQuery, destinationWithChoice, loginPathFor,
  } = await import("../lib/auth-destinations");
  assert.deepEqual(billingChoice("starter", "year"), { plan: "starter", interval: "year" });
  assert.deepEqual(billingChoice("pro", undefined), { plan: "pro", interval: "month" });
  assert.deepEqual(billingChoice("pro", "weekly"), { plan: "pro", interval: "month" });
  assert.equal(billingChoice("free", "year"), null);
  assert.equal(billingChoice("custom", "year"), null);
  assert.equal(billingChoice(undefined, "year"), null);
  const yearly = billingChoice("starter", "year");
  assert.equal(billingQuery(yearly), "plan=starter&interval=year");
  assert.equal(billingQuery(null), "");
  // Login → sign-up → billing keeps both.
  assert.equal(loginPathFor("/hosting/billing", yearly), "/account/login?next=/hosting/billing&plan=starter&interval=year");
  assert.equal(loginPathFor("/hosting/billing"), "/account/login?next=/hosting/billing");
  assert.equal(destinationWithChoice("/hosting/billing", yearly), "/hosting/billing?plan=starter&interval=year");
  assert.equal(destinationWithChoice("/hosting/billing", null), "/hosting/billing");
  // Other destinations ignore a choice and keep their old login paths.
  assert.equal(destinationWithChoice("/notes", yearly), "/notes");
  assert.equal(loginPathFor("/notes", yearly), "/account/login?next=%2Fnotes");
  assert.equal(loginPathFor("/hosting", yearly), "/account/login");
  assert.equal(loginPathFor("https://evil.example"), "/account/login");
  // Google sign-in carries it in a cookie.
  assert.deepEqual(billingChoiceFromCookie(billingChoiceCookie(yearly!)), yearly);
  assert.equal(billingChoiceFromCookie(undefined), null);
  assert.equal(billingChoiceFromCookie("free:year"), null);
});

test("billing choice copy names the plan, period and price", async () => {
  const { billingChoiceLabel, billingChoiceLine } = await import("../lib/billing-choice-copy");
  assert.equal(billingChoiceLabel("en", { plan: "starter", interval: "year" }), "Starter yearly ($48 a year)");
  assert.equal(billingChoiceLabel("en", { plan: "starter", interval: "month" }), "Starter monthly ($5 a month)");
  assert.equal(billingChoiceLabel("ko", { plan: "pro", interval: "year" }), "Pro 연간(연 $144)");
  assert.equal(billingChoiceLine("ko", { plan: "starter", interval: "year" }, "로그인하면 {choice} 결제로 이어집니다."), "로그인하면 Starter 연간(연 $48) 결제로 이어집니다.");
  assert.equal(billingChoiceLabel("ja", { plan: "starter", interval: "year" }), "Starter 年払い（年 $48）");
});
