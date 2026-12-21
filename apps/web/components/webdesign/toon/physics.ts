import { seeded } from "../motion";

/**
 * 0002 — a small platformer world on the 1920×1080 stage.
 *
 * Fixed 60 Hz steps and a seeded random source: the same inputs always give the same
 * frames, so the demo can be replayed to any moment (`?t=`, timeline, recorders),
 * and a visitor can take over from the demo at any point.
 */
export const STEP = 1 / 60;
export const FLOOR_Y = 960;
export const WALK_SPEED = 380;
export const RUN_SPEED = 860;
/** Farther than this from the pointer, the character runs. */
export const RUN_DISTANCE = 340;
export const GRAVITY = 3400;
/** Pointer this close to the left or right edge: run into the wall. */
export const EDGE = 110;
const ROOM_LEFT = 20;
/** The screen is always 1920 wide; a wider world (0008) scrolls under a camera. */
const SCREEN_WIDTH = 1920;
const MAX_FALL = 2300;
const JUMP_SPEED = 1250;
const AIR_JUMP_SPEED = 1150;
const SPRING_SPEED = 1950;
const BAM_SPEED = 650;
const THUD_SPEED = 1650;

export type Rect = { x: number; y: number; w: number; h: number };
export type SolidKind = "floor" | "wall" | "ceiling" | "platform" | "block" | "spring";
/**
 * 0008 blocks: `tag` opens something instead of popping a chip; `label` is a letter
 * block that only bounces.
 */
export type Solid = Rect & { kind: SolidKind; bump: number; cooldown: number; tag?: string; label?: string };
export type Body = Rect & { vx: number; vy: number; onGround: boolean };
export type Hero = Body & {
  facing: 1 | -1;
  coyote: number;
  jumpBuffer: number;
  jumpCut: boolean;
  airJumps: number;
  stun: number;
  dizzy: number;
  squash: number;
  squashV: number;
  phase: number;
  spin: number;
  lookX: number;
  mode: "idle" | "walk" | "run" | "air";
};
export type Chip = Body & { label: string; color: string; age: number };
export type Burst = { x: number; y: number; text: string; age: number; life: number; size: number; rot: number; color: string };
export type Dust = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number };
export type Ring = { x: number; y: number; age: number; life: number; r: number };
export type Floater = { x: number; y: number; text: string; age: number; life: number };
export type EventKind = "jump" | "airJump" | "land" | "thud" | "bam" | "tok" | "boing" | "bonk" | "collect";

export type Input = {
  /** Pointer x on the stage, or null when the pointer is away. */
  targetX: number | null;
  cursorY: number;
  /** True on the one step where a jump was pressed. */
  jumpPressed: boolean;
  jumpHeld: boolean;
  keyDir: -1 | 0 | 1;
  keyRun: boolean;
  /** A target already in world coordinates (the 0008 demo), used instead of targetX. */
  worldX?: number;
};

export type Words = { thud: string; bam: string; tok: string; boing: string; bonk: string };
export type ChipLabel = { label: string; color: string };

export type World = {
  frame: number;
  /** World width: 1920 for one room (0002), wider for a scrolling world (0008). */
  width: number;
  /** Camera: world x at the left edge of the screen. Pointer targets are screen x + view. */
  view: number;
  /** Last tagged block bumped (0008). */
  opened: { tag: string; frame: number } | null;
  visited: string[];
  hero: Hero;
  crates: Body[];
  solids: Solid[];
  chips: Chip[];
  bursts: Burst[];
  dust: Dust[];
  rings: Ring[];
  floaters: Floater[];
  shake: number;
  score: number;
  lastBonk: number;
  cursor: { x: number | null; y: number; press: number };
  words: Words;
  chipLabels: ChipLabel[];
  random: () => number;
  log: { frame: number; kind: EventKind }[];
};

export const IDLE_INPUT: Input = { targetX: null, cursorY: 540, jumpPressed: false, jumpHeld: false, keyDir: 0, keyRun: false };

const solid = (kind: SolidKind, x: number, y: number, w: number, h: number): Solid => ({ kind, x, y, w, h, bump: 0, cooldown: 0 });

