import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { easeInOutCubic, easeOutBack, progress, seeded } from "../components/webdesign/motion";
import { getWebdesign, isWebdesignId, parseStageTime, WEBDESIGNS } from "../lib/webdesign";

test("web design experiments have unique four-digit ids, a scene and sane timing", () => {
  const ids = WEBDESIGNS.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  const scenes = readFileSync(join(__dirname, "..", "components", "webdesign", "scenes.ts"), "utf8");
  for (const item of WEBDESIGNS) {
    assert.ok(isWebdesignId(item.id), item.id);
    assert.match(item.made, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.duration > 0 && item.poster >= 0 && item.poster <= item.duration, item.id);
    assert.ok(scenes.includes(`"${item.id}": Scene${item.id}`), `${item.id} is registered in scenes.ts`);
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

// 0002 — comic playground physics
import { advanceDemo, createWorld, demoWorldAt, FLOOR_Y, IDLE_INPUT, step } from "../components/webdesign/toon/physics";

const WORDS = { thud: "THUD!", bam: "BAM!", tok: "TOK!", boing: "BOING!", bonk: "BONK!" };
const CHIPS = [{ label: "#Making", color: "#bfdbfe" }];

test("0002 demo replays to the same frame every time", () => {
  const a = demoWorldAt(WORDS, CHIPS, 9.3);
  const b = createWorld(WORDS, CHIPS);
  advanceDemo(b, 4);
  advanceDemo(b, 9.3);
  assert.deepEqual([a.hero.x, a.hero.y, a.hero.vx, a.hero.vy, a.score], [b.hero.x, b.hero.y, b.hero.vx, b.hero.vy, b.score]);
  assert.deepEqual(a.log, b.log);
});

test("0002 demo shows every collision effect", () => {
  const world = demoWorldAt(WORDS, CHIPS, 16);
  const kinds = new Set(world.log.map((item) => item.kind));
  for (const kind of ["jump", "airJump", "tok", "thud", "bam", "boing", "collect"] as const) assert.ok(kinds.has(kind), kind);
  // Nothing escapes the room.
  assert.ok(world.hero.x >= 20 && world.hero.x + world.hero.w <= 1900 && world.hero.y + world.hero.h <= FLOOR_Y);
});

test("0002 gravity lands a dropped hero on the floor with a THUD", () => {
  const world = createWorld(WORDS, CHIPS);
  world.hero.x = 1100;
  world.hero.y = 100;
  for (let i = 0; i < 120; i += 1) step(world, IDLE_INPUT);
  assert.equal(world.hero.y + world.hero.h, FLOOR_Y);
  assert.ok(world.hero.onGround);
  assert.ok(world.log.some((item) => item.kind === "thud"));
});

test("0002 pointing at the edge runs the hero into the wall (BAM), close by only walks", () => {
  const world = createWorld(WORDS, CHIPS);
  world.hero.x = 1000;
  for (let i = 0; i < 10; i += 1) step(world, { ...IDLE_INPUT, targetX: 1250 });
  assert.equal(world.hero.mode, "walk");
  world.hero.x = 450;
  for (let i = 0; i < 120; i += 1) step(world, { ...IDLE_INPUT, targetX: 5 });
  assert.ok(world.log.some((item) => item.kind === "bam"));
});

test("0002 platforms are one-way: jump up through, land on top", () => {
  const world = createWorld(WORDS, CHIPS);
  world.hero.x = 420; // under the first platform (300…620, top 720)
  // A standing jump falls short of 240 px; the air jump gets there.
  step(world, { ...IDLE_INPUT, jumpPressed: true, jumpHeld: true });
  for (let i = 0; i < 15; i += 1) step(world, { ...IDLE_INPUT, jumpHeld: true });
  step(world, { ...IDLE_INPUT, jumpPressed: true, jumpHeld: true });
  for (let i = 0; i < 25; i += 1) step(world, { ...IDLE_INPUT, jumpHeld: true });
  for (let i = 0; i < 60; i += 1) step(world, IDLE_INPUT);
  assert.ok(world.hero.onGround);
  assert.equal(world.hero.y + world.hero.h, 720);
});

test("Web Design Lab is a Labs work whose experiments all reach the sitemap", async () => {
  const { getWork } = await import("../lib/works");
  const { sitemapEntries } = await import("../lib/sitemap");
  const lab = getWork("webdesign");
  assert.equal(lab?.href, "/webdesign");
  assert.equal(lab?.home, false, "Labs only, not on the home page");
  const paths = new Set(sitemapEntries().map((entry) => entry.path));
  for (const path of ["/labs/webdesign", "/webdesign", ...WEBDESIGNS.map((item) => `/webdesign/${item.id}`)]) assert.ok(paths.has(path), path);
});

test("experiments page to their neighbours by number", async () => {
  const { webdesignNeighbors } = await import("../lib/webdesign");
  const ids = [...WEBDESIGNS].map((item) => item.id).sort();
  assert.equal(webdesignNeighbors(ids[0]).previous, undefined);
  assert.equal(webdesignNeighbors(ids[ids.length - 1]).next, undefined);
  if (ids.length > 1) assert.equal(webdesignNeighbors(ids[0]).next?.id, ids[1]);
});

// 0003 — live weather sky
import { conditionFromCode, placeFromHeaders, weatherFromOpenMeteo, weatherFromQuery, DEFAULT_PLACE } from "../lib/webdesign-weather";

test("0003 reads the visitor's city from Vercel's headers, rounded, with Seoul as the fallback", () => {
  const place = placeFromHeaders(new Headers({
    "x-vercel-ip-city": "Kuala%20Lumpur", "x-vercel-ip-latitude": "3.1412", "x-vercel-ip-longitude": "101.6865",
  }));
  assert.deepEqual(place, { city: "Kuala Lumpur", latitude: 3.1, longitude: 101.7 });
  assert.deepEqual(placeFromHeaders(new Headers()), DEFAULT_PLACE);
});

test("0003 turns weather codes into skies", () => {
  assert.equal(conditionFromCode(0).condition, "clear");
  assert.equal(conditionFromCode(2).condition, "partly");
  assert.equal(conditionFromCode(3).condition, "cloudy");
  assert.equal(conditionFromCode(45).condition, "fog");
  assert.equal(conditionFromCode(53).condition, "rain");
  assert.equal(conditionFromCode(65).intensity, 1);
  assert.equal(conditionFromCode(75).condition, "snow");
  assert.equal(conditionFromCode(95).condition, "storm");
});

test("0003 reads an Open-Meteo answer and rejects anything else", () => {
  const sky = weatherFromOpenMeteo({ current: { weather_code: 61, cloud_cover: 92, wind_speed_10m: 27.4, is_day: 0, temperature_2m: 24.6 } }, "Busan");
  assert.deepEqual(sky, { city: "Busan", condition: "rain", intensity: 0.5, cloudCover: 92, windKmh: 27.4, isDay: false, temperature: 25, source: "open-meteo" });
  assert.equal(weatherFromOpenMeteo({ error: true }, "Busan"), null);
  assert.equal(weatherFromOpenMeteo(null, "Busan"), null);
});

test("0003 ?weather= shows any sky; unknown values are ignored", () => {
  const sky = weatherFromQuery(new URLSearchParams("weather=snow&wind=45&city=Sapporo&night=1"));
  assert.equal(sky?.condition, "snow");
  assert.equal(sky?.windKmh, 45);
  assert.equal(sky?.city, "Sapporo");
  assert.equal(sky?.isDay, false);
  assert.equal(weatherFromQuery(new URLSearchParams("weather=lava")), null);
});
