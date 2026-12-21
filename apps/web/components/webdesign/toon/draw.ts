import { easeOutBack, progress } from "../motion";
import { EDGE, FLOOR_Y, RUN_DISTANCE, type Body, type Burst, type Chip, type Hero, type Solid, type World } from "./physics";

/** Comic-book drawing for 0002: flat colors, thick ink outlines, halftone dots. */
export const INK = "#1b1b1f";
const CREAM = "#fff6e0";
const YELLOW = "#ffd23f";
const RED = "#ff4d4d";
const BLUE = "#2563eb";
export const FONT = "system-ui, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

export type Hud = { hint: string; badge: string; live: boolean };

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function inked(ctx: CanvasRenderingContext2D, fill: string, width = 6) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** Comic "hard shadow": the same shape in ink, offset down-right. */
export function shadowed(ctx: CanvasRenderingContext2D, path: () => void, fill: string, width = 6, offset = 8) {
  ctx.save();
  ctx.translate(offset, offset);
  path();
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
  path();
  inked(ctx, fill, width);
}

export function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, fill = "#ffffff") {
  const puffs: [number, number, number][] = [[-70, 10, 42], [-25, -22, 52], [30, -14, 46], [72, 12, 38], [0, 18, 46]];
  ctx.beginPath();
  for (const [dx, dy, r] of puffs) {
    ctx.moveTo(x + (dx + r) * scale, y + dy * scale);
    ctx.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2);
  }
  ctx.lineWidth = 12 * scale;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** The comic sun; `turn` spins its rays (radians). */
export function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, turn = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  for (let i = 0; i < 12; i += 1) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(-14, -92);
    ctx.lineTo(0, -138);
    ctx.lineTo(14, -92);
    ctx.closePath();
    inked(ctx, "#ffb703", 5);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  inked(ctx, YELLOW, 7);
  ctx.restore();
}

/**
 * Everything that never moves, drawn once. With `sky: false` the sky, sun and clouds
 * are left out (transparent), for scenes that draw a live sky behind (0003).
 */
export function drawBackground(ctx: CanvasRenderingContext2D, world: World, { sky = true }: { sky?: boolean } = {}) {
  if (sky) drawStaticSky(ctx);
  drawGround(ctx, world);
}

