import type { SkyWeather } from "@/lib/webdesign-weather";
import { seeded } from "../motion";
import { drawHero, inked, INK, roundRect, star, type HeroLook } from "./draw";
import type { Hero } from "./physics";
import { drawCityTag, drawSky, drawWeatherFront } from "./sky";

/**
 * 0006 — a beach under the visitor's real sky, with two characters who react to the weather.
 * Drawn on a 1920×1080 scene cropped to fill the window ("cover"); everything is a function of
 * (weather, seconds) so the same moment always looks the same.
 */
export const SCENE_W = 1920;
export const SCENE_H = 1080;
const HORIZON = 560;
const SHORE = 728;
const FEET = 905;
const SIZE = 1.45;
const WRAP = (value: number, span: number) => ((value % span) + span) % span;

/** What the two are up to, from the weather. Stronger weather wins. */
export type BeachMood = "storm" | "rain" | "snow" | "fog" | "stroll" | "stars" | "sunscreen" | "sandcastle";
export function beachMood(weather: SkyWeather): BeachMood {
  if (weather.condition === "storm") return "storm";
  if (weather.condition === "rain") return "rain";
  if (weather.condition === "snow") return "snow";
  if (weather.condition === "fog") return "fog";
  if (weather.windKmh >= 20) return "stroll";
  const clearish = weather.condition === "clear" || weather.condition === "partly";
  if (clearish) return weather.isDay ? "sunscreen" : "stars";
  return "sandcastle";
}

export type BeachWords = Record<BeachMood, string>;

/** Which part of the scene a window shows: fills it, keeps the bottom and the couple in view. */
export type BeachView = { scale: number; x0: number; y0: number; vw: number; vh: number };
export function coverView(width: number, height: number, focusX = 1400): BeachView {
  const scale = Math.max(width / SCENE_W, height / SCENE_H);
  const vw = width / scale;
  const vh = height / scale;
  const x0 = Math.min(Math.max(focusX - vw / 2, 0), SCENE_W - vw);
  return { scale, x0, y0: SCENE_H - vh, vw, vh };
}

// ── Sea and sand (static per palette, drawn once) ───────────────────────────

type Shore = { sea: [string, string]; sand: string; dots: string };
function shorePalette(weather: SkyWeather): Shore {
  const night = !weather.isDay;
  const sea: Record<SkyWeather["condition"], [string, string]> = {
    clear: ["#7dd3fc", "#0ea5e9"], partly: ["#7dd3fc", "#0ea5e9"], cloudy: ["#a5c4d4", "#6b93a8"],
    fog: ["#b6c9d3", "#8aa4b3"], rain: ["#8aa3b5", "#4f6b80"], snow: ["#b9d3e3", "#7fa3bb"], storm: ["#60778a", "#33475a"],
  };
  if (weather.condition === "snow") return { sea: sea.snow, sand: night ? "#aab4c3" : "#eef2f7", dots: night ? "#97a2b3" : "#cbd5e1" };
  return {
    sea: night ? ["#1e3a5f", "#0f2440"] : sea[weather.condition],
    sand: night ? "#b49a63" : "#f4d58d",
    dots: night ? "#9c8350" : "#e6c071",
  };
}

