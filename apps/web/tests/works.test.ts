import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { translate } from "../lib/translations";
import { WORKS } from "../lib/works";

const sitemap = readFileSync(join(__dirname, "..", "app", "sitemap.xml"), "utf8");

test("works have unique slugs, start months and complete copy", () => {
  assert.equal(new Set(WORKS.map((work) => work.slug)).size, WORKS.length);
  for (const work of WORKS) {
    assert.match(work.started, /^\d{4}-(0[1-9]|1[0-2])$/);
    assert.ok(work.href.startsWith("/"));
    assert.ok(work.features.length >= 2, `${work.slug} needs features`);
    for (const [english, korean] of [work.summary, work.why, work.open, ...work.features]) {
      assert.ok(english.trim() && korean.trim(), `${work.slug} has empty copy`);
    }
  }
});

test("every work's copy is translated (it is shown through tx() from data, so the source scan can't see it)", () => {
  const missing: string[] = [];
  for (const work of WORKS) {
    for (const [english] of [work.summary, work.why, work.open, ...work.features]) {
      for (const locale of ["ja", "es", "de", "zh"] as const) {
        if (translate(locale, english) === english) missing.push(`${locale}: ${english}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("sitemap.xml lists /works and every work", () => {
  assert.ok(sitemap.includes("<loc>https://tagworks.io/works</loc>"));
  for (const work of WORKS) assert.ok(sitemap.includes(`<loc>https://tagworks.io/works/${work.slug}</loc>`), work.slug);
});
