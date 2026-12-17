import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { easeInOutCubic, easeOutBack, progress, seeded } from "../components/webdesign/motion";
import { getWebdesign, isWebdesignId, parseStageTime, WEBDESIGNS } from "../lib/webdesign";

test("web design experiments have unique four-digit ids, a scene and sane timing", () => {
  const ids = WEBDESIGNS.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  const stage = readFileSync(join(__dirname, "..", "components", "webdesign", "stage.tsx"), "utf8");
  for (const item of WEBDESIGNS) {
    assert.ok(isWebdesignId(item.id), item.id);
    assert.match(item.made, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.duration > 0 && item.poster >= 0 && item.poster <= item.duration, item.id);
    assert.ok(stage.includes(`"${item.id}": Scene${item.id}`), `${item.id} is registered in stage.tsx`);
    assert.ok(existsSync(join(__dirname, "..", "components", "webdesign", `scene-${item.id}.tsx`)), `scene-${item.id}.tsx`);
  }
  assert.equal(getWebdesign("9999"), undefined);
  assert.ok(!isWebdesignId("1"));
});

test("?t= is read as seconds within the loop", () => {
  assert.equal(parseStageTime("3.5", 12), 3.5);
  assert.equal(parseStageTime("99", 12), 12);
  assert.equal(parseStageTime("-1", 12), null);
  assert.equal(parseStageTime("abc", 12), null);
  assert.equal(parseStageTime("", 12), null);
  assert.equal(parseStageTime(null, 12), null);
});

test("motion helpers are deterministic", () => {
  assert.equal(progress(0, 1, 2), 0);
  assert.equal(progress(1.5, 1, 2), 0.5);
  assert.equal(progress(3, 1, 2), 1);
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);
  assert.ok(Math.abs(easeOutBack(0)) < 1e-9);
  assert.ok(Math.abs(easeOutBack(1) - 1) < 1e-9);
  const a = seeded(7);
  const b = seeded(7);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});
