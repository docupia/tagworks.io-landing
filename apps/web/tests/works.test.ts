import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { translate } from "../lib/translations";
import { filterWorks, sortWorks, WORK_KINDS, WORK_STATUSES, WORKS, workTags } from "../lib/works";
import { CONSULTING_SERVICES } from "../lib/consulting";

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
    const startCopy = work.start ? [work.start.label, work.start.signedInLabel] : [];
    for (const [english] of [work.summary, work.why, work.open, ...work.features, ...startCopy]) {
      for (const locale of ["ja", "es", "de", "zh"] as const) {
        if (translate(locale, english) === english) missing.push(`${locale}: ${english}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("a work's start button goes straight to its first step", () => {
  const hosting = WORKS.find((work) => work.slug === "hosting");
  assert.equal(hosting?.start?.href, "/account/signup");
  assert.equal(hosting?.start?.signedInHref, "/hosting/pages/new");
  for (const work of WORKS) {
    if (!work.start) continue;
    assert.ok(work.start.href.startsWith("/") && work.start.signedInHref.startsWith("/"), work.slug);
    assert.ok(work.start.label.every((copy) => copy.trim()) && work.start.signedInLabel.every((copy) => copy.trim()), work.slug);
  }
});

test("sitemap.xml lists /labs and every work", () => {
  assert.ok(sitemap.includes("<loc>https://tagworks.io/labs</loc>"));
  for (const work of WORKS) assert.ok(sitemap.includes(`<loc>https://tagworks.io/labs/${work.slug}</loc>`), work.slug);
});

test("works have a known status and kind, tags, and drawable art", () => {
  for (const work of WORKS) {
    assert.ok((WORK_STATUSES as readonly string[]).includes(work.status), work.slug);
    assert.ok((WORK_KINDS as readonly string[]).includes(work.kind), work.slug);
    assert.ok(work.tags.length >= 1, `${work.slug} needs tags`);
    assert.match(work.art.from, /^#[0-9a-f]{6}$/i);
    assert.match(work.art.to, /^#[0-9a-f]{6}$/i);
    assert.ok(work.art.mark.length >= 1 && work.art.mark.length <= 4);
    if (work.image) assert.match(work.image, /^\/[\w./-]+\.(png|jpe?g|webp|avif)$/);
  }
});

test("works are listed newest first; the same month goes by the order added", () => {
  const sorted = sortWorks([
    { ...WORKS[0], slug: "hosting", pinned: true, started: "2025-01" },
    { ...WORKS[0], slug: "notes", started: "2026-06" },
  ]);
  assert.deepEqual(sorted.map((work) => work.slug), ["notes", "hosting"]);
  assert.deepEqual(sortWorks().map((work) => work.slug), ["healthroutine", "accountbook", "bambooecho", "notes", "hosting"]);
});

test("works filter by kind and by tag (tag spelling doesn't matter)", () => {
  assert.deepEqual(filterWorks(WORKS, { kind: "app" }).map((work) => work.slug), ["notes", "bambooecho", "accountbook", "healthroutine"]);
  assert.deepEqual(filterWorks(WORKS, { tag: "mcp" }).map((work) => work.slug), ["hosting"]);
  assert.equal(filterWorks(WORKS, { kind: "nonsense" }).length, WORKS.length);
  assert.deepEqual(filterWorks(WORKS, { kind: "game" }), []);
  const tags = workTags(WORKS);
  assert.equal(tags[0].label, "만들기");
  assert.equal(tags[0].count, WORKS.length);
});

test("consulting services (shown from data) are translated", () => {
  const missing: string[] = [];
  for (const service of CONSULTING_SERVICES) {
    for (const [english] of [service.name, service.body]) {
      for (const locale of ["ja", "es", "de", "zh"] as const) {
        if (translate(locale, english) === english) missing.push(`${locale}: ${english}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("each project's home post is published, and projects run in start order", async () => {
  const { BLOG_POSTS } = await import("../lib/blog-posts");
  const { projectsInOrder } = await import("../lib/works");
  for (const work of WORKS) {
    if (work.homePost) assert.ok(BLOG_POSTS.some((post) => post.slug === work.homePost), `${work.slug}: ${work.homePost} is not published`);
  }
  assert.deepEqual(projectsInOrder().map((work) => work.slug), ["hosting", "notes", "bambooecho", "accountbook", "healthroutine"]);
});
