import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { configChecks, publicAddresses } from "../lib/config-check";

test("the settings check names what is missing, never values", () => {
  const checks = configChecks({ CRON_SECRET: "x", RESEND_API_KEY: " " });
  assert.equal(checks.find((item) => item.id === "cron")?.ok, true);
  assert.deepEqual(checks.find((item) => item.id === "email")?.missing, ["RESEND_API_KEY"]);
  assert.ok(checks.find((item) => item.id === "paypal")?.missing.includes("PAYPAL_PRO_YEARLY_PLAN_ID"));
  assert.ok(!JSON.stringify(checks).includes('"x"'));
});

test("public addresses must be the real domains, not vercel.app", () => {
  const [site, publisher] = publicAddresses({ NEXT_PUBLIC_SITE_URL: "https://tagworks-io-landing.vercel.app", NEXT_PUBLIC_PUBLISHER_URL: "https://tagworks-publisher.vercel.app" });
  assert.equal(site.ok, false);
  assert.equal(publisher.ok, false);
  assert.equal(publicAddresses({ NEXT_PUBLIC_SITE_URL: "https://tagworks.io" })[0].ok, true);
});

test("vercel.json schedules the daily job at an existing route, once a day (works on Hobby too)", () => {
  const config = JSON.parse(readFileSync(join(__dirname, "..", "vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };
  for (const cron of config.crons) {
    assert.ok(existsSync(join(__dirname, "..", "app", `${cron.path}/route.ts`)), cron.path);
    assert.match(cron.schedule, /^\d+ \d+ \* \* \*$/, `${cron.path} runs at most once a day`);
  }
});
