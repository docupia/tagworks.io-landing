import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { canViewSiteVisits, isCountedSitePath, isHostingApp, SITE_SECTIONS, siteSections, validVisitorId, validVisitPath } from "../lib/site-visits";

test("only public site paths are counted", () => {
  for (const path of ["/", "/hosting", "/blog", "/labs/notes", "/hosting/pricing", "/hosting/affiliates", "/account/login", "/account/signup"]) assert.equal(isCountedSitePath(path), true, path);
  for (const path of ["/hosting/dashboard", "/account", "/account/profile", "/account/settings", "/account/purchases", "/admin", "/hosting/pages/new", "/hosting/billing", "/api/site-visits", "/auth/callback", "/webdesign/0007/embed"]) assert.equal(isCountedSitePath(path), false, path);
  assert.equal(isCountedSitePath("/pagesx"), true);
});

test("visitor ids must be UUIDs", () => {
  assert.equal(validVisitorId("8F14E45F-CEEA-467A-9A36-DEDD4BEA2543"), "8f14e45f-ceea-467a-9a36-dedd4bea2543");
  assert.equal(validVisitorId("nope"), null);
  assert.equal(validVisitorId(undefined), null);
});

test("only the confirmed owner account can view visitor counts", () => {
  assert.equal(canViewSiteVisits({ email: "Docupia@gmail.com", email_confirmed_at: "2026-01-01" }), true);
  assert.equal(canViewSiteVisits({ email: "docupia@gmail.com", email_confirmed_at: undefined }), false);
  assert.equal(canViewSiteVisits({ email: "other@example.com", email_confirmed_at: "2026-01-01" }), false);
  assert.equal(canViewSiteVisits(null), false);
});

test("pages belong to the hosting, blog and labs sections", () => {
  assert.deepEqual(siteSections("/hosting"), ["hosting"]);
  assert.deepEqual(siteSections("/hosting/contact"), ["hosting"]);
  assert.deepEqual(siteSections("/labs/hosting"), ["hosting", "labs"]);
  assert.deepEqual(siteSections("/blog/host-chatgpt-html"), ["blog"]);
  assert.deepEqual(siteSections("/labs"), ["labs"]);
  assert.deepEqual(siteSections("/webdesign/0007"), ["labs"]);
  for (const path of ["/", "/blogger", "/hosting/dashboard", "/webdesign/0007/embed", "/admin"]) assert.deepEqual(siteSections(path), [], path);
  assert.ok(isHostingApp("/hosting") && !isHostingApp("/hosting/contact"));
});

test("the beacon's path must be a plain site path", () => {
  assert.equal(validVisitPath("/blog/a-post"), "/blog/a-post");
  for (const value of ["blog", "//evil.example", "/blog?q=1", `/${"a".repeat(300)}`, 5, undefined]) assert.equal(validVisitPath(value), null);
});

test("the database accepts exactly the sections the app sends", () => {
  const sql = readFileSync(join(__dirname, "../../../supabase/migrations/202612230001_site_visit_sections.sql"), "utf8");
  assert.ok(sql.includes(`check (section in (${SITE_SECTIONS.map((name) => `'${name}'`).join(", ")}))`));
});
