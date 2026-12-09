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
  assert.equal(carriedDestination("https://evil.example"), "/hosting/dashboard");
  assert.equal(carriedDestination("//evil.example"), "/hosting/dashboard");
  assert.equal(carriedDestination(undefined), "/hosting/dashboard");
  // The flow names the existing Google sign-ins already use stay the same.
  assert.equal(googleFlowName("/hosting/billing", false), "billing");
  assert.equal(googleFlowName("/hosting/billing", true), "signup-billing");
  assert.equal(googleFlowName("/hosting/dashboard/affiliates", true), "signup-affiliates");
  assert.equal(googleFlowName("/hosting/dashboard", false), "login");
  assert.equal(googleFlowName("/hosting/dashboard", true), "signup");
  assert.equal(googleFlowName("/account", false), "account");
  for (const next of ["/hosting/billing", "/hosting/dashboard/affiliates", "/account", "/notes", "/works/notes/beta"]) {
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
  assert.equal(signupPathFor("/hosting/billing", "pro"), "/account/signup?next=/hosting/billing&plan=pro");
  assert.equal(signupPathFor("/hosting/dashboard/affiliates"), "/account/signup?next=%2Fhosting%2Fdashboard%2Faffiliates");
  assert.equal(signupPathFor("/notes"), "/account/signup?next=%2Fnotes");
  assert.equal(signupPathFor("/hosting/dashboard"), "/account/signup");
});
