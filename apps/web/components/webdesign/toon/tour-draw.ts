import type { SkyWeather } from "@/lib/webdesign-weather";
import { progress } from "../motion";
import { drawBlock, drawBurst, drawHero, drawPlatform, drawPointer, drawSpring, FONT, inked, INK, roundRect, shadowed } from "./draw";
import { FLOOR_Y, RUN_DISTANCE, EDGE, STEP } from "./physics";
import { drawCityTag, drawSky, drawWeatherFront } from "./sky";
import { STATIONS, TOUR_WIDTH, type StationId, type TourWorld } from "./tour";

/** 0008 drawing: the live sky stays put, hills drift behind, the world scrolls under the camera. */
export type TourText = {
  labels: Record<StationId, string>;
  start: string;
  end: string;
  hint: string;
  badge: string;
  live: boolean;
  city: string;
};

const W = 1920;
const H = 1080;

function hills(ctx: CanvasRenderingContext2D, view: number, depth: number, period: number, base: number, height: number, fill: string) {
  const shift = ((view * depth) % period + period) % period;
  ctx.beginPath();
  ctx.moveTo(-10, FLOOR_Y + 10);
  for (let x = -shift - period; x < W + period; x += period) {
    ctx.bezierCurveTo(x + period * 0.2, base - height, x + period * 0.45, base - height, x + period * 0.6, base - height * 0.25);
    ctx.bezierCurveTo(x + period * 0.72, base - height * 0.55, x + period * 0.9, base - height * 0.5, x + period, base);
  }
  ctx.lineTo(W + 10, FLOOR_Y + 10);
  ctx.closePath();
  inked(ctx, fill, 6);
}

function ground(ctx: CanvasRenderingContext2D, view: number) {
  const left = Math.floor(view / 120) * 120 - 120;
  const right = view + W + 120;
  ctx.fillStyle = "#f4a259";
  ctx.fillRect(left, FLOOR_Y, right - left, H - FLOOR_Y);
  ctx.strokeStyle = "rgba(27, 27, 31, 0.35)";
  ctx.lineWidth = 4;
  for (let row = 0; row < 3; row += 1) {
    const y = FLOOR_Y + row * 42;
    ctx.beginPath();
    ctx.moveTo(left, y + 42);
    ctx.lineTo(right, y + 42);
    for (let x = left + (row % 2 ? 60 : 0); x < right; x += 120) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 42);
    }
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.fillRect(left, FLOOR_Y - 4, right - left, 8);
}

/** A signpost: a post planted in the ground and a board with the section's name. */
function signpost(ctx: CanvasRenderingContext2D, x: number, label: string, color: string, mark: string, visited: boolean, frame: number) {
  ctx.font = `900 46px ${FONT}`;
  const width = Math.max(300, ctx.measureText(label).width + 140);
  const top = 300;
  const sway = Math.sin(frame * STEP * 1.6 + x) * 0.012;
  shadowed(ctx, () => roundRect(ctx, x - 14, top + 80, 28, FLOOR_Y - top - 80, 6), "#a16207", 5, 6);
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(sway);
  shadowed(ctx, () => roundRect(ctx, -width / 2, 0, width, 110, 16), "#fff6e0", 6, 8);
  roundRect(ctx, -width / 2 + 16, 18, 74, 74, 12);
  inked(ctx, color, 5);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 38px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mark, -width / 2 + 53, 57);
  ctx.fillStyle = INK;
  ctx.font = `900 46px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(label, -width / 2 + 108, 58);
  if (visited) {
    // A stamp once the block was bumped.
    ctx.save();
    ctx.translate(width / 2 - 18, 4);
    ctx.rotate(0.25);
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    inked(ctx, "#22c55e", 5);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-3, 10);
    ctx.lineTo(13, -9);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function startSign(ctx: CanvasRenderingContext2D, text: string, x: number, flag = false) {
  ctx.font = `900 36px ${FONT}`;
  const width = ctx.measureText(text).width + 60;
  if (flag) {
    ctx.beginPath();
    ctx.moveTo(x + 8, 600);
    ctx.lineTo(x + 8 + width, 620);
    ctx.lineTo(x + 8, 700);
    ctx.closePath();
    inked(ctx, "#ff4d4d", 5);
    shadowed(ctx, () => roundRect(ctx, x - 8, 590, 16, FLOOR_Y - 590, 4), "#a16207", 4, 5);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText(text, x + 24, 640);
    return;
  }
  shadowed(ctx, () => roundRect(ctx, x - 8, 760, 16, FLOOR_Y - 760, 4), "#a16207", 4, 5);
  shadowed(ctx, () => roundRect(ctx, x - width / 2, 700, width, 70, 10), "#fff3b0", 5, 6);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, 737);
}

/** Top centre: the whole walk on one line, stations stamped as they're visited. */
function map(ctx: CanvasRenderingContext2D, world: TourWorld) {
  const left = 660;
  const width = 600;
  const y = 132;
  roundRect(ctx, left - 110, y - 30, width + 140, 60, 30);
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(left + width, y);
  ctx.stroke();
  for (const station of STATIONS) {
    const x = left + (station.x / TOUR_WIDTH) * width;
    ctx.beginPath();
    ctx.arc(x, y, world.visited.includes(station.id) ? 13 : 9, 0, Math.PI * 2);
    inked(ctx, world.visited.includes(station.id) ? station.color : "#ffffff", 4);
  }
  const heroX = left + ((world.hero.x + world.hero.w / 2) / TOUR_WIDTH) * width;
  ctx.beginPath();
  ctx.moveTo(heroX, y - 6);
  ctx.lineTo(heroX - 12, y - 26);
  ctx.lineTo(heroX + 12, y - 26);
  ctx.closePath();
  inked(ctx, "#ffd23f", 4);
  ctx.font = `900 24px ${FONT}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = INK;
  ctx.fillText(`${world.visited.length}/${STATIONS.length}`, left - 30, y + 1);
}

