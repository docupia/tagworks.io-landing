import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { easeInOutCubic, easeOutBack, progress, seeded } from "../components/webdesign/motion";
import { bigRect, gridFor, nextPlate, PLATE, VIDEOS } from "../components/webdesign/takoyaki/plate-plan";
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

// 0004 — Work alone (to-do mini-game)
import {
  addTask, advanceOfficeDemo, buildDemo, createOffice, loadOffice, neededRubs, onDesk, paperAt, pileLayout, PILE_MAX,
  saveOffice, selectTask, stepOffice, throwTask, wipeBoard, FLY_TIME, OFFICE_STEP,
} from "../components/webdesign/toon/office";

const OFFICE_WORDS = { done: "DONE!", dunk: "IN!" };
const runFor = (office: ReturnType<typeof createOffice>, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / OFFICE_STEP); i += 1) stepOffice(office);
};

test("0004 a task goes window → courier → desk → board → rubbed out → bin", () => {
  const office = createOffice(OFFICE_WORDS);
  const id = addTask(office, "  Write   the report ")!;
  assert.equal(office.tasks[0].text, "Write the report");
  assert.equal(office.tasks[0].status, "queued");
  runFor(office, 3);
  assert.equal(office.tasks[0].status, "desk", "the courier delivered it");
  assert.ok(selectTask(office, id));
  assert.equal(office.board.taskId, id);
  const needed = neededRubs("Write the report");
  for (let i = 0; i < needed - 1; i += 1) assert.equal(wipeBoard(office, 900, 250), false);
  assert.equal(wipeBoard(office, 900, 250), true, "the last rub finishes it");
  assert.equal(office.tasks[0].status, "done");
  assert.equal(office.board.taskId, null);
  assert.ok(throwTask(office, id));
  runFor(office, FLY_TIME + 0.1);
  assert.equal(office.tasks[0].status, "thrown");
  assert.equal(office.doneCount, 1);
});

test("0004 only done papers can be thrown, and empty tasks are refused", () => {
  const office = createOffice(OFFICE_WORDS);
  assert.equal(addTask(office, "   "), null);
  const id = addTask(office, "Call the bank")!;
  runFor(office, 3);
  assert.equal(throwTask(office, id), false);
  assert.ok(neededRubs("a") >= 4 && neededRubs("x".repeat(60)) <= 10);
});

test("0004 papers pile up in two stacks and can be clicked", () => {
  const office = createOffice(OFFICE_WORDS);
  for (let i = 0; i < PILE_MAX + 5; i += 1) addTask(office, `Task ${i}`);
  runFor(office, 12);
  assert.equal(onDesk(office).length, PILE_MAX + 5);
  const layout = pileLayout(office);
  assert.equal(new Set(layout.map((item) => item.x > 1000)).size, 2, "two piles");
  const top = layout[PILE_MAX - 1];
  assert.equal(paperAt(office, top.x + 50, top.y + 10)?.task.id, top.task.id);
});

test("0004 the visitor's desk is saved and loaded", () => {
  const office = createOffice(OFFICE_WORDS);
  const a = addTask(office, "Done one")!;
  addTask(office, "Still to do");
  runFor(office, 3);
  selectTask(office, a);
  for (let i = 0; i < neededRubs("Done one"); i += 1) wipeBoard(office, 900, 250);
  office.doneCount = 3;
  const saved = JSON.parse(JSON.stringify(saveOffice(office)));
  const loaded = loadOffice(OFFICE_WORDS, saved);
  assert.deepEqual(loaded.tasks.map((task) => [task.text, task.status]), [["Done one", "done"], ["Still to do", "desk"]]);
  assert.equal(loaded.doneCount, 3);
  assert.equal(loadOffice(OFFICE_WORDS, { nonsense: true }).tasks.length, 0);
});

