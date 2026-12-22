import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { renderSitemap, sitemapEntries } from "../lib/sitemap";

const appDir = join(__dirname, "..", "app");

test("app/sitemap.xml is up to date (run `npm run sitemap` after adding a work, a post or a page)", () => {
  assert.equal(readFileSync(join(appDir, "sitemap.xml"), "utf8"), renderSitemap());
});

test("every sitemap URL is a page of its own, listed once, with a date", () => {
  const entries = sitemapEntries();
  assert.equal(new Set(entries.map((entry) => entry.path)).size, entries.length);
  for (const { path, lastmod } of entries) {
    assert.match(lastmod, /^\d{4}-\d{2}-\d{2}$/, path);
    const route = path === "/" ? "page.tsx"
      : path.startsWith("/labs/") && path.split("/").length === 3 ? "labs/[slug]/page.tsx"
      : path === "/labs/notes/beta" ? "labs/[slug]/beta/page.tsx"
      : path.startsWith("/blog/") ? "blog/[slug]/page.tsx"
      : path.startsWith("/webdesign/") ? "webdesign/[id]/page.tsx"
      : `${path.slice(1)}/page.tsx`;
    assert.ok(existsSync(join(appDir, route)), `${path} → app/${route}`);
    if (route === `${path.slice(1)}/page.tsx`) {
      assert.doesNotMatch(readFileSync(join(appDir, route), "utf8"), /^\s*robots:\s*\{\s*index:\s*false/m, `${path} is noindex`);
      // A page whose whole body is redirect(...) is not a page of its own.
      assert.doesNotMatch(readFileSync(join(appDir, route), "utf8"), /export default (async )?function \w+\([^)]*\)\s*\{\s*(?:permanentR|r)edirect\(/, `${path} only redirects`);
    }
  }
});

test("pages behind login, admin, redirects and /search stay out of the sitemap", () => {
  const paths = new Set(sitemapEntries().map((entry) => entry.path));
  for (const path of ["/account", "/admin", "/search", "/hosting/dashboard", "/hosting/billing", "/hosting/pages/new", "/hosting/pricing", "/hosting/affiliates", "/works"]) {
    assert.ok(!paths.has(path), path);
  }
});