export function createWorld(words: Words, chipLabels: ChipLabel[]): World {
  return {
    frame: 0,
    width: SCREEN_WIDTH,
    view: 0,
    opened: null,
    visited: [],
    hero: {
      x: 90, y: FLOOR_Y - 112, w: 84, h: 112, vx: 0, vy: 0, onGround: true,
      facing: 1, coyote: 0, jumpBuffer: 0, jumpCut: true, airJumps: 1, stun: 0, dizzy: 0,
      squash: 0, squashV: 0, phase: 0, spin: 0, lookX: 600, mode: "idle",
    },
    crates: [
      { x: 560, y: FLOOR_Y - 90, w: 90, h: 90, vx: 0, vy: 0, onGround: true },
      { x: 1190, y: FLOOR_Y - 90, w: 90, h: 90, vx: 0, vy: 0, onGround: true },
    ],
    solids: [
      solid("floor", -200, FLOOR_Y, 2320, 300),
      solid("wall", -300, -600, 320, 1900),
      solid("wall", 1900, -600, 320, 1900),
      solid("ceiling", -200, -400, 2320, 400),
      solid("platform", 300, 720, 320, 44),
      solid("platform", 660, 470, 300, 44),
      solid("platform", 1280, 640, 360, 44),
      solid("block", 140, 680, 80, 80),
      solid("block", 1400, 380, 80, 80),
      solid("spring", 1720, FLOOR_Y - 30, 140, 30),
    ],
    chips: [], bursts: [], dust: [], rings: [], floaters: [],
    shake: 0, score: 0, lastBonk: -100,
    cursor: { x: null, y: 540, press: 0 },
    words, chipLabels,
    random: seeded(2002),
    log: [],
  };
}

/** Platforms are one-way (jump up through them, land on top). Springs sit on the floor: stepping on one bounces. */
const oneWay = (box: { kind?: SolidKind }) => box.kind === "platform" || box.kind === "spring";
const blocksSides = (box: { kind?: SolidKind }) => !oneWay(box);
const landsOnly = (box: Rect & { kind?: SolidKind }, vy: number, previousBottom: number) =>
  !oneWay(box) || (vy > 0 && previousBottom <= (box.kind === "spring" ? box.y + box.h : box.y + 1));

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function burst(world: World, x: number, y: number, text: string, size: number, color = "#ff3b3b") {
  // Keep the whole burst inside the panel.
  world.bursts.push({ x: clamp(x, world.view + 190, world.view + 1730), y: clamp(y, 150, 900), text, age: 0, life: 0.75, size, rot: (world.random() - 0.5) * 0.4, color });
  if (world.bursts.length > 12) world.bursts.shift();
}

function puff(world: World, x: number, y: number, count: number, spread: number) {
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 ? 1 : -1;
    world.dust.push({
      x: x + side * world.random() * 20, y: y - 6,
      vx: side * (80 + world.random() * spread), vy: -40 - world.random() * 140,
      r: 10 + world.random() * 12, age: 0, life: 0.45 + world.random() * 0.3,
    });
  }
  if (world.dust.length > 80) world.dust.splice(0, world.dust.length - 80);
}

function event(world: World, kind: EventKind) {
  world.log.push({ frame: world.frame, kind });
  if (world.log.length > 200) world.log.shift();
}

function startJump(world: World, air: boolean) {
  const hero = world.hero;
  hero.onGround = false;
  hero.coyote = 0;
  hero.jumpBuffer = 0;
  hero.jumpCut = false;
  hero.squashV -= 7;
  if (air) {
    hero.spin = 0.45;
    world.rings.push({ x: hero.x + hero.w / 2, y: hero.y + hero.h, age: 0, life: 0.4, r: 70 });
    event(world, "airJump");
  } else {
    puff(world, hero.x + hero.w / 2, hero.y + hero.h, 4, 120);
    event(world, "jump");
  }
}

function popChip(world: World, block: Solid) {
  const pick = world.chipLabels[Math.floor(world.random() * world.chipLabels.length)];
  const w = 40 + pick.label.length * 22;
  world.chips.push({
    x: block.x + block.w / 2 - w / 2, y: block.y - 56, w, h: 50,
    vx: (world.random() - 0.5) * 520, vy: -1150, onGround: false,
    label: pick.label, color: pick.color, age: 0,
  });
  if (world.chips.length > 14) world.chips.shift();
}