function drawStaticSky(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#bfe6ff";
  ctx.fillRect(0, 0, 1920, 1080);
  // Halftone: dots grow toward the horizon.
  ctx.fillStyle = "#9fd4f7";
  for (let y = 12; y < FLOOR_Y; y += 24) {
    const r = 0.6 + 4.2 * (y / FLOOR_Y) ** 2;
    for (let x = (y / 24) % 2 ? 12 : 24; x < 1920; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawSun(ctx, 1560, 220);
  cloud(ctx, 1020, 170, 0.9);
  cloud(ctx, 300, 330, 0.7);
  cloud(ctx, 1260, 380, 0.6);
}

function drawGround(ctx: CanvasRenderingContext2D, world: World) {
  // Hills
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.bezierCurveTo(260, 760, 560, 760, 820, FLOOR_Y);
  ctx.bezierCurveTo(1060, 800, 1320, 780, 1520, FLOOR_Y);
  ctx.bezierCurveTo(1680, 820, 1840, 820, 1920, 900);
  ctx.lineTo(1920, FLOOR_Y);
  ctx.closePath();
  inked(ctx, "#8fd694", 6);
  // Floor: bricks and dots
  ctx.fillStyle = "#f4a259";
  ctx.fillRect(0, FLOOR_Y, 1920, 1080 - FLOOR_Y);
  ctx.strokeStyle = "rgba(27, 27, 31, 0.35)";
  ctx.lineWidth = 4;
  for (let row = 0; row < 3; row += 1) {
    const y = FLOOR_Y + row * 42;
    ctx.beginPath();
    ctx.moveTo(0, y + 42);
    ctx.lineTo(1920, y + 42);
    for (let x = row % 2 ? 60 : 0; x < 1920; x += 120) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 42);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(27, 27, 31, 0.14)";
  for (let y = FLOOR_Y + 10; y < 1080; y += 16) {
    for (let x = (y / 16) % 2 ? 8 : 16; x < 1920; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = INK;
  ctx.fillRect(0, FLOOR_Y - 4, 1920, 8);
  // Platforms (one-way)
  for (const box of world.solids.filter((item) => item.kind === "platform")) drawPlatform(ctx, box);
  // Panel frame: the walls of the room
  ctx.lineWidth = 20;
  ctx.strokeStyle = INK;
  ctx.strokeRect(10, 10, 1900, 1060);
}

export function drawPlatform(ctx: CanvasRenderingContext2D, box: Solid) {
  shadowed(ctx, () => roundRect(ctx, box.x, box.y, box.w, box.h, 10), "#2ec4b6");
  ctx.fillStyle = "#8ff0e5";
  ctx.fillRect(box.x + 10, box.y + 8, box.w - 20, 8);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  for (let x = box.x + 30; x < box.x + box.w - 20; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, box.y + box.h - 12);
    ctx.lineTo(x + 14, box.y + box.h - 12);
    ctx.stroke();
  }
}

/** `fill`: the block's colour (0008 tints visited blocks); a `label` block shows its letter instead of #. */
export function drawBlock(ctx: CanvasRenderingContext2D, box: Solid, fill = YELLOW) {
  const lift = Math.sin(box.bump * Math.PI) * 24;
  const y = box.y - lift;
  shadowed(ctx, () => roundRect(ctx, box.x, y, box.w, box.h, 10), fill);
  ctx.fillStyle = INK;
  for (const [dx, dy] of [[12, 12], [box.w - 12, 12], [12, box.h - 12], [box.w - 12, box.h - 12]]) {
    ctx.beginPath();
    ctx.arc(box.x + dx, y + dy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `900 54px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(box.label ?? "#", box.x + box.w / 2, y + box.h / 2 + 3);
}

export function drawSpring(ctx: CanvasRenderingContext2D, box: Solid) {
  const bottom = box.y + box.h;
  const coil = 34 * (1 - box.bump * 0.7) + 6;
  ctx.fillStyle = INK;
  ctx.fillRect(box.x + 8, bottom - 10, box.w - 16, 10);
  ctx.beginPath();
  const left = box.x + 30;
  const right = box.x + box.w - 30;
  for (let i = 0; i <= 6; i += 1) {
    const x = i % 2 ? right : left;
    const y = bottom - 10 - (coil * i) / 6;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#c0c4cc";
  ctx.stroke();
  roundRect(ctx, box.x, bottom - 10 - coil - 16, box.w, 18, 9);
  inked(ctx, RED, 5);
}

function drawCrate(ctx: CanvasRenderingContext2D, crate: Body) {
  shadowed(ctx, () => roundRect(ctx, crate.x, crate.y, crate.w, crate.h, 6), "#e0a458");
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(crate.x + 12, crate.y + 12, crate.w - 24, crate.h - 24);
  ctx.beginPath();
  ctx.moveTo(crate.x + 14, crate.y + 14);
  ctx.lineTo(crate.x + crate.w - 14, crate.y + crate.h - 14);
  ctx.moveTo(crate.x + crate.w - 14, crate.y + 14);
  ctx.lineTo(crate.x + 14, crate.y + crate.h - 14);
  ctx.stroke();
}

function drawChip(ctx: CanvasRenderingContext2D, chip: Chip) {
  ctx.save();
  ctx.globalAlpha = 1 - progress(chip.age, 8, 9);
  ctx.translate(chip.x + chip.w / 2, chip.y + chip.h / 2);
  ctx.rotate(chip.vx * 0.0006);
  roundRect(ctx, -chip.w / 2, -chip.h / 2, chip.w, chip.h, chip.h / 2);
  inked(ctx, chip.color, 5);
  ctx.fillStyle = INK;
  ctx.font = `800 26px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(chip.label, 0, 2);
  ctx.restore();
}

export function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  inked(ctx, YELLOW, 3);
}

/** Ways to reuse the character: another colour, bigger, carrying, or reaching for a point. */
export type HeroLook = {
  /** Body colour (default TagWorks blue). */
  color?: string;
  /** Drawn bigger or smaller around the feet. */
  scale?: number;
  /** Both arms up, as if carrying something overhead. */
  carry?: boolean;
  /** Stage point the front arm stretches to (a comic rubber arm), holding an eraser. */
  reach?: { x: number; y: number } | null;
  /** No ground shadow (sitting behind a desk). */
  noShadow?: boolean;
  /** What the reaching hand holds: an eraser (0004), a dab of sun cream or nothing (0006). */
  tool?: "eraser" | "lotion" | "hand";
};

/** The tag character. Reused by 0002/0003 (platformer) and 0004 (office). */
export function drawHero(ctx: CanvasRenderingContext2D, hero: Hero, frame: number, style: HeroLook = {}) {
  const cx = hero.x + hero.w / 2;
  const feet = hero.y + hero.h;
  const size = style.scale ?? 1;
  // Ground shadow
  if (hero.onGround && !style.noShadow) {
    ctx.fillStyle = "rgba(27, 27, 31, 0.22)";
    ctx.beginPath();
    ctx.ellipse(cx, feet, 48 * size, 10 * size, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Speed lines behind a running hero
  if (Math.abs(hero.vx) > 620) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    const back = -Math.sign(hero.vx);
    for (let i = 0; i < 4; i += 1) {
      const y = hero.y + 24 + i * 24;
      const start = cx + back * (64 + ((frame * 7 + i * 23) % 30));
      ctx.beginPath();
      ctx.moveTo(start, y);
      ctx.lineTo(start + back * (40 + i * 12), y);
      ctx.stroke();
    }
  }
  const squash = hero.squash;
  ctx.save();
  ctx.translate(cx + (hero.stun > 0 ? Math.sin(frame * 2.1) * 3 : 0), feet);
  ctx.scale(size, size);
  if (hero.spin > 0) {
    ctx.translate(0, -60);
    ctx.rotate(hero.facing * (1 - hero.spin / 0.45) * Math.PI * 2);
    ctx.translate(0, 60);
  }
  ctx.scale(hero.facing * (1 + squash * 0.8), 1 - squash);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const cycle = hero.phase * Math.PI * 2;
  const stride = hero.mode === "run" ? 0.95 : hero.mode === "walk" ? 0.6 : 0;
  const legAngles = hero.mode === "air" ? [-0.7, 0.45] : [Math.sin(cycle) * stride, -Math.sin(cycle) * stride];
  const armAngles = style.carry ? [Math.PI * 0.93, Math.PI * 1.07]
    : hero.mode === "air" ? [2.5, 2.2] : [-Math.sin(cycle) * stride * 1.2, Math.sin(cycle) * stride * 1.2];

  const limb = (fromX: number, fromY: number, angle: number, length: number, width: number) => {
    const toX = fromX + Math.sin(angle) * length;
    const toY = fromY + Math.cos(angle) * length;
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.lineWidth = width;
    ctx.strokeStyle = INK;
    ctx.stroke();
    return [toX, toY] as const;
  };
  const foot = (x: number, y: number) => {
    ctx.beginPath();
    ctx.ellipse(x + 7, y, 16, 9, 0, 0, Math.PI * 2);
    inked(ctx, RED, 4);
  };
  const hand = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    inked(ctx, "#ffffff", 4);
  };

  // Back arm and legs behind the body
  const [backHandX, backHandY] = limb(-34, -64, armAngles[1], 28, 9);
  hand(backHandX, backHandY);
  const [footAX, footAY] = limb(-16, -30, legAngles[0], 30, 11);
  foot(footAX, footAY);
  const [footBX, footBY] = limb(16, -30, legAngles[1], 30, 11);
  foot(footBX, footBY);

  // Body: a price tag with its hole and string
  ctx.beginPath();
  ctx.moveTo(-42, -30);
  ctx.lineTo(-42, -88);
  ctx.lineTo(-20, -112);
  ctx.lineTo(20, -112);
  ctx.lineTo(42, -88);
  ctx.lineTo(42, -30);
  ctx.closePath();
  inked(ctx, style.color ?? BLUE, 6);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-31, -82);
  ctx.lineTo(-31, -44);
  ctx.stroke();
  const flutter = Math.max(-1, Math.min(1, -hero.vx * hero.facing / 800));
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.bezierCurveTo(-6, -128, -24 + flutter * 14, -134, -34 + flutter * 26, -122 + Math.abs(flutter) * 6);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -97, 7, 0, Math.PI * 2);
  inked(ctx, CREAM, 4);

  // Face
  const look = Math.max(-1, Math.min(1, ((hero.lookX - cx) * hero.facing) / 300));
  const lookY = Math.max(-1, Math.min(1, hero.vy / 1400));
  const blink = frame % 190 < 7 && hero.dizzy <= 0;
  for (const eyeX of [-6, 20]) {
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(eyeX - 10, -68);
      ctx.lineTo(eyeX + 10, -68);
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      continue;
    }
    ctx.beginPath();
    ctx.ellipse(eyeX, -70, 11, 14, 0, 0, Math.PI * 2);
    inked(ctx, "#ffffff", 4);
    if (hero.dizzy > 0) {
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.3) ctx.lineTo(eyeX + Math.cos(a + frame * 0.3) * a * 0.55, -70 + Math.sin(a + frame * 0.3) * a * 0.55);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(eyeX + 2 + look * 4, -69 + lookY * 5, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(255, 120, 150, 0.85)";
  for (const cheekX of [-24, 33]) {
    ctx.beginPath();
    ctx.arc(cheekX, -52, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  if (hero.stun > 0) {
    ctx.beginPath();
    ctx.moveTo(-2, -46);
    for (let i = 1; i <= 4; i += 1) ctx.lineTo(-2 + i * 5, i % 2 ? -50 : -46);
    ctx.stroke();
  } else if (hero.mode === "run" || hero.mode === "air") {
    ctx.beginPath();
    ctx.ellipse(8, -47, 7, 8, 0, 0, Math.PI * 2);
    inked(ctx, "#7a1f2b", 3.5);
  } else {
    ctx.beginPath();
    ctx.arc(8, -54, 9, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  if (style.reach) {
    // Stage point → this drawing's local coordinates (undo translate, scale, flip and squash).
    const localX = (style.reach.x - cx) / (size * hero.facing * (1 + squash * 0.8));
    const localY = (style.reach.y - feet) / (size * (1 - squash));
    ctx.beginPath();
    ctx.moveTo(34, -64);
    ctx.quadraticCurveTo(34 + (localX - 34) * 0.2, localY * 0.6, localX, localY);
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    ctx.translate(localX, localY);
    if (style.tool === "hand") {
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      inked(ctx, "#ffffff", 4);
    } else if (style.tool === "lotion") {
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      inked(ctx, "#ffffff", 4);
      ctx.beginPath();
      ctx.ellipse(6, -8, 9, 6, 0.4, 0, Math.PI * 2);
      inked(ctx, "#fffbeb", 3);
    } else {
      ctx.rotate(-0.3);
      roundRect(ctx, -26, -14, 52, 28, 6);
      inked(ctx, "#f9a8d4", 4);
      ctx.fillStyle = INK;
      ctx.fillRect(-26, 4, 52, 6);
    }
    ctx.restore();
  } else {
    const [frontHandX, frontHandY] = limb(34, -64, armAngles[0], 28, 9);
    hand(frontHandX, frontHandY);
  }
  ctx.restore();

  // Dizzy stars circle the head
  if (hero.dizzy > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, hero.dizzy * 2);
    for (let i = 0; i < 3; i += 1) {
      const angle = frame * 0.12 + (i * Math.PI * 2) / 3;
      star(ctx, cx + Math.cos(angle) * 54, hero.y - 16 + Math.sin(angle) * 14, 13);
    }
    ctx.restore();
  }
}

export function drawBurst(ctx: CanvasRenderingContext2D, item: Burst, index: number) {
  const pop = easeOutBack(Math.min(1, item.age / 0.14));
  ctx.save();
  ctx.globalAlpha = 1 - progress(item.age, item.life - 0.25, item.life);
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rot);
  ctx.scale(item.size * pop, item.size * pop);
  const spikes = 14;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const angle = (i * Math.PI) / spikes;
    const jitter = (((i + index) * 37) % 10) / 10;
    const radius = i % 2 ? 70 + jitter * 8 : 112 + jitter * 26;
    ctx.lineTo(Math.cos(angle) * radius * 1.25, Math.sin(angle) * radius * 0.9);
  }
  ctx.closePath();
  inked(ctx, YELLOW, 7);
  ctx.font = `italic 900 64px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 12;
  ctx.strokeStyle = INK;
  ctx.strokeText(item.text, 0, 4);
  ctx.fillStyle = item.color;
  ctx.fillText(item.text, 0, 4);
  ctx.restore();
}

export function drawPointer(ctx: CanvasRenderingContext2D, x: number, y: number, press: number) {
  if (press > 0) {
    ctx.beginPath();
    ctx.arc(x, y, 18 + (1 - press) * 40, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = `rgba(27, 27, 31, ${press})`;
    ctx.stroke();
  }
  const points = [[0, 0], [0, 40], [10, 31], [17, 47], [25, 44], [18, 28], [31, 28]];
  ctx.beginPath();
  points.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * 1.3, y + py * 1.3) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.lineJoin = "round";
  inked(ctx, "#ffffff", 5);
}

function drawHud(ctx: CanvasRenderingContext2D, world: World, hud: Hud) {
  ctx.font = `800 30px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const hintWidth = ctx.measureText(hud.hint).width + 44;
  shadowed(ctx, () => roundRect(ctx, 44, 40, hintWidth, 64, 6), "#fff3b0", 5, 6);
  ctx.fillStyle = INK;
  ctx.fillText(hud.hint, 66, 73);

  ctx.font = `900 26px ${FONT}`;
  const badgeWidth = ctx.measureText(hud.badge).width + 48;
  const badgeX = 1876 - badgeWidth;
  shadowed(ctx, () => roundRect(ctx, badgeX, 44, badgeWidth, 54, 27), hud.live ? "#22c55e" : RED, 5, 5);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(hud.badge, badgeX + 24, 72);

  // Collected tags
  ctx.save();
  ctx.translate(1772, 140);
  ctx.beginPath();
  ctx.moveTo(-20, 22);
  ctx.lineTo(-20, -8);
  ctx.lineTo(-8, -22);
  ctx.lineTo(8, -22);
  ctx.lineTo(20, -8);
  ctx.lineTo(20, 22);
  ctx.closePath();
  inked(ctx, BLUE, 4);
  ctx.beginPath();
  ctx.arc(0, -12, 4, 0, Math.PI * 2);
  inked(ctx, CREAM, 3);
  ctx.restore();
  ctx.font = `900 36px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  ctx.strokeText(`× ${world.score}`, 1804, 142);
  ctx.fillStyle = YELLOW;
  ctx.fillText(`× ${world.score}`, 1804, 142);
}

/** Extra layers a scene can add: behind the ground, in front of the action, on top of the HUD. */
export type Layers = {
  behind?: (ctx: CanvasRenderingContext2D) => void;
  front?: (ctx: CanvasRenderingContext2D) => void;
  top?: (ctx: CanvasRenderingContext2D) => void;
};

export function drawWorld(ctx: CanvasRenderingContext2D, world: World, background: CanvasImageSource, hud: Hud, layers: Layers = {}) {
  ctx.save();
  if (world.shake) ctx.translate(Math.sin(world.frame * 12.99) * world.shake, Math.cos(world.frame * 7.23) * world.shake);
  layers.behind?.(ctx);
  ctx.drawImage(background, 0, 0);
  for (const box of world.solids) {
    if (box.kind === "block") drawBlock(ctx, box);
    if (box.kind === "spring") drawSpring(ctx, box);
  }
  for (const crate of world.crates) drawCrate(ctx, crate);
  for (const chip of world.chips) drawChip(ctx, chip);

  // Where the pointer is sending the hero: green = walk, orange = run.
  const cursor = world.cursor;
  if (cursor.x !== null) {
    const hero = world.hero;
    const far = Math.abs(cursor.x - (hero.x + hero.w / 2)) > RUN_DISTANCE || cursor.x < EDGE || cursor.x > 1920 - EDGE;
    ctx.beginPath();
    ctx.moveTo(cursor.x - 16, FLOOR_Y + 40);
    ctx.lineTo(cursor.x + 16, FLOOR_Y + 40);
    ctx.lineTo(cursor.x, FLOOR_Y + 14);
    ctx.closePath();
    inked(ctx, far ? "#ff8a00" : "#22c55e", 4);
  }

  // Bursts sit behind the character, like a comic panel's background shout.
  world.bursts.forEach((item, index) => drawBurst(ctx, item, index));
  drawHero(ctx, world.hero, world.frame);
  for (const item of world.dust) {
    const p = item.age / item.life;
    ctx.globalAlpha = 1 - p;
    ctx.beginPath();
    ctx.arc(item.x, item.y, item.r * (1 + p), 0, Math.PI * 2);
    inked(ctx, CREAM, 3);
  }
  ctx.globalAlpha = 1;
  for (const ring of world.rings) {
    const p = ring.age / ring.life;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r * (0.3 + p), 0, Math.PI * 2);
    ctx.lineWidth = 6 * (1 - p) + 1;
    ctx.strokeStyle = `rgba(27, 27, 31, ${1 - p})`;
    ctx.stroke();
  }
  for (const item of world.floaters) {
    ctx.globalAlpha = 1 - progress(item.age, item.life * 0.6, item.life);
    ctx.font = `900 56px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    ctx.strokeText(item.text, item.x, item.y);
    ctx.fillStyle = YELLOW;
    ctx.fillText(item.text, item.x, item.y);
  }
  ctx.globalAlpha = 1;
  layers.front?.(ctx);
  ctx.restore();

  drawHud(ctx, world, hud);
  layers.top?.(ctx);
  // In the demo a drawn pointer shows what the "mouse" is doing.
  if (!hud.live && cursor.x !== null) drawPointer(ctx, cursor.x, cursor.y, cursor.press);
}
