import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { BAMBOO_COPY } from "../app/bambooecho/copy";
import { BAMBOO_DAILY_LIMIT, BAMBOO_MAX_LENGTH, cleanBambooBody } from "../app/bambooecho/rules";

const sql = readFileSync(join(__dirname, "../../../supabase/migrations/202612140001_bamboo_echo.sql"), "utf8");

test("Bamboo Echo drafts are trimmed and kept within one A4 page", () => {
  assert.equal(cleanBambooBody("  hello\r\nworld  "), "hello\nworld");
  assert.equal(cleanBambooBody("   "), null);
  assert.equal(cleanBambooBody("a".repeat(BAMBOO_MAX_LENGTH)), "a".repeat(BAMBOO_MAX_LENGTH));
  assert.equal(cleanBambooBody("a".repeat(BAMBOO_MAX_LENGTH + 1)), null);
  assert.equal(cleanBambooBody(42), null);
});

test("the database enforces the same length, and the daily limit is passed in from the app", () => {
  assert.ok(sql.includes(`between 1 and ${BAMBOO_MAX_LENGTH}`));
  assert.equal(BAMBOO_DAILY_LIMIT, 10);
  assert.match(sql, /revoke all on public\.bamboo_posts from public, anon, authenticated;/);
  // Readers never get the writer: the read functions return no owner_id.
  for (const fn of ["bamboo_sequence", "bamboo_posts_by_ids"]) {
    const body = sql.slice(sql.indexOf(`function public.${fn}`), sql.indexOf("$$;", sql.indexOf(`function public.${fn}`)));
    assert.ok(!body.includes("owner_id"), fn);
  }
});

test("every language has every Bamboo Echo text", () => {
  const keys = Object.keys(BAMBOO_COPY.en).sort();
  for (const [locale, copy] of Object.entries(BAMBOO_COPY)) {
    assert.deepEqual(Object.keys(copy).sort(), keys, locale);
    for (const [key, value] of Object.entries(copy)) assert.ok(value.trim(), `${locale}.${key}`);
    assert.ok(copy.remaining.includes("{n}"), `${locale}.remaining`);
  }
});

test("Bamboo Echo stays in its own folder: no file outside it imports it", () => {
  const root = join(__dirname, "..");
  const walk = (dir: string): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`;
      if (path === "app/bambooecho") return [];
      return entry.isDirectory() ? walk(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
    });
  const outside = ["app", "components", "lib"].flatMap(walk);
  for (const file of outside) assert.doesNotMatch(readFileSync(join(root, file), "utf8"), /app\/bambooecho\/|from "\.\.?\/bambooecho/, file);
});
