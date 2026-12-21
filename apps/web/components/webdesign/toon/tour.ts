import { createWorld, FLOOR_Y, IDLE_INPUT, STEP, step, type ChipLabel, type Input, type Solid, type SolidKind, type Words, type World } from "./physics";

/**
 * 0008 — walk around TagWorks. The 0002 character and physics in a world as long as the
 * site: TAGWORKS letter blocks at the start, then one signpost per section. Head-butt the
 * # block under a signpost and that section's card opens.
 */
export const TOUR_WIDTH = 9200;
export const TOUR_DURATION = 21;

export type StationId = "hosting" | "apps" | "labs" | "webdesign" | "blog" | "request";
export type Station = { id: StationId; x: number; href: string; color: string; mark: string };

/** Signposts, left to right. `x` is the post (and the block above it). */
export const STATIONS: Station[] = [
  { id: "hosting", x: 2350, href: "/hosting", color: "#2563eb", mark: "</>" },
  { id: "apps", x: 3500, href: "/everyday-apps", color: "#16a34a", mark: "✓" },
  { id: "labs", x: 4650, href: "/labs", color: "#7c3aed", mark: "⚗" },
  { id: "webdesign", x: 5800, href: "/webdesign", color: "#ea580c", mark: "✎" },
  { id: "blog", x: 6950, href: "/blog", color: "#db2777", mark: "¶" },
  { id: "request", x: 8100, href: "/consulting", color: "#0f766e", mark: "✉" },
];

/** TAGWORKS in letter blocks over the start: jump into them, they bounce. */
export const LETTERS = { text: "TAGWORKS", x: 560, gap: 96 };
export const BLOCK_Y = 640;
export const BLOCK_SIZE = 80;
/** A card stays open while the hero is this close to its signpost. */
export const CARD_RANGE = 760;

const solid = (kind: SolidKind, x: number, y: number, w: number, h: number, extra: Partial<Solid> = {}): Solid =>
  ({ kind, x, y, w, h, bump: 0, cooldown: 0, ...extra });

/** Demo autopilot: walk to each goal, hop what blocks the way, jump where asked. */
type Goal = { x: number; jump?: number; wait?: number; timeout?: number };
const GOALS: Goal[] = [
  ...[0, 3, 6].map((i) => ({ x: LETTERS.x + i * LETTERS.gap + BLOCK_SIZE / 2, jump: 0.3, wait: 0.42 })),
  ...STATIONS.map((station) => ({ x: station.x, jump: 0.4, wait: 0.75 })),
  { x: TOUR_WIDTH - 300, wait: 1 },
];
type Pilot = { goal: number; since: number; wait: number; jumpUntil: number; stuck: number; lastX: number };
export type TourWorld = World & { pilot: Pilot };

export function createTour(words: Words, chipLabels: ChipLabel[]): TourWorld {
  const world = createWorld(words, chipLabels);
  world.width = TOUR_WIDTH;
  world.hero.x = 160;
  world.crates = [];
  const solids: Solid[] = [
    solid("floor", -200, FLOOR_Y, TOUR_WIDTH + 400, 300),
    solid("wall", -300, -600, 320, 1900),
    solid("wall", TOUR_WIDTH - 20, -600, 320, 1900),
    solid("ceiling", -200, -400, TOUR_WIDTH + 400, 400),
  ];
  STATIONS.forEach((station, i) => {
    solids.push(solid("block", station.x - BLOCK_SIZE / 2, BLOCK_Y, BLOCK_SIZE, BLOCK_SIZE, { tag: station.id }));
    // Between signposts: something to climb or bounce on.
    const mid = station.x + 575;
    if (i === STATIONS.length - 1) return;
    if (i % 3 === 1) solids.push(solid("spring", mid - 70, FLOOR_Y - 30, 140, 30), solid("platform", mid + 40, 520, 300, 44));
    else solids.push(solid("platform", mid - 180, 740, 300, 44), solid("platform", mid + 60, 560, 260, 44));
  });
  [...LETTERS.text].forEach((label, i) => solids.push(solid("block", LETTERS.x + i * LETTERS.gap, BLOCK_Y, BLOCK_SIZE, BLOCK_SIZE, { label })));
  solids.push(solid("platform", 1500, 760, 300, 44));
  world.solids = solids;
  return Object.assign(world, { pilot: { goal: 0, since: 0, wait: 0, jumpUntil: -1, stuck: 0, lastX: 0 } });
}

/** Demo input for the step about to run. Reads and moves the pilot, so call it once per step. */
export function tourDemoInput(world: TourWorld): Input {
  const pilot = world.pilot;
  const hero = world.hero;
  const now = world.frame * STEP;
  const goal = GOALS[pilot.goal];
  const pressed = { value: false };
  const held = now < pilot.jumpUntil;
  if (!goal) return { ...IDLE_INPUT, cursorY: 820 };
  const center = hero.x + hero.w / 2;
  const toward = (x: number): Input => ({
    targetX: Math.min(1920 - 140, Math.max(140, x - world.view)),
    cursorY: 820, jumpPressed: pressed.value, jumpHeld: held || pressed.value, keyDir: 0, keyRun: false, worldX: x,
  });

  if (pilot.wait > 0) {
    // At the goal: press the jump once, then wait for it to play out.
    if (goal.jump && pilot.jumpUntil < 0 && hero.onGround) {
      pilot.jumpUntil = now + goal.jump;
      pressed.value = true;
    }
    pilot.wait -= STEP;
    if (pilot.wait <= 0) next(pilot, now);
    return toward(goal.x);
  }
  const arrived = Math.abs(center - goal.x) < 24 && hero.onGround && Math.abs(hero.vx) < 60;
  const timedOut = goal.timeout !== undefined && now - pilot.since > goal.timeout;
  if (arrived || timedOut) {
    if (timedOut && !goal.wait && !goal.jump) next(pilot, now);
    else {
      pilot.wait = Math.max(STEP, goal.wait ?? 0);
      pilot.jumpUntil = -1;
    }
    return toward(goal.x);
  }
  // Walking but not getting anywhere (a ledge in the way): hop.
  const moved = Math.abs(hero.x - pilot.lastX);
  pilot.lastX = hero.x;
  pilot.stuck = hero.onGround && moved < 1.5 && Math.abs(center - goal.x) > 80 ? pilot.stuck + STEP : 0;
  if (pilot.stuck > 0.25 && goal.timeout === undefined) {
    pilot.stuck = 0;
    pilot.jumpUntil = now + 0.4;
    pressed.value = true;
  }
  return toward(goal.x);
}

function next(pilot: Pilot, now: number) {
  pilot.goal += 1;
  pilot.since = now;
  pilot.wait = 0;
  pilot.jumpUntil = -1;
  pilot.stuck = 0;
}

export function advanceTour(world: TourWorld, seconds: number) {
  const target = Math.round(seconds / STEP);
  while (world.frame < target) step(world, tourDemoInput(world));
}

/** The station whose card should show: the last block bumped, while the hero is still near it. */
export function openStation(world: World): Station | null {
  if (!world.opened) return null;
  const station = STATIONS.find((item) => item.id === world.opened?.tag);
  if (!station) return null;
  return Math.abs(world.hero.x + world.hero.w / 2 - station.x) < CARD_RANGE ? station : null;
}
