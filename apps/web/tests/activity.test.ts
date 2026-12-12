import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { mergeActivity, type ActivityItem } from "../lib/activity";

const item = (app: ActivityItem["app"], itemId: string, occurredAt: string, title = itemId): ActivityItem =>
  ({ app, itemId, kind: app === "notes" ? "note" : "published", title, occurredAt });

test("My space feed: account and device items merge newest first, one per item, at most 20", () => {
  const server = [item("hosting", "p1", "2026-12-12T03:00:00.000Z"), item("notes", "n1", "2026-12-10T00:00:00.000Z", "old")];
  const local = [item("notes", "n1", "2026-12-12T05:00:00.000Z", "edited here"), item("notes", "n2", "2026-12-11T00:00:00.000Z")];
  const merged = mergeActivity([server, local]);
  assert.deepEqual(merged.map((entry) => `${entry.app}:${entry.itemId}`), ["notes:n1", "hosting:p1", "notes:n2"]);
  assert.equal(merged[0].title, "edited here");

  const many = Array.from({ length: 20 }, (_, index) => item("hosting", `s${index}`, new Date(Date.UTC(2026, 11, 1, index)).toISOString()));
  const device = Array.from({ length: 20 }, (_, index) => item("notes", `d${index}`, new Date(Date.UTC(2026, 11, 1, index, 30)).toISOString()));
  const top = mergeActivity([many, device]);
  assert.equal(top.length, 20);
  assert.equal(top[0].itemId, "d19");
  assert.equal(top[19].itemId, "s10");
});

test("activity_items is only reachable through get_activity_feed", () => {
  const sql = readFileSync(join(__dirname, "../../../supabase/migrations/202612120001_activity_items.sql"), "utf8");
  assert.match(sql, /revoke all on public\.activity_items from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.get_activity_feed\(uuid, timestamptz, integer\) to tagworks_ingest;/);
  assert.match(sql, /limit least\(greatest\(coalesce\(max_items, 20\), 1\), 50\)/);
});