function landHero(world: World, under: Rect & { kind?: SolidKind }, impact: number) {
  const hero = world.hero;
  const footX = hero.x + hero.w / 2;
  if (under.kind === "spring") {
    hero.vy = -SPRING_SPEED;
    hero.airJumps = 1;
    hero.jumpCut = true;
    hero.squashV -= 10;
    (under as Solid).bump = 1;
    burst(world, footX + 70, hero.y + 10, world.words.boing, 0.9, "#2563eb");
    world.shake = Math.max(world.shake, 6);
    event(world, "boing");
    return;
  }
  hero.vy = 0;
  hero.onGround = true;
  hero.airJumps = 1;
  if (impact > THUD_SPEED) {
    hero.squashV += 10;
    burst(world, footX, hero.y - 60, world.words.thud, 1.15);
    puff(world, footX, hero.y + hero.h, 12, 320);
    world.shake = Math.max(world.shake, 20);
    event(world, "thud");
  } else if (impact > 900) {
    hero.squashV += 6;
    puff(world, footX, hero.y + hero.h, 6, 200);
    world.shake = Math.max(world.shake, 5);
    event(world, "land");
  } else if (impact > 300) {
    hero.squashV += 3;
    puff(world, footX, hero.y + hero.h, 2, 100);
  }
}

function heroHitsSide(world: World, impact: number, contactX: number) {
  const hero = world.hero;
  if (Math.abs(impact) > BAM_SPEED && hero.stun <= 0) {
    const direction = Math.sign(impact);
    hero.vx = -direction * 330;
    hero.vy = Math.min(hero.vy, -420);
    hero.onGround = false;
    hero.stun = 0.5;
    hero.dizzy = 1.7;
    hero.squashV -= 4;
    burst(world, contactX, hero.y + hero.h * 0.3, world.words.bam, 1.1);
    world.shake = Math.max(world.shake, 16);
    event(world, "bam");
  } else {
    hero.vx = 0;
  }
}

/** The room is 20…width−20 wide; nothing may be pushed into a wall. */
const keepInside = (world: World, body: Body) => {
  body.x = clamp(body.x, ROOM_LEFT, world.width - ROOM_LEFT - body.w);
};

function moveHero(world: World) {
  const hero = world.hero;
  // Horizontal: solids stop the hero, crates get pushed.
  hero.x += hero.vx * STEP;
  for (const box of world.solids) {
    if (!overlaps(hero, box) || !blocksSides(box)) continue;
    const impact = hero.vx;
    const fromLeft = hero.x + hero.w / 2 < box.x + box.w / 2;
    hero.x = fromLeft ? box.x - hero.w : box.x + box.w;
    heroHitsSide(world, impact, fromLeft ? box.x : box.x + box.w);
  }
  for (const crate of world.crates) {
    if (!overlaps(hero, crate) || hero.y + hero.h <= crate.y + 6) continue;
    const fromLeft = hero.x + hero.w / 2 < crate.x + crate.w / 2;
    hero.x = fromLeft ? crate.x - hero.w : crate.x + crate.w;
    const push = hero.vx * 0.92;
    if ((fromLeft && push > crate.vx) || (!fromLeft && push < crate.vx)) crate.vx = push;
    hero.vx *= 0.9;
  }
  keepInside(world, hero);
  // Vertical: land on tops, bump heads on bottoms.
  hero.onGround = false;
  const previousBottom = hero.y + hero.h;
  hero.y += hero.vy * STEP;
  const below = [...world.solids, ...world.crates.map((crate) => ({ ...crate, kind: undefined }))];
  for (const box of below) {
    if (!overlaps(hero, box)) continue;
    if (!landsOnly(box, hero.vy, previousBottom)) continue;
    if (hero.vy > 0) {
      hero.y = box.y - hero.h;
      landHero(world, box as Solid, hero.vy);
    } else if (hero.vy < 0) {
      hero.y = box.y + box.h;
      hero.vy = 80;
      if ("kind" in box && box.kind === "block") {
        const block = box as Solid;
        if (block.cooldown <= 0) {
          block.bump = 1;
          block.cooldown = 0.3;
          burst(world, block.x + block.w / 2 + 60, block.y + block.h + 20, world.words.tok, 0.75, "#ff7b00");
          if (block.tag) {
            world.opened = { tag: block.tag, frame: world.frame };
            if (!world.visited.includes(block.tag)) world.visited.push(block.tag);
          } else if (!block.label) popChip(world, block);
          world.shake = Math.max(world.shake, 5);
          event(world, "tok");
        }
      }
    }
  }
}

