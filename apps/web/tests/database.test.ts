import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { CONNECTION_OPTIONS } from "../lib/database";

test("queries are never sent back to back through the transaction pooler", () => {
  assert.equal(CONNECTION_OPTIONS.max_pipeline, 0);
  assert.equal(CONNECTION_OPTIONS.prepare, false);
});

test("functions run in Seoul, next to the Supabase project (ap-northeast-2)", () => {
  const config = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")) as { regions?: string[] };
  assert.deepEqual(config.regions, ["icn1"]);
});