test("0004 demo replays the same way and finishes two tasks", () => {
  const texts = ["Reply to emails", "Send the quote", "Prepare the meeting", "Fix the login bug", "Pay the bills"];
  const actions = buildDemo(texts);
  const a = createOffice(OFFICE_WORDS);
  advanceOfficeDemo(a, actions, 18);
  const b = createOffice(OFFICE_WORDS);
  advanceOfficeDemo(b, actions, 6);
  advanceOfficeDemo(b, actions, 18);
  assert.equal(a.doneCount, 2);
  assert.deepEqual(a.tasks.map((task) => task.status), b.tasks.map((task) => task.status));
  assert.deepEqual(a.log, b.log);
});

// 0005 — Work alone as a layer over the page
import { dockLayout, DOCK_H, DOCK_W } from "../components/webdesign/toon/dock";
import { setGeometry } from "../components/webdesign/toon/office";

test("0005 dock fits the window: bottom right, under the header, courier waiting on the left", () => {
  for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 640], [900, 700]]) {
    const dock = dockLayout(w, h, 70, 400);
    assert.ok(dock.x + dock.w <= w && dock.y + dock.h <= h, `${w}×${h} inside the window`);
    assert.ok(dock.y >= 70 - 1, `${w}×${h} below the header`);
    assert.ok(Math.abs(dock.w / dock.h - DOCK_W / DOCK_H) < 1e-9);
    // The courier's waiting spot is on screen, left of the dock.
    const waitScreen = dock.x + dock.geo.waitX * dock.scale;
    assert.ok(waitScreen > 0 && waitScreen < dock.x, `${w}×${h} courier waits left of the dock`);
  }
});

test("0005 the courier crosses the window to deliver, and survives a resize", () => {
  const dock = dockLayout(1440, 900, 70, 400);
  const office = createOffice(OFFICE_WORDS, dock.geo);
  const id = addTask(office, "Cross the page")!;
  runFor(office, 0.6);
  assert.equal(office.courier.job, "toDesk");
  setGeometry(office, dockLayout(1100, 800, 70, 400).geo);
  runFor(office, 8);
  assert.equal(office.tasks.find((task) => task.id === id)?.status, "desk");
  assert.equal(office.courier.job, "wait");
});

// 0006 — beach under your sky
import { beachMood, coverView, SCENE_H, SCENE_W } from "../components/webdesign/toon/beach";
import { FALLBACK_WEATHER } from "../lib/webdesign-weather";

test("0006 the couple's activity follows the weather", () => {
  const sky = (patch: Partial<typeof FALLBACK_WEATHER>) => ({ ...FALLBACK_WEATHER, ...patch });
  assert.equal(beachMood(sky({ condition: "clear" })), "sunscreen");
  assert.equal(beachMood(sky({ condition: "rain" })), "rain");
  assert.equal(beachMood(sky({ condition: "rain", windKmh: 50 })), "rain", "rain beats wind");
  assert.equal(beachMood(sky({ condition: "partly", windKmh: 25 })), "stroll");
  assert.equal(beachMood(sky({ condition: "snow" })), "snow");
  assert.equal(beachMood(sky({ condition: "storm" })), "storm");
  assert.equal(beachMood(sky({ condition: "fog" })), "fog");
  assert.equal(beachMood(sky({ condition: "clear", isDay: false })), "stars");
  assert.equal(beachMood(sky({ condition: "cloudy" })), "sandcastle");
});

test("0006 the beach fills any window and keeps the couple and the sand in view", () => {
  for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1080], [390, 844], [1024, 1366]]) {
    const view = coverView(w, h, 1430);
    assert.ok(view.vw <= SCENE_W + 1e-6 && view.vh <= SCENE_H + 1e-6, `${w}×${h} inside the scene`);
    assert.ok(Math.abs(view.vw * view.scale - w) < 1e-6 && Math.abs(view.vh * view.scale - h) < 1e-6, `${w}×${h} fills the window`);
    assert.ok(view.y0 + view.vh >= SCENE_H - 1e-6, "the sand at the bottom is always shown");
    assert.ok(view.x0 <= 1350 && view.x0 + view.vw >= 1510, `${w}×${h} both characters in view`);
  }
});