function moveCrates(world: World) {
  for (const crate of world.crates) {
    crate.vy = Math.min(MAX_FALL, crate.vy + GRAVITY * STEP);
    if (crate.onGround) crate.vx -= crate.vx * Math.min(1, 7 * STEP);
    if (Math.abs(crate.vx) < 4) crate.vx = 0;
    crate.x += crate.vx * STEP;
    for (const box of [...world.solids, ...world.crates.filter((other) => other !== crate)]) {
      if (!overlaps(crate, box) || ("kind" in box && !blocksSides(box))) continue;
      const fromLeft = crate.x + crate.w / 2 < box.x + box.w / 2;
      crate.x = fromLeft ? box.x - crate.w : box.x + box.w;
      if ("kind" in box) {
        if (Math.abs(crate.vx) > 420 && world.frame - world.lastBonk > 20) {
          world.lastBonk = world.frame;
          burst(world, fromLeft ? box.x : box.x + box.w, crate.y + crate.h / 2, world.words.bonk, 0.8, "#7c3aed");
          world.shake = Math.max(world.shake, 8);
          event(world, "bonk");
        }
        crate.vx *= -0.25;
      } else {
        (box as Body).vx = crate.vx * 0.8;
        crate.vx *= 0.3;
      }
    }
    // Keep the hero out of a crate that slides into him.
    const hero = world.hero;
    if (overlaps(crate, hero) && hero.y + hero.h > crate.y + 6) {
      hero.x = crate.x + crate.w / 2 < hero.x + hero.w / 2 ? crate.x + crate.w : crate.x - hero.w;
      keepInside(world, hero);
      if (overlaps(crate, hero)) crate.x = crate.x + crate.w / 2 < hero.x + hero.w / 2 ? hero.x - crate.w : hero.x + hero.w;
    }
    keepInside(world, crate);
    const impact = crate.vy;
    const crateBottom = crate.y + crate.h;
    crate.onGround = false;
    crate.y += crate.vy * STEP;
    for (const box of [...world.solids, ...world.crates.filter((other) => other !== crate)]) {
      if (!overlaps(crate, box) || ("kind" in box && !landsOnly(box, crate.vy, crateBottom))) continue;
      if (crate.vy > 0) {
        crate.y = box.y - crate.h;
        if ("kind" in box && box.kind === "spring") {
          crate.vy = -1500;
          box.bump = 1;
          burst(world, crate.x + crate.w / 2, crate.y, world.words.boing, 0.7, "#2563eb");
          event(world, "boing");
          continue;
        }
        if (impact > 900) {
          puff(world, crate.x + crate.w / 2, crate.y + crate.h, 6, 220);
          world.shake = Math.max(world.shake, 6);
        }
        crate.vy = 0;
        crate.onGround = true;
      } else if (crate.vy < 0) {
        crate.y = box.y + box.h;
        crate.vy = 0;
      }
    }
  }
}

function moveChips(world: World) {
  const hero = world.hero;
  world.chips = world.chips.filter((chip) => {
    chip.age += STEP;
    chip.vy = Math.min(MAX_FALL, chip.vy + GRAVITY * STEP);
    chip.x += chip.vx * STEP;
    for (const box of world.solids) {
      if (!overlaps(chip, box) || !blocksSides(box)) continue;
      chip.x = chip.x + chip.w / 2 < box.x + box.w / 2 ? box.x - chip.w : box.x + box.w;
      chip.vx *= -0.5;
    }
    const chipBottom = chip.y + chip.h;
    chip.y += chip.vy * STEP;
    for (const box of [...world.solids, ...world.crates]) {
      if (!overlaps(chip, box) || ("kind" in box && !landsOnly(box, chip.vy, chipBottom))) continue;
      if (chip.vy > 0) {
        chip.y = box.y - chip.h;
        chip.vy = Math.abs(chip.vy) > 200 ? -chip.vy * 0.45 : 0;
        chip.vx *= 0.8;
      } else {
        chip.y = box.y + box.h;
        chip.vy = 0;
      }
    }
    if (chip.age > 0.35 && overlaps(chip, hero)) {
      world.score += 1;
      world.floaters.push({ x: chip.x + chip.w / 2, y: chip.y, text: "+1", age: 0, life: 0.8 });
      world.rings.push({ x: chip.x + chip.w / 2, y: chip.y + chip.h / 2, age: 0, life: 0.35, r: 60 });
      event(world, "collect");
      return false;
    }
    return chip.age < 9;
  });
}