const baseCache = new Map<string, HTMLCanvasElement>();
function shoreBase(colors: Shore) {
  const key = `${colors.sea.join()}${colors.sand}`;
  const cached = baseCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, HORIZON, 0, SHORE + 40);
    gradient.addColorStop(0, colors.sea[0]);
    gradient.addColorStop(1, colors.sea[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, HORIZON, SCENE_W, SHORE + 60 - HORIZON);
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    for (let y = HORIZON + 10; y < SHORE + 40; y += 18) {
      for (let x = (y / 18) % 2 ? 9 : 18; x < SCENE_W; x += 18) {
        ctx.beginPath();
        ctx.arc(x, y, 1 + 2.6 * ((y - HORIZON) / (SHORE - HORIZON)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = INK;
    ctx.fillRect(0, HORIZON - 3, SCENE_W, 6);
    // Sand
    ctx.fillStyle = colors.sand;
    ctx.beginPath();
    ctx.moveTo(0, SHORE + 20);
    for (let x = 0; x <= SCENE_W; x += 60) ctx.lineTo(x, SHORE + 20 + Math.sin(x / 210) * 10);
    ctx.lineTo(SCENE_W, SCENE_H);
    ctx.lineTo(0, SCENE_H);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = colors.dots;
    for (let y = SHORE + 50; y < SCENE_H; y += 20) {
      for (let x = (y / 20) % 2 ? 10 : 20; x < SCENE_W; x += 20) {
        ctx.beginPath();
        ctx.arc(x, y, 1.4 + 2.2 * ((y - SHORE) / (SCENE_H - SHORE)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shells and a starfish
    const random = seeded(61);
    for (let i = 0; i < 9; i += 1) {
      const x = 60 + random() * 1800;
      const y = SHORE + 120 + random() * 220;
      ctx.beginPath();
      ctx.ellipse(x, y, 13, 9, random(), 0, Math.PI * 2);
      inked(ctx, i % 3 ? "#fde2e4" : "#fff7ed", 3);
    }
    star(ctx, 1810, 1000, 26);
  }
  baseCache.set(key, canvas);
  return canvas;
}

function drawSea(ctx: CanvasRenderingContext2D, seconds: number) {
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let k = 0; k < 3; k += 1) {
    const y = HORIZON + 40 + k * 44;
    for (let start = -200 + ((seconds * (40 + k * 20)) % 380); start < SCENE_W; start += 380) {
      ctx.beginPath();
      for (let x = 0; x <= 150; x += 10) ctx.lineTo(start + x + k * 90, y + Math.sin(x / 24 + seconds * 2) * 5);
      ctx.stroke();
    }
  }
  // Foam: the tide creeps in and out.
  const tide = Math.sin(seconds * 0.6) * 14;
  ctx.beginPath();
  ctx.moveTo(0, SHORE - 10);
  for (let x = 0; x <= SCENE_W; x += 20) ctx.lineTo(x, SHORE + 8 + tide + Math.sin(x / 120 + seconds * 1.3) * 9);
  ctx.lineTo(SCENE_W, SHORE - 18 + tide);
  for (let x = SCENE_W; x >= 0; x -= 20) ctx.lineTo(x, SHORE - 14 + tide + Math.sin(x / 90 + seconds * 1.7) * 6);
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function palm(ctx: CanvasRenderingContext2D, x: number, seconds: number, windKmh: number) {
  const sway = Math.sin(seconds * (0.8 + windKmh / 40)) * (3 + windKmh / 4);
  ctx.beginPath();
  ctx.moveTo(x - 18, FEET + 40);
  ctx.quadraticCurveTo(x - 40, 700, x + sway, 470);
  ctx.lineTo(x + 18 + sway, 474);
  ctx.quadraticCurveTo(x - 8, 700, x + 18, FEET + 40);
  ctx.closePath();
  inked(ctx, "#b7793f", 6);
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI / 2 + (i - 2.5) * 0.62 + sway * 0.01;
    ctx.beginPath();
    ctx.moveTo(x + sway, 470);
    ctx.quadraticCurveTo(x + sway + Math.cos(angle) * 140, 470 + Math.sin(angle) * 90 - 30, x + sway + Math.cos(angle) * 230, 470 + Math.sin(angle) * 60 + 70);
    ctx.quadraticCurveTo(x + sway + Math.cos(angle) * 120, 470 + Math.sin(angle) * 60 + 10, x + sway, 470);
    inked(ctx, "#22c55e", 5);
  }
  for (const [dx, dy] of [[-14, 8], [12, 12], [0, 22]]) {
    ctx.beginPath();
    ctx.arc(x + sway + dx, 470 + dy, 13, 0, Math.PI * 2);
    inked(ctx, "#92400e", 4);
  }
}

// ── The couple ─────────────────────────────────────────────────────────────

const BLUE = "#2563eb";
const PINK = "#ec4899";

function actor(): Hero {
  return {
    x: 0, y: 0, w: 84, h: 112, vx: 0, vy: 0, onGround: true, facing: 1, coyote: 0, jumpBuffer: 0, jumpCut: true,
    airJumps: 0, stun: 0, dizzy: 0, squash: 0, squashV: 0, phase: 0, spin: 0, lookX: 0, mode: "idle",
  };
}

/** Put a character with its feet at (cx, feet). */
function place(body: Hero, cx: number, feet: number, facing: 1 | -1, mode: Hero["mode"] = "idle", phase = 0) {
  body.x = cx - body.w / 2;
  body.y = feet - body.h;
  body.facing = facing;
  body.mode = mode;
  body.phase = phase;
  body.lookX = cx + facing * 300;
  return body;
}

const center = (body: Hero) => body.x + body.w / 2;

function bubble(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
  ctx.font = "800 32px system-ui, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
  const width = ctx.measureText(text).width + 40;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 4);
  ctx.lineTo(x, y + 22);
  ctx.lineTo(x + 14, y - 4);
  ctx.closePath();
  inked(ctx, "#ffffff", 5);
  roundRect(ctx, x - width / 2, y - 66, width, 62, 20);
  inked(ctx, "#ffffff", 5);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x - 10, y - 9, 22, 8);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y - 34);
}

function umbrella(ctx: CanvasRenderingContext2D, x: number, top: number, radius: number, color: string, tilt = 0) {
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, radius * 0.95);
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius, Math.PI, 0);
  const scallops = 4;
  for (let i = scallops; i > 0; i -= 1) {
    const from = -radius + ((i * 2 * radius) / scallops);
    ctx.arc(from - radius / scallops, 0, radius / scallops, 0, Math.PI, true);
  }
  ctx.closePath();
  inked(ctx, color, 6);
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(0, -radius - 18);
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();
}

function towel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.35, 1, 0, 0);
  roundRect(ctx, 0, 0, w, 54, 6);
  inked(ctx, "#ffffff", 5);
  ctx.fillStyle = "#60a5fa";
  for (let i = 0; i < w; i += 60) ctx.fillRect(i + 12, 4, 26, 46);
  roundRect(ctx, 0, 0, w, 54, 6);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function puff(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, color = "#ffffff") {
  const random = seeded(Math.floor(x));
  for (let i = 0; i < 7; i += 1) {
    const angle = random() * Math.PI * 2;
    const r = 10 + t * 60 * (0.6 + random());
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.6, 9 * (1 - t * 0.5), 0, Math.PI * 2);
    inked(ctx, color, 3);
  }
  ctx.globalAlpha = 1;
}