// 0007 — TagWorks OS (window manager and the shared to-do list)
import {
  activeWindow, addTodo, closeWindow, emptyDesk, fitDesk, loadDesk, moveWindow, openWindow, readTodo, resizeWindow,
  taskbarClick, throwTodo, toggleMaximize, toggleTodo, writeTodo, MIN_W, TASKBAR,
} from "../components/webdesign/os/os-state";

const AREA = { w: 1280, h: 760 };

test("0007 windows open, come to the front, minimise from the taskbar and close", () => {
  let desk = openWindow(emptyDesk(), "readme", AREA);
  desk = openWindow(desk, "todo", AREA);
  assert.equal(activeWindow(desk), "todo");
  desk = openWindow(desk, "readme", AREA); // already open: brought to the front, not duplicated
  assert.equal(desk.windows.length, 2);
  assert.equal(activeWindow(desk), "readme");
  desk = taskbarClick(desk, "readme"); // on top → minimised
  assert.ok(desk.windows.find((win) => win.id === "readme")?.minimized);
  assert.equal(activeWindow(desk), "todo");
  desk = taskbarClick(desk, "readme"); // minimised → back on top
  assert.equal(activeWindow(desk), "readme");
  desk = toggleMaximize(desk, "readme");
  assert.ok(desk.windows.find((win) => win.id === "readme")?.maximized);
  desk = closeWindow(desk, "readme");
  assert.deepEqual(desk.windows.map((win) => win.id), ["todo"]);
});

test("0007 windows can't be dragged off the desktop or shrunk too small", () => {
  let desk = openWindow(emptyDesk(), "weather", AREA);
  desk = moveWindow(desk, "weather", 5000, 5000, AREA);
  const win = desk.windows[0];
  assert.ok(win.x <= AREA.w - 80 && win.y <= AREA.h - TASKBAR - 34, "title bar stays reachable");
  desk = moveWindow(desk, "weather", -5000, -50, AREA);
  assert.ok(desk.windows[0].x + desk.windows[0].w >= 80 && desk.windows[0].y === 0);
  desk = resizeWindow(desk, "weather", 10, 10, AREA);
  assert.equal(desk.windows[0].w, MIN_W);
  desk = fitDesk(openWindow(desk, "lab", AREA), { w: 400, h: 500 });
  for (const item of desk.windows) assert.ok(item.w <= 400 && item.x <= 400 - 80);
});

test("0007 a saved desk comes back, and junk is ignored", () => {
  const desk = openWindow(openWindow(emptyDesk(), "readme", AREA), "work:notes", AREA);
  const loaded = loadDesk(JSON.parse(JSON.stringify({ windows: desk.windows })), AREA);
  assert.deepEqual(loaded?.windows.map((win) => win.id), ["readme", "work:notes"]);
  assert.equal(loadDesk({ windows: [{ id: "virus.exe", x: 0, y: 0, w: 1, h: 1, z: 1 }] }, AREA)?.windows.length, 0);
  assert.equal(loadDesk("nonsense", AREA), null);
});

test("0007 to-do window uses the 0004 list format: add, tick, throw away", () => {
  let todo = readTodo({ v: 1, tasks: [{ text: "From the office", done: false }], doneCount: 2 });
  todo = addTodo(todo, "  From   the desktop ");
  assert.deepEqual(todo.tasks.map((task) => task.text), ["From the office", "From the desktop"]);
  assert.deepEqual(throwTodo(todo, 0), todo, "only done tasks can be thrown away");
  todo = throwTodo(toggleTodo(todo, 0), 0);
  assert.deepEqual(todo, { tasks: [{ text: "From the desktop", done: false }], doneCount: 3 });
  // The office (0004) reads the same data back.
  const office = loadOffice(OFFICE_WORDS, writeTodo(todo));
  assert.deepEqual(office.tasks.map((task) => task.text), ["From the desktop"]);
  assert.equal(office.doneCount, 3);
  assert.deepEqual(readTodo(null), { tasks: [], doneCount: 0 });
});