export function step(world: World, input: Input) {
  const hero = world.hero;
  world.frame += 1;
  world.cursor.x = input.targetX;
  world.cursor.y = input.cursorY;
  if (input.jumpPressed) world.cursor.press = 1;
  world.cursor.press = Math.max(0, world.cursor.press - STEP * 3);

  // Where to go: keys first, then the pointer (close → walk, far → run).
  let direction = 0;
  let speed = 0;
  if (input.keyDir) {
    direction = input.keyDir;
    speed = input.keyRun ? RUN_SPEED : WALK_SPEED;
  } else if (input.worldX !== undefined || input.targetX !== null) {
    // Pointing at the very edge of the screen means "keep going that way".
    const screenX = input.targetX ?? 960;
    const target = input.worldX ?? (screenX < EDGE ? -1e5 : screenX > SCREEN_WIDTH - EDGE ? 1e5 : screenX + world.view);
    const dx = target - (hero.x + hero.w / 2);
    if (Math.abs(dx) > 26) {
      direction = Math.sign(dx);
      // Once running, keep running until close; far away starts a run.
      const run = Math.abs(dx) > RUN_DISTANCE || (hero.mode === "run" && Math.abs(dx) > 90);
      speed = Math.min(run ? RUN_SPEED : WALK_SPEED, Math.abs(dx) * 7);
    }
  }
  if (hero.stun > 0) direction = 0;
  const accel = hero.onGround ? 5200 : 2600;
  hero.vx += clamp(direction * speed - hero.vx, -accel * STEP, accel * STEP);
  if (direction) hero.facing = direction > 0 ? 1 : -1;
  hero.lookX = input.worldX ?? (input.targetX !== null ? input.targetX + world.view : hero.x + hero.w / 2 + hero.facing * 240);

  // Jumps: buffered press, a short grace period after leaving a ledge, one air jump.
  hero.jumpBuffer = input.jumpPressed ? 0.13 : Math.max(0, hero.jumpBuffer - STEP);
  if (hero.jumpBuffer > 0 && hero.stun <= 0) {
    if (hero.onGround || hero.coyote > 0) {
      hero.vy = -(JUMP_SPEED + 0.24 * Math.abs(hero.vx));
      startJump(world, false);
    } else if (hero.airJumps > 0) {
      hero.vy = -AIR_JUMP_SPEED;
      hero.airJumps -= 1;
      startJump(world, true);
    }
  }
  // Letting go early makes a lower jump.
  if (!input.jumpHeld && hero.vy < -400 && !hero.jumpCut) {
    hero.vy *= 0.55;
    hero.jumpCut = true;
  }
  hero.vy = Math.min(MAX_FALL, hero.vy + GRAVITY * (hero.vy > 0 ? 1.25 : 1) * STEP);

  moveHero(world);
  moveCrates(world);
  moveChips(world);

  hero.coyote = hero.onGround ? 0.1 : Math.max(0, hero.coyote - STEP);
  hero.stun = Math.max(0, hero.stun - STEP);
  hero.dizzy = Math.max(0, hero.dizzy - STEP);
  hero.spin = Math.max(0, hero.spin - STEP);
  hero.mode = !hero.onGround ? "air" : Math.abs(hero.vx) > RUN_SPEED * 0.72 ? "run" : Math.abs(hero.vx) > 40 ? "walk" : "idle";
  if (hero.onGround) hero.phase += Math.abs(hero.vx) * STEP * 0.0042;
  // Squash and stretch: a damped spring back to 0.
  hero.squashV += (-hero.squash * 190 - hero.squashV * 13) * STEP;
  hero.squash = clamp(hero.squash + hero.squashV * STEP, -0.35, 0.45);

  for (const box of world.solids) {
    box.bump = Math.max(0, box.bump - STEP * 4);
    box.cooldown = Math.max(0, box.cooldown - STEP);
  }
  world.bursts = world.bursts.filter((item) => (item.age += STEP) < item.life);
  world.rings = world.rings.filter((item) => (item.age += STEP) < item.life);
  world.floaters = world.floaters.filter((item) => {
    item.age += STEP;
    item.y -= 90 * STEP;
    return item.age < item.life;
  });
  world.dust = world.dust.filter((item) => {
    item.age += STEP;
    item.x += item.vx * STEP;
    item.y += item.vy * STEP;
    item.vx *= Math.exp(-5 * STEP);
    item.vy *= Math.exp(-4 * STEP);
    return item.age < item.life;
  });
  world.shake *= Math.exp(-9 * STEP);
  if (world.shake < 0.3) world.shake = 0;

  // A wider world: the camera eases after the hero, a little ahead of where it faces.
  if (world.width > SCREEN_WIDTH) {
    const ahead = hero.x + hero.w / 2 - SCREEN_WIDTH / 2 + hero.facing * 120;
    const target = clamp(ahead, 0, world.width - SCREEN_WIDTH);
    world.view += (target - world.view) * Math.min(1, 4 * STEP);
  }
}