type Draw = (body: Hero, look?: HeroLook) => void;

function sunscreen(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  towel(ctx, 1270, FEET - 24, 340);
  ctx.save();
  roundRect(ctx, 1660, FEET - 58, 34, 56, 8);
  inked(ctx, "#fb923c", 4);
  roundRect(ctx, 1666, FEET - 74, 22, 18, 4);
  inked(ctx, "#ffffff", 4);
  ctx.restore();
  umbrella(ctx, 1440, 560, 230, "#ef4444");
  const cycle = WRAP(seconds, 8);
  const aGives = cycle < 4;
  place(a, 1350, FEET, 1);
  place(b, 1520, FEET, -1);
  const giver = aGives ? a : b;
  const taker = aGives ? b : a;
  const spot = { x: center(taker) + Math.sin(seconds * 14) * 10, y: FEET - 102 + Math.cos(seconds * 9) * 12 };
  taker.squash = Math.sin(seconds * 14) * 0.03;
  taker.lookX = center(giver);
  draw(taker);
  // Cream dabs on the one being rubbed
  const dabs = Math.floor((WRAP(seconds, 4) / 4) * 5);
  for (let i = 0; i < dabs; i += 1) {
    ctx.beginPath();
    ctx.ellipse(center(taker) - 26 + i * 13, FEET - 80 - (i % 2) * 22, 9, 6, 0.3, 0, Math.PI * 2);
    inked(ctx, "#ffffff", 2.5);
  }
  draw(giver, { reach: spot, tool: "lotion" });
  ctx.globalAlpha = 0.5 + 0.5 * Math.sin(seconds * 8);
  star(ctx, spot.x + 40, spot.y - 40, 12);
  star(ctx, spot.x - 36, spot.y - 20, 9);
  ctx.globalAlpha = 1;
  if (WRAP(seconds, 4) > 2) bubble(ctx, center(taker), FEET - 190, words.sunscreen);
}