// 0008 — walk around TagWorks (a scrolling world with signposts)
import { advanceTour, createTour, openStation, STATIONS, TOUR_DURATION, TOUR_WIDTH } from "../components/webdesign/toon/tour";

const tourAt = (seconds: number) => {
  const world = createTour(WORDS, []);
  advanceTour(world, seconds);
  return world;
};

test("0008 demo replays the same walk and visits every signpost within the loop", () => {
  const a = tourAt(12.4);
  const b = tourAt(12.4);
  assert.equal(a.hero.x, b.hero.x);
  assert.equal(a.view, b.view);
  assert.deepEqual(a.visited, b.visited);
  const end = tourAt(TOUR_DURATION);
  assert.deepEqual([...end.visited].sort(), STATIONS.map((station) => station.id).sort());
  assert.equal(getWebdesign("0008")?.duration, TOUR_DURATION);
});

test("0008 the poster shows a section card", () => {
  const world = tourAt(getWebdesign("0008")!.poster);
  assert.ok(openStation(world), "a card is open on the poster frame");
});

test("0008 the camera stays inside the world; letter blocks bounce but open nothing", () => {
  for (let s = 1; s <= TOUR_DURATION; s += 1) {
    const world = tourAt(s);
    assert.ok(world.view >= 0 && world.view <= TOUR_WIDTH - 1920, `view at ${s}s`);
  }
  const world = tourAt(3.6);
  assert.equal(world.log.filter((item) => item.kind === "tok").length, 3, "the demo bounces three letters first");
  assert.equal(world.opened, null);
  assert.equal(world.chips.length, 0);
  assert.equal(world.solids.filter((box) => box.label).map((box) => box.label).join(""), "TAGWORKS");
});

test("0008 walking away closes the card; 0002 keeps its single room", () => {
  const world = tourAt(getWebdesign("0008")!.poster);
  const station = openStation(world)!;
  world.hero.x = station.x + 2000;
  assert.equal(openStation(world), null);
  const room = createWorld(WORDS, CHIPS);
  assert.equal(room.width, 1920);
  for (let i = 0; i < 120; i += 1) step(room, { ...IDLE_INPUT, targetX: 1900 });
  assert.equal(room.view, 0);
});

// 0009 — the page that falls down
import { hasSpaces, splitWords } from "../components/webdesign/fall/split-words";

test("0009 headings fall word by word, or two characters at a time without spaces", () => {
  assert.deepEqual(splitWords("This page is held up"), ["This", "page", "is", "held", "up"]);
  assert.deepEqual(splitWords("  이 페이지는  무너져요 "), ["이", "페이지는", "무너져요"]);
  assert.deepEqual(splitWords("这个页面倒塌了"), ["这个", "页面", "倒塌", "了"]);
  assert.equal(hasSpaces("이 페이지는"), true);
  assert.equal(hasSpaces("このページ"), false);
  const item = getWebdesign("0009");
  assert.equal(item?.layout, "desktop");
  assert.ok(item?.article?.length && item.controls?.length);
});

// 0010 — the billboard tower
import { ADS, facing, flightAt, LOOP, PANEL_W, RADIUS, SIDES, VISIT_ORDER, yawToFace } from "../components/webdesign/tower/tower-plan";

test("0010 the faces close into a ring and every board has its own spot and page", () => {
  // Neighbouring panel edges meet: chord between corners = panel width.
  assert.ok(Math.abs(2 * RADIUS * Math.tan(Math.PI / SIDES) - PANEL_W) < 1e-9);
  assert.equal(new Set(ADS.map((ad) => `${ad.ring}:${ad.side}`)).size, ADS.length);
  assert.equal(new Set(ADS.map((ad) => ad.href)).size, ADS.length);
  assert.deepEqual([...VISIT_ORDER].sort(), ADS.map((ad) => ad.id).sort());
  assert.equal(getWebdesign("0010")?.layout, "desktop");
});

