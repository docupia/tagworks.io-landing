import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { InvalidPublicNote, newPublicSlug, parsePublishRequest, PUBLIC_SLUG_PATTERN } from "../lib/notes/public";

test("public note slugs are 10 random lowercase letters or digits", () => {
  const slugs = new Set(Array.from({ length: 500 }, newPublicSlug));
  assert.equal(slugs.size, 500);
  for (const slug of slugs) assert.match(slug, PUBLIC_SLUG_PATTERN);
});

test("publish requests are checked before they reach the database", () => {
  assert.deepEqual(parsePublishRequest({ noteId: "n1", body: "제주 여행", tags: ["여행"] }), { noteId: "n1", body: "제주 여행", tags: ["여행"] });
  assert.throws(() => parsePublishRequest({ noteId: "", body: "x", tags: [] }), InvalidPublicNote);
  assert.throws(() => parsePublishRequest({ noteId: "n1", body: "  ", tags: [] }), InvalidPublicNote);
  assert.throws(() => parsePublishRequest({ noteId: "n1", body: "x".repeat(20_001), tags: [] }), InvalidPublicNote);
  assert.throws(() => parsePublishRequest({ noteId: "n1", body: "x", tags: Array(31).fill("t") }), InvalidPublicNote);
  assert.throws(() => parsePublishRequest({ noteId: "n1", body: "x", tags: [1] }), InvalidPublicNote);
});

test("public notes and search are reachable only through the granted functions", () => {
  const sql = readFileSync(join(__dirname, "../../../supabase/migrations/202612120003_public_notes_search.sql"), "utf8");
  assert.match(sql, /revoke all on public\.public_notes from public, anon, authenticated;/);
  for (const fn of ["publish_note(uuid, text, text, text[], text, integer)", "get_public_note(text)", "search_public_notes(text, boolean, integer)", "search_public_pages(text, integer)", "set_page_searchable(uuid, uuid, boolean)"]) {
    assert.ok(sql.includes(`grant execute on function public.${fn} to tagworks_ingest;`), fn);
  }
  // Search results are capped, and LIKE wildcards in the term match themselves.
  assert.match(sql, /limit least\(greatest\(coalesce\(max_items, 10\), 1\), 50\)/);
  assert.match(sql, /replace\(replace\(replace\(coalesce\(term, ''\), '\\', '\\\\'\), '%', '\\%'\), '_', '\\_'\)/);
});