function hud(ctx: CanvasRenderingContext2D, world: TourWorld, text: TourText) {
  ctx.font = `800 30px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const hintWidth = ctx.measureText(text.hint).width + 44;
  shadowed(ctx, () => roundRect(ctx, 44, 40, hintWidth, 64, 6), "#fff3b0", 5, 6);
  ctx.fillStyle = INK;
  ctx.fillText(text.hint, 66, 73);
  ctx.font = `900 26px ${FONT}`;
  const badgeWidth = ctx.measureText(text.badge).width + 48;
  const badgeX = 1876 - badgeWidth;
  shadowed(ctx, () => roundRect(ctx, badgeX, 44, badgeWidth, 54, 27), text.live ? "#22c55e" : "#ff4d4d", 5, 5);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text.badge, badgeX + 24, 72);
  map(ctx, world);
}

export function drawTour(ctx: CanvasRenderingContext2D, world: TourWorld, weather: SkyWeather, text: TourText) {
  const seconds = world.frame * STEP;
  const view = world.view;
  ctx.save();
  if (world.shake) ctx.translate(Math.sin(world.frame * 12.99) * world.shake, Math.cos(world.frame * 7.23) * world.shake);
  drawSky(ctx, weather, seconds);
  hills(ctx, view, 0.18, 1500, FLOOR_Y, 260, "#b6e3a8");
  hills(ctx, view, 0.45, 1100, FLOOR_Y, 170, "#8fd694");

  ctx.save();
  ctx.translate(-view, 0);
  const visible = (x: number, margin = 400) => x > view - margin && x < view + W + margin;
  ground(ctx, view);
  if (visible(300)) startSign(ctx, text.start, 300);
  if (visible(TOUR_WIDTH - 600)) startSign(ctx, text.end, TOUR_WIDTH - 600, true);
  for (const station of STATIONS) {
    if (visible(station.x, 500)) signpost(ctx, station.x, text.labels[station.id], station.color, station.mark, world.visited.includes(station.id), world.frame);
  }
  for (const box of world.solids) {
    if (!visible(box.x) && !visible(box.x + box.w)) continue;
    if (box.kind === "platform") drawPlatform(ctx, box);
    if (box.kind === "spring") drawSpring(ctx, box);
    if (box.kind === "block") drawBlock(ctx, box, box.label ? "#ffffff" : world.visited.includes(box.tag ?? "") ? "#ffe9a3" : "#ffd23f");
  }

  // Where the pointer sends the hero: green walk, orange run.
  const cursor = world.cursor;
  if (cursor.x !== null) {
    const hero = world.hero;
    const x = cursor.x + view;
    const far = Math.abs(x - (hero.x + hero.w / 2)) > RUN_DISTANCE || cursor.x < EDGE || cursor.x > W - EDGE;
    ctx.beginPath();
    ctx.moveTo(x - 16, FLOOR_Y + 40);
    ctx.lineTo(x + 16, FLOOR_Y + 40);
    ctx.lineTo(x, FLOOR_Y + 14);
    ctx.closePath();
    inked(ctx, far ? "#ff8a00" : "#22c55e", 4);
  }
  world.bursts.forEach((item, index) => drawBurst(ctx, item, index));
  drawHero(ctx, world.hero, world.frame);
  for (const item of world.dust) {
    const p = item.age / item.life;
    ctx.globalAlpha = 1 - p;
    ctx.beginPath();
    ctx.arc(item.x, item.y, item.r * (1 + p), 0, Math.PI * 2);
    inked(ctx, "#fff6e0", 3);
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
  ctx.restore();

  drawWeatherFront(ctx, weather, seconds);
  ctx.restore();

  hud(ctx, world, text);
  drawCityTag(ctx, text.city);
  // A fresh bump flashes the screen edge in the section's colour.
  if (world.opened) {
    const age = (world.frame - world.opened.frame) * STEP;
    const station = STATIONS.find((item) => item.id === world.opened?.tag);
    if (station && age < 0.5) {
      ctx.globalAlpha = 1 - progress(age, 0, 0.5);
      ctx.lineWidth = 24;
      ctx.strokeStyle = station.color;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.globalAlpha = 1;
    }
  }
  if (!text.live && cursor.x !== null) drawPointer(ctx, cursor.x, cursor.y, cursor.press);
}