test("0010 turning to a board takes the short way and leaves it facing front", () => {
  for (const ad of ADS) {
    for (const from of [-700, -12, 0, 170, 999]) {
      const yaw = yawToFace(ad.side, from);
      assert.ok(Math.abs(yaw - from) <= 180, `${ad.id} from ${from}`);
      assert.ok(facing(ad.side * 36, yaw) > 0.999);
    }
  }
});

test("0010 Taggy's flight is smooth and taps every board once a loop", () => {
  const touched = new Set<string>();
  let last = flightAt(0);
  for (let s = 0.02; s < LOOP; s += 0.02) {
    const now = flightAt(s);
    if (now.touching) touched.add(now.touching);
    const turn = Math.abs((((now.angle - last.angle) % 360) + 540) % 360 - 180);
    assert.ok(turn < 12 && Math.abs(now.y - last.y) < 20 && Math.abs(now.r - last.r) < 20, `jump at ${s.toFixed(2)}s`);
    last = now;
  }
  assert.equal(touched.size, ADS.length);
});

// 0011 — the TagWorks gallery
import { angleDiff, architecture, EXHIBITS, exhibitPlane, nextStop, planeVisible, sideAt, STOPS, viewOf } from "../components/webdesign/gallery3d/gallery-plan";

test("0011 the stops make one loop: the exit leads back to the entrance", () => {
  assert.equal(STOPS.length, 16);
  let index = 0;
  const seen = new Set<number>();
  for (let i = 0; i < STOPS.length; i += 1) {
    seen.add(index);
    const here = STOPS[index];
    const next = STOPS[nextStop(index)];
    assert.ok(Math.hypot(next.x - here.x, next.z - here.z) <= 760, `stop ${index} → ${next.index} is one step`);
    index = nextStop(index);
  }
  assert.equal(index, 0);
  assert.equal(seen.size, 16);
  for (const stop of STOPS) assert.equal(sideAt(stop), stop.side);
});

test("0011 every picture has a stop in front of it, facing it, and hangs on a wall", () => {
  for (const exhibit of EXHIBITS) {
    const view = viewOf(exhibit);
    const stop = STOPS[view.stop];
    const plane = exhibitPlane(exhibit);
    const toPicture = (Math.atan2(plane.x - stop.x, -(plane.z - stop.z)) * 180) / Math.PI;
    assert.ok(Math.abs(angleDiff(view.yaw, toPicture)) < 1, `${exhibit.id} faces its stop`);
    assert.ok(Math.abs(Math.hypot(plane.x - stop.x, plane.z - stop.z) - 397) < 1, `${exhibit.id} is on the wall`);
  }
  assert.equal(new Set(EXHIBITS.map((exhibit) => exhibit.id)).size, EXHIBITS.length);
});

test("0011 the far side of the core and what's behind you are hidden", () => {
  const planes = architecture();
  const start = STOPS[0];
  const shown = planes.filter((plane) => planeVisible(plane, start, start.heading, 0));
  assert.ok(shown.length > 20);
  assert.ok(shown.every((plane) => plane.side !== 2));
  // Halfway down the first hall, looking on, the hall behind the entrance corner is out of sight.
  const middle = STOPS[2];
  const behind = planes.filter((plane) => plane.side === 3 && planeVisible(plane, middle, middle.heading, 0));
  assert.equal(behind.length, 0);
  assert.equal(getWebdesign("0011")?.layout, "desktop");
});

// 0012 — moving type
import { hashText, splitTitle } from "../components/webdesign/kinetic/kinetic-plan";

test("0012 a title splits into the same words and letters every time", () => {
  const title = "TagWorks Notes 사용법: 태그만 붙이면";
  const a = splitTitle(title, "hand");
  assert.deepEqual(a, splitTitle(title, "hand"));
  assert.deepEqual(a.map((word) => word.map((letter) => letter.char).join("")), title.split(" "));
  assert.deepEqual(a.flat().map((letter) => letter.i), [...Array(title.replace(/ /g, "").length).keys()]);
  assert.notDeepEqual(splitTitle(title, "bubble").flat().map((letter) => letter.dx), a.flat().map((letter) => letter.dx));
  for (const letter of a.flat()) {
    assert.ok(Math.abs(letter.dx) >= 18 && Math.abs(letter.dx) <= 70);
    assert.ok(Math.abs(letter.tilt) <= 6);
  }
  assert.equal(hashText("abc"), hashText("abc"));
  assert.equal(getWebdesign("0012")?.layout, "desktop");
});