function rain(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  for (const [x, w] of [[1180, 130], [1500, 160], [1720, 100]]) {
    ctx.beginPath();
    ctx.ellipse(x, FEET + 20, w, 18, 0, 0, Math.PI * 2);
    inked(ctx, "#93a8bd", 4);
    const ripple = WRAP(seconds * 1.3 + x, 1);
    ctx.beginPath();
    ctx.ellipse(x + 20, FEET + 20, 20 + ripple * 60, 4 + ripple * 10, 0, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(27, 27, 31, ${1 - ripple})`;
    ctx.stroke();
  }
  const path = Math.sin(seconds * 0.35);
  const facing = Math.cos(seconds * 0.35) >= 0 ? 1 : -1;
  const middle = 1430 + path * 200;
  place(a, middle - 75, FEET, facing, "walk", seconds * 0.9);
  const hop = WRAP(seconds, 6);
  const lift = hop < 0.6 ? Math.sin((hop / 0.6) * Math.PI) * 80 : 0;
  place(b, middle + 75, FEET - lift, facing, lift ? "air" : "walk", seconds * 0.9);
  for (const [body, color] of [[a, "#38bdf8"], [b, "#facc15"]] as const) {
    draw(body, { carry: true });
    umbrella(ctx, center(body), body.y + body.h - 112 * SIZE - 40, 110, color, facing * -0.08);
  }
  if (hop >= 0.6 && hop < 1.3) {
    puff(ctx, center(b), FEET + 10, (hop - 0.6) / 0.7, "#cfe3f5");
    bubble(ctx, center(b), FEET - 290, words.rain);
  }
}

function stroll(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  const period = 16;
  const at = (time: number) => 1375 + 375 * Math.sin((time * Math.PI * 2) / period);
  const facing = Math.cos((seconds * Math.PI * 2) / period) >= 0 ? 1 : -1;
  // Footprints behind them
  for (let k = 1; k <= 16; k += 1) {
    const past = seconds - k * 0.3;
    ctx.fillStyle = `rgba(120, 90, 40, ${0.35 * (1 - k / 17)})`;
    for (const offset of [-55, 55]) {
      ctx.beginPath();
      ctx.ellipse(at(past) + offset + (k % 2 ? 8 : -8), FEET + 14 + (k % 2) * 6, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const middle = at(seconds);
  place(a, middle - 55, FEET, facing, "walk", seconds * 1.5);
  place(b, middle + 55, FEET, facing, "walk", seconds * 1.5 + 0.5);
  a.vx = facing * 700; // the tag strings stream behind them in the wind
  b.vx = facing * 700;
  draw(a);
  draw(b);
  // Holding hands
  ctx.beginPath();
  ctx.moveTo(middle - 24, FEET - 88);
  ctx.quadraticCurveTo(middle, FEET - 72, middle + 24, FEET - 88);
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  if (WRAP(seconds, 8) < 2.5) bubble(ctx, middle, FEET - 220, words.stroll);
}

function snow(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  // Snowman in between
  for (const [y, r] of [[FEET - 60, 64], [FEET - 160, 46], [FEET - 232, 34]]) {
    ctx.beginPath();
    ctx.arc(1430, y, r, 0, Math.PI * 2);
    inked(ctx, "#ffffff", 5);
  }
  ctx.fillStyle = INK;
  for (const dx of [-12, 12]) {
    ctx.beginPath();
    ctx.arc(1430 + dx, FEET - 240, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(1430, FEET - 230);
  ctx.lineTo(1470, FEET - 224);
  ctx.lineTo(1430, FEET - 220);
  ctx.closePath();
  inked(ctx, "#f97316", 3);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(1390, FEET - 170);
  ctx.lineTo(1340, FEET - 210);
  ctx.moveTo(1470, FEET - 170);
  ctx.lineTo(1520, FEET - 200);
  ctx.stroke();

  place(a, 1220, FEET, 1);
  place(b, 1650, FEET, -1);
  const turn = Math.floor(seconds / 1.6) % 2;
  const p = WRAP(seconds, 1.6);
  const thrower = turn ? b : a;
  const target = turn ? a : b;
  if (p >= 0.95 && p < 1.4) target.squash = 0.18 * Math.sin(((p - 0.95) / 0.45) * Math.PI);
  draw(a, thrower === a && p < 0.3 ? { carry: true } : {});
  draw(b, thrower === b && p < 0.3 ? { carry: true } : {});
  if (p >= 0.25 && p < 0.95) {
    const k = (p - 0.25) / 0.7;
    const fromX = center(thrower);
    const toX = center(target);
    const x = fromX + (toX - fromX) * k;
    const y = FEET - 200 - Math.sin(k * Math.PI) * 150;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    inked(ctx, "#ffffff", 4);
  }
  if (p >= 0.95) {
    puff(ctx, center(target), FEET - 120, Math.min(1, (p - 0.95) / 0.6));
    if (p < 1.45) bubble(ctx, center(target), FEET - 210, words.snow);
  }
}

function storm(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  const flash = WRAP(seconds, 6.3);
  const jump = flash < 0.5 ? Math.sin((flash / 0.5) * Math.PI) * 60 : 0;
  place(a, 1385, FEET - jump, 1, jump ? "air" : "idle");
  place(b, 1480, FEET - jump * 0.8, -1, jump ? "air" : "idle");
  for (const body of [a, b]) {
    body.stun = 1; // shivering
    body.dizzy = jump ? 0.6 : 0;
  }
  draw(a, { carry: true });
  draw(b, { carry: true });
  umbrella(ctx, 1432, FEET - 112 * SIZE - 60 - jump, 190, "#7f1d1d", Math.sin(seconds * 9) * 0.06);
  if (flash < 1.4) bubble(ctx, 1432, FEET - 112 * SIZE - 270 - jump, words.storm);
}

function fog(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  const p = WRAP(seconds, 10) / 10;
  const walk = Math.min(1, p * 2);
  const ax = 1120 + (1380 - 1120) * walk;
  const bx = 1740 + (1490 - 1740) * walk;
  place(a, ax, FEET, 1, walk < 1 ? "walk" : "idle", seconds);
  place(b, bx, FEET, p < 0.25 ? (Math.floor(seconds * 1.5) % 2 ? 1 : -1) : -1, walk < 1 ? "walk" : "idle", seconds);
  // Lantern glow
  const lampX = ax + 70;
  const lampY = FEET - 110;
  const glow = ctx.createRadialGradient(lampX, lampY, 10, lampX, lampY, 260);
  glow.addColorStop(0, "rgba(255, 220, 120, 0.55)");
  glow.addColorStop(1, "rgba(255, 220, 120, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lampX - 260, lampY - 260, 520, 520);
  draw(b);
  draw(a, { reach: { x: lampX, y: lampY - 28 }, tool: "hand" });
  roundRect(ctx, lampX - 18, lampY - 22, 36, 46, 8);
  inked(ctx, "#fde68a", 4);
  if (p > 0.5 && p < 0.85) bubble(ctx, (ax + bx) / 2, FEET - 220, words.fog);
}

function stars(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  towel(ctx, 1280, FEET - 24, 320);
  // Campfire
  const fireX = 1660;
  for (let i = 0; i < 3; i += 1) {
    const flicker = Math.sin(seconds * 9 + i * 2) * 8;
    ctx.beginPath();
    ctx.moveTo(fireX - 30 + i * 30 - 18, FEET);
    ctx.quadraticCurveTo(fireX - 30 + i * 30, FEET - 90 - flicker - (i === 1 ? 30 : 0), fireX - 30 + i * 30 + 18, FEET);
    inked(ctx, i === 1 ? "#facc15" : "#fb923c", 4);
  }
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#7c4a1e";
  ctx.beginPath();
  ctx.moveTo(fireX - 60, FEET + 8);
  ctx.lineTo(fireX + 60, FEET - 4);
  ctx.moveTo(fireX - 60, FEET - 4);
  ctx.lineTo(fireX + 60, FEET + 8);
  ctx.stroke();
  place(a, 1360, FEET, 1);
  place(b, 1500, FEET, -1);
  a.vy = -1400; // eyes up
  b.vy = -1400;
  draw(b);
  draw(a, { reach: { x: 1440, y: FEET - 330 }, tool: "hand" });
  // Shooting star
  const p = WRAP(seconds, 7);
  if (p < 1.1) {
    const k = p / 1.1;
    const x = 1000 + k * 520;
    const y = 160 + k * 170;
    ctx.strokeStyle = `rgba(255, 246, 213, ${1 - k})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 150, y - 50);
    ctx.stroke();
    star(ctx, x, y, 16);
  } else if (p < 3.2) {
    bubble(ctx, 1430, FEET - 230, words.stars);
  }
}