/**
 * The demo: a pretend pointer that walks, runs into the wall, climbs the platforms,
 * bumps a # block, drops for a THUD and bounces on the spring.
 * `at` in seconds; `hold` = how long the jump is held.
 */
export const DEMO_DURATION = 16;
type DemoKey = { at: number; x: number | null; y: number; hold?: number };
export const DEMO_SCRIPT: DemoKey[] = [
  { at: 0, x: null, y: 600 },
  { at: 0.6, x: 180, y: 860 },
  { at: 1.4, x: 180, y: 860, hold: 0.4 },
  { at: 2.5, x: 470, y: 660 },
  { at: 2.9, x: 470, y: 660, hold: 0.4 },
  { at: 3.9, x: 810, y: 400 },
  { at: 4.1, x: 810, y: 400, hold: 0.35 },
  { at: 4.45, x: 810, y: 400, hold: 0.3 },
  { at: 5.4, x: 1110, y: 860 },
  { at: 6.7, x: 1360, y: 560 },
  { at: 7.0, x: 1360, y: 560, hold: 0.4 },
  { at: 7.35, x: 1360, y: 560, hold: 0.3 },
  { at: 8.2, x: 1440, y: 560 },
  { at: 8.6, x: 1440, y: 560, hold: 0.4 },
  { at: 9.5, x: 1850, y: 860 },
  { at: 11.6, x: 900, y: 820 },
  { at: 12.6, x: 40, y: 820 },
  { at: 14.4, x: null, y: 820 },
];

const frameOf = (seconds: number) => Math.round(seconds / STEP);

/** Pretend input for the frame about to be stepped (world.frame + 1). */
export function demoInput(frame: number): Input {
  let key = DEMO_SCRIPT[0];
  for (const item of DEMO_SCRIPT) if (frameOf(item.at) <= frame) key = item;
  const pressed = DEMO_SCRIPT.some((item) => item.hold && frameOf(item.at) === frame);
  const held = DEMO_SCRIPT.some((item) => item.hold && frame >= frameOf(item.at) && frame < frameOf(item.at + item.hold));
  return { targetX: key.x, cursorY: key.y, jumpPressed: pressed, jumpHeld: held, keyDir: 0, keyRun: false };
}

/** A fresh world stepped through the demo up to `seconds`. */
export function demoWorldAt(words: Words, chipLabels: ChipLabel[], seconds: number) {
  const world = createWorld(words, chipLabels);
  advanceDemo(world, seconds);
  return world;
}

export function advanceDemo(world: World, seconds: number) {
  const target = frameOf(seconds);
  while (world.frame < target) step(world, demoInput(world.frame + 1));
}