// 0013 — the billboard tower menu, and the bare samples it frames
import { NAV_BOARDS, NAV_RINGS, NAV_SIDES, navFlightAt } from "../components/webdesign/tower/nav-plan";

test("0013 the tower keeps seven floors and hand-picked boards, each in its own window", () => {
  // The height is fixed (2026-12-23): new experiments go into free windows, only when asked.
  assert.equal(NAV_RINGS, 7);
  const spots = new Set<string>();
  const ids = new Set<string>();
  for (const board of NAV_BOARDS) {
    assert.ok(getWebdesign(board.id), `${board.id} is an experiment`);
    assert.notEqual(board.id, "0013");
    assert.ok(Number.isInteger(board.ring) && board.ring >= 0 && board.ring < NAV_RINGS);
    assert.ok(Number.isInteger(board.side) && board.side >= 0 && board.side < NAV_SIDES);
    spots.add(`${board.ring}:${board.side}`);
    ids.add(board.id);
  }
  assert.equal(spots.size, NAV_BOARDS.length, "one board per window");
  assert.equal(ids.size, NAV_BOARDS.length, "one board per experiment");
  const touched = new Set<number>();
  for (let s = 0; s < 80; s += 0.05) {
    const flight = navFlightAt(s, NAV_BOARDS);
    if (flight.touching !== null) touched.add(flight.touching);
  }
  assert.equal(touched.size, NAV_BOARDS.length);
});