function sandcastle(ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) {
  const cycle = WRAP(seconds, 18);
  const stage = Math.min(4, Math.floor((cycle / 14) * 5));
  const castleX = 1440;
  const sand = "#e9c46a";
  if (stage >= 1) {
    roundRect(ctx, castleX - 110, FEET - 70, 220, 70, 6);
    inked(ctx, sand, 5);
  }
  const towers = [[-80, 1], [80, 2], [0, 3]] as const;
  for (const [dx, need] of towers) {
    if (stage <= need) continue;
    const height = dx === 0 ? 150 : 110;
    roundRect(ctx, castleX + dx - 30, FEET - 70 - height, 60, height, 4);
    inked(ctx, sand, 5);
    ctx.fillStyle = INK;
    for (let i = 0; i < 3; i += 1) ctx.fillRect(castleX + dx - 30 + i * 22, FEET - 70 - height - 12, 14, 14);
  }
  if (stage >= 4) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(castleX, FEET - 232);
    ctx.lineTo(castleX, FEET - 300);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(castleX, FEET - 300);
    ctx.lineTo(castleX + 46 + Math.sin(seconds * 6) * 4, FEET - 286);
    ctx.lineTo(castleX, FEET - 272);
    ctx.closePath();
    inked(ctx, "#ef4444", 4);
  }
  place(a, 1290, FEET, 1);
  const trip = Math.sin(seconds * 0.9);
  place(b, 1640 + trip * 90, FEET, Math.cos(seconds * 0.9) >= 0 ? 1 : -1, "walk", seconds * 1.1);
  draw(a, stage < 4 ? { reach: { x: castleX - 70 + Math.sin(seconds * 10) * 10, y: FEET - 90 }, tool: "hand" } : { carry: true });
  draw(b, { carry: true });
  // B's bucket overhead
  const bucketX = center(b);
  const bucketY = b.y + b.h - 112 * SIZE - 30;
  ctx.beginPath();
  ctx.moveTo(bucketX - 32, bucketY - 40);
  ctx.lineTo(bucketX + 32, bucketY - 40);
  ctx.lineTo(bucketX + 24, bucketY + 8);
  ctx.lineTo(bucketX - 24, bucketY + 8);
  ctx.closePath();
  inked(ctx, "#f43f5e", 4);
  if (stage >= 4) bubble(ctx, castleX, FEET - 330, words.sandcastle);
}

