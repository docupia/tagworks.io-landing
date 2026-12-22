import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { breadcrumbJsonLd, metaDescription, OG_IMAGES, siteJsonLd, SITE_ORIGIN } from "../lib/seo";
import { WEBDESIGNS } from "../lib/webdesign";

const webDir = join(__dirname, "..");

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? pages(path) : name === "page.tsx" ? [path] : [];
  });
}

test("the link-preview picture exists and is 1200×630", () => {
  const file = join(webDir, "public", OG_IMAGES[0].url.slice(SITE_ORIGIN.length));
  assert.ok(existsSync(file));
  const png = readFileSync(file);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [OG_IMAGES[0].width, OG_IMAGES[0].height]);
});

test("a page with its own openGraph also passes the link-preview picture", () => {
  for (const file of pages(join(webDir, "app"))) {
    const source = readFileSync(file, "utf8");
    if (source.includes("openGraph:")) assert.match(source, /images: OG_IMAGES/, file);
  }
});

test("meta descriptions fit a search result", () => {
  assert.equal(metaDescription("Short."), "Short.");
  for (const item of WEBDESIGNS) {
    for (const summary of item.summary) {
      const short = metaDescription(summary);
      assert.ok(short.length >= 20 && short.length <= 160, `${item.id}: ${short.length}`);
    }
  }
  const long = metaDescription("word ".repeat(80));
  assert.ok(long.length <= 160 && long.endsWith("word…"));
});

test("structured data uses absolute URLs in order", () => {
  assert.equal(siteJsonLd()["@graph"].length, 2);
  const list = breadcrumbJsonLd([{ name: "Labs", path: "/labs" }, { name: "Notes", path: "/labs/notes" }]).itemListElement;
  assert.deepEqual(list.map((item) => [item.position, item.item]), [
    [1, "https://tagworks.io/"], [2, "https://tagworks.io/labs"], [3, "https://tagworks.io/labs/notes"],
  ]);
});