test("0013 samples can be framed by this site only, and aren't counted as visits", () => {
  const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
  const global = config.indexOf('source: "/:path*"');
  const embed = config.indexOf('source: "/webdesign/:id/embed"');
  assert.ok(global >= 0 && embed > global, "the embed rule comes after (and so overrides) the site-wide one");
  const rule = config.slice(embed, config.indexOf("]", embed));
  assert.match(rule, /X-Frame-Options", value: "SAMEORIGIN"/);
  assert.match(rule, /frame-ancestors 'self'/);
  assert.equal(getWebdesign("0013")?.layout, "desktop");
});

// 0014 — a webtoon that piles up
import { cutState, fadeFor } from "../components/webdesign/toon-scroll/stack-plan";

test("0014: the newest cut is sharp, older ones fade, the fourth back is gone", () => {
  assert.equal(fadeFor(0), 1);
  assert.equal(fadeFor(1), 1);
  assert.ok(fadeFor(2) < 1 && fadeFor(2) > fadeFor(3));
  assert.equal(fadeFor(4), 0);
  const top = cutState(5, 6, 560, 600);
  assert.ok(top.visible && top.opacity === 1 && top.dim === 0);
  assert.equal(cutState(1, 6, 560, 600).visible, false);
  assert.equal(cutState(9, 6, 560, 600).visible, false);
  assert.deepEqual(cutState(3, 4.5, 560, 600), cutState(3, 4.5, 560, 600));
});

test("0014: 10 to 20 cuts, each with years in order", () => {
  // The cuts hold JSX, so read their years from the source instead of importing them.
  const src = readFileSync(join(process.cwd(), "components/webdesign/toon-scroll/scenes.tsx"), "utf8");
  const years = [...src.matchAll(/^\s+year: (\d{4}),/gm)].map((m) => Number(m[1]));
  assert.ok(years.length >= 10 && years.length <= 20, `${years.length} cuts`);
  for (let i = 1; i < years.length; i++) assert.ok(years[i] >= years[i - 1]);
});

// TagWorks Matcha (/matcha): the bowl's fluid and the whisk score
import { createFluid, foamLevel, stepFluid, stir } from "../components/matcha/fluid";
import { grade, newWhisk, whiskMove } from "../components/matcha/whisk";

test("matcha: the fluid stays finite and whisking raises foam", () => {
  const fluid = createFluid(48);
  assert.equal(foamLevel(fluid), 0);
  for (let k = 0; k < 90; k++) {
    stir(fluid, 24 + Math.sin(k) * 10, 24, (k % 10 < 5 ? 1 : -1) * 0.6, 0, 5, 0.08);
    stepFluid(fluid, 1 / 60);
  }
  assert.ok(foamLevel(fluid) > 0);
  assert.ok([...fluid.u, ...fluid.v, ...fluid.tea, ...fluid.foam].every(Number.isFinite));
});

test("matcha: quick W strokes finish sooner, and grade finer, than circles", () => {
  const seconds = (move: (i: number) => [number, number]) => {
    const state = newWhisk();
    for (let i = 1; i < 6000; i++) {
      const [dx, dy] = move(i);
      whiskMove(state, dx, dy, 1 / 60);
      if (state.progress >= 1) return { time: i / 60, grade: grade(state) };
    }
    return { time: Infinity, grade: grade(state) };
  };
  const w = seconds((i) => [(Math.floor(i / 6) % 2 ? 1 : -1) * 0.05, 0.01]);
  const circle = seconds((i) => [Math.cos(i * 0.15) * 0.05, Math.sin(i * 0.15) * 0.05]);
  assert.ok(w.time < 10, `W took ${w.time}s`);
  assert.ok(circle.time > w.time * 2);
  assert.equal(w.grade, "fine");
  assert.equal(circle.grade, "rough");
});

// 0016 — TagWorks AI Survival Kit: the calculator
import { household } from "../components/survival-kit/kit-plan";

test("0016: three people live from one kit, a fourth needs the reserve, a linked kit fixes it", () => {
  assert.equal(household(3, "mild", 1).days, Infinity);
  const four = household(4, "mild", 1);
  assert.ok(Number.isFinite(four.days) && four.food.days < four.water.days, "food runs out first");
  assert.equal(household(4, "mild", 2).days, Infinity);
  const dry = household(3, "dry", 1);
  assert.ok(Number.isFinite(dry.days) && dry.water.days < dry.food.days, "water runs out first inland");
});

test("0016: more people never last longer", () => {
  for (const climate of ["humid", "mild", "dry"] as const) {
    for (let people = 1; people < 12; people++) assert.ok(household(people + 1, climate, 1).days <= household(people, climate, 1).days);
  }
});

// 0017 — flip the algorithm: dealing the plates and sizing the windows
test("0017: thirty videos come up once each before any repeats, and a new round starts with others", () => {
  assert.equal(VIDEOS.length, 30);
  assert.equal(new Set(VIDEOS.map((video) => video.id)).size, 30);
  assert.ok(VIDEOS.every((video) => /^[\w-]{11}$/.test(video.id)));
  const random = seeded(17);
  let deal = nextPlate([], [], random);
  const round = [deal.plate];
  for (let i = 0; i < 2; i += 1) { deal = nextPlate(deal.rest, deal.plate, random); round.push(deal.plate); }
  assert.equal(new Set(round.flat().map((video) => video.id)).size, 30);
  const next = nextPlate(deal.rest, deal.plate, random);
  assert.equal(next.plate.length, PLATE);
  assert.ok(next.plate.every((video) => !deal.plate.includes(video)));
  assert.equal(new Set([...next.plate, ...next.rest].map((video) => video.id)).size, 30);
});

test("0017: a player never goes into a window under 200×200, and the big window fits the screen", () => {
  assert.equal(gridFor(1400, 650, 14).plays, true);
  assert.equal(gridFor(1400, 650, 14).cols, 5);
  const phone = gridFor(366, 620, 14);
  assert.deepEqual([phone.cols, phone.rows, phone.plays], [2, 5, false]);
  for (const [w, h] of [[1440, 740], [390, 700], [820, 1100]]) {
    const big = bigRect(w, h, 12);
    assert.ok(big.x >= 11.9 && big.y >= 11.9 && big.w > 200 && big.h > 200, `${w}×${h}`);
  }
});