const SCENES: Record<BeachMood, (ctx: CanvasRenderingContext2D, seconds: number, words: BeachWords, a: Hero, b: Hero, draw: Draw) => void> = {
  sunscreen, rain, stroll, snow, storm, fog, stars, sandcastle,
};

/**
 * Draws the whole beach. `ctx` must already map the 1920×1080 scene onto the window (see
 * coverView); `view` says which part is visible, so the sun and the city tag stay on screen.
 */
export function drawBeach(
  ctx: CanvasRenderingContext2D,
  weather: SkyWeather,
  seconds: number,
  words: BeachWords,
  view: BeachView,
  cityLine: string | null,
) {
  drawSky(ctx, weather, seconds, { x: view.x0 + view.vw - 240, y: view.y0 + 190 });
  ctx.drawImage(shoreBase(shorePalette(weather)), 0, 0);
  drawSea(ctx, seconds);
  palm(ctx, Math.min(1830, view.x0 + view.vw - 90), seconds, weather.windKmh);
  const a = actor();
  const b = actor();
  const frame = Math.floor(seconds * 60);
  const draw: Draw = (body, look = {}) => drawHero(ctx, body, frame, { scale: SIZE, color: body === b ? PINK : BLUE, ...look });
  SCENES[beachMood(weather)](ctx, seconds, words, a, b, draw);
  drawWeatherFront(ctx, weather, seconds);
  if (cityLine) drawCityTag(ctx, cityLine, view.x0 + view.vw - 32, view.y0 + view.vh - 92);
}
