import type { SkyWeather, WeatherCondition } from "@/lib/webdesign-weather";
import { seeded } from "../motion";
import { cloud, drawSun, INK } from "./draw";
import { FLOOR_Y } from "./physics";

/**
 * 0003 — the sky follows real weather. Everything is a function of (weather, seconds),
 * so the demo still replays to any frame. Three layers: the sky behind the ground,
 * falling rain/snow/fog in front of the scene, and the city tag on top.
 */
const W = 1920;
const H = 1080;

type Palette = { sky: string; dots: string; cloud: string };
const DAY: Record<WeatherCondition, Palette> = {
  clear: { sky: "#bfe6ff", dots: "#9fd4f7", cloud: "#ffffff" },
  partly: { sky: "#bfe6ff", dots: "#9fd4f7", cloud: "#ffffff" },
  cloudy: { sky: "#c9d6e2", dots: "#b3c3d2", cloud: "#f1f4f7" },
  fog: { sky: "#dfe5ea", dots: "#cfd7de", cloud: "#f4f6f8" },
  rain: { sky: "#a7b6c6", dots: "#93a4b6", cloud: "#c3ccd6" },
  snow: { sky: "#d9e3ec", dots: "#c5d2de", cloud: "#f4f7fa" },
  storm: { sky: "#7d8a9c", dots: "#6d7a8c", cloud: "#8c97a5" },
};
const NIGHT: Record<WeatherCondition, Palette> = {
  clear: { sky: "#1f2b4d", dots: "#2b3a63", cloud: "#8090b0" },
  partly: { sky: "#1f2b4d", dots: "#2b3a63", cloud: "#8090b0" },
  cloudy: { sky: "#2a3346", dots: "#343e54", cloud: "#5f6b83" },
  fog: { sky: "#3a4354", dots: "#454f61", cloud: "#6d7889" },
  rain: { sky: "#232c3c", dots: "#2d3748", cloud: "#4f5a6e" },
  snow: { sky: "#36415a", dots: "#414d68", cloud: "#8a96ad" },
  storm: { sky: "#161d2a", dots: "#1f2736", cloud: "#3e4859" },
};

const palette = (weather: SkyWeather) => (weather.isDay ? DAY : NIGHT)[weather.condition];

// The sky colour and halftone dots don't move: drawn once per palette.
const baseCache = new Map<string, HTMLCanvasElement>();
function skyBase(colors: Palette) {
  const key = `${colors.sky}${colors.dots}`;
  const cached = baseCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = colors.sky;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = colors.dots;
    for (let y = 12; y < FLOOR_Y; y += 24) {
      const r = 0.6 + 4.2 * (y / FLOOR_Y) ** 2;
      for (let x = (y / 24) % 2 ? 12 : 24; x < W; x += 24) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  baseCache.set(key, canvas);
  return canvas;
}

/** px per second the clouds drift: a breath when calm, a race in a gale. */
export const cloudSpeed = (windKmh: number) => 6 + windKmh * 5;

const wrap = (value: number, span: number) => ((value % span) + span) % span;

function cloudCount(weather: SkyWeather) {
  const fromCover = Math.round((weather.cloudCover / 100) * 8);
  const least = { clear: 1, partly: 3, cloudy: 6, fog: 4, rain: 7, snow: 6, storm: 8 }[weather.condition];
  return Math.max(least, Math.min(10, fromCover));
}

function moon(ctx: CanvasRenderingContext2D, colors: Palette, x: number, y: number) {
  ctx.beginPath();
  ctx.arc(x, y, 70, 0, Math.PI * 2);
  ctx.fillStyle = "#fff6d5";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 40, y - 30, 62, 0, Math.PI * 2);
  ctx.fillStyle = colors.sky;
  ctx.fill();
}

/** Behind the hills: sky, sun or moon and stars, drifting clouds, wind swooshes. */
/** `orb`: where the sun or moon sits (default top right of the 1920×1080 sky). */
export function drawSky(ctx: CanvasRenderingContext2D, weather: SkyWeather, seconds: number, orb = { x: 1560, y: 220 }) {
  const colors = palette(weather);
  ctx.drawImage(skyBase(colors), 0, 0);
  const clearish = weather.condition === "clear" || weather.condition === "partly";
  if (!weather.isDay && clearish) {
    const random = seeded(31);
    for (let i = 0; i < 46; i += 1) {
      const x = random() * W;
      const y = random() * 560;
      const twinkle = 0.5 + 0.5 * Math.sin(seconds * (1.5 + random() * 2) + i);
      ctx.fillStyle = `rgba(255, 246, 213, ${0.35 + twinkle * 0.6})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + random() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    moon(ctx, colors, orb.x, orb.y);
  } else if (weather.isDay && clearish) {
    drawSun(ctx, orb.x, orb.y, seconds * 0.12);
  }

  const random = seeded(77);
  const speed = cloudSpeed(weather.windKmh);
  const count = cloudCount(weather);
  for (let i = 0; i < count; i += 1) {
    const scale = 0.5 + random() * 0.6;
    const startX = random() * (W + 500);
    const y = 90 + random() * 340 + Math.sin(seconds * 0.4 + i) * 4;
    const x = wrap(startX + speed * (0.6 + scale * 0.6) * seconds, W + 500) - 250;
    cloud(ctx, x, y, scale, colors.cloud);
  }

  // Wind you can see: comic swooshes when it blows hard.
  if (weather.windKmh >= 20) {
    const lines = weather.windKmh >= 40 ? 5 : 3;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.strokeStyle = weather.isDay ? "rgba(255, 255, 255, 0.85)" : "rgba(200, 210, 235, 0.6)";
    for (let i = 0; i < lines; i += 1) {
      const x = wrap(i * 530 + seconds * (speed * 2.4), W + 600) - 300;
      const y = 180 + ((i * 137) % 420);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 80, y - 26, x + 160, y + 26, x + 240, y);
      ctx.arc(x + 240, y - 18, 18, Math.PI / 2, -Math.PI / 2, true);
      ctx.stroke();
    }
  }
}

/** In front of the scene: rain (with splashes), snow, fog, lightning. */
export function drawWeatherFront(ctx: CanvasRenderingContext2D, weather: SkyWeather, seconds: number) {
  const slant = Math.min(900, weather.windKmh * 9);
  if (weather.condition === "rain" || weather.condition === "storm") {
    const random = seeded(5);
    const drops = Math.round(70 + 190 * weather.intensity);
    ctx.lineCap = "round";
    for (let i = 0; i < drops; i += 1) {
      const speed = 1500 + random() * 500;
      const startX = random() * (W + 400);
      const startY = random() * (H + 120);
      const y = wrap(startY + speed * seconds, H + 120) - 100;
      const x = wrap(startX + slant * (speed / 1500) * seconds, W + 400) - 200;
      const dx = (slant / speed) * 48;
      ctx.strokeStyle = weather.isDay ? "rgba(30, 64, 175, 0.7)" : "rgba(170, 195, 255, 0.65)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dx, y - 48);
      ctx.stroke();
      if (y > FLOOR_Y - 6 && y < FLOOR_Y + 26) {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, FLOOR_Y + 4, 12, 4, 0, Math.PI, 0);
        ctx.stroke();
      }
    }
  }
  if (weather.condition === "snow") {
    const random = seeded(9);
    const flakes = Math.round(60 + 160 * weather.intensity);
    for (let i = 0; i < flakes; i += 1) {
      const speed = 80 + random() * 90;
      const size = 5 + random() * 6;
      const startX = random() * (W + 400);
      const startY = random() * (H + 80);
      const phase = random() * Math.PI * 2;
      const y = wrap(startY + speed * seconds, H + 80) - 40;
      const x = wrap(startX + slant * 0.45 * seconds + Math.sin(seconds * 1.3 + phase) * 30, W + 400) - 200;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  if (weather.condition === "fog") {
    for (let i = 0; i < 4; i += 1) {
      const y = 520 + i * 120;
      const x = wrap(i * 700 + seconds * cloudSpeed(weather.windKmh) * 0.5, W + 1200) - 900;
      const gradient = ctx.createLinearGradient(x, 0, x + 1400, 0);
      gradient.addColorStop(0, "rgba(255, 255, 255, 0)");
      gradient.addColorStop(0.5, "rgba(255, 255, 255, 0.5)");
      gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, 1400, 70);
    }
  }
  if (weather.condition === "storm") {
    const period = 6.3;
    const phase = wrap(seconds, period);
    const strike = Math.floor(seconds / period);
    if (phase < 0.12 || (phase > 0.22 && phase < 0.3)) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fillRect(0, 0, W, H);
      const random = seeded(100 + strike);
      let x = 300 + random() * 1300;
      let y = 0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      while (y < 640) {
        y += 70 + random() * 50;
        x += (random() - 0.5) * 140;
        ctx.lineTo(x, y);
      }
      ctx.lineJoin = "round";
      ctx.lineWidth = 16;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#ffe066";
      ctx.stroke();
    }
  }
}

/** Bottom right: where this sky is. */
export function drawCityTag(ctx: CanvasRenderingContext2D, line: string, right = 1876, top = 988) {
  const font = "system-ui, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
  ctx.font = `800 30px ${font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const width = ctx.measureText(line).width + 92;
  const x = right - width;
  const y = top;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, width, 60, 30);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y, width, 60, 30);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Map pin
  const pinX = x + 36;
  const pinY = y + 26;
  ctx.beginPath();
  ctx.arc(pinX, pinY, 13, Math.PI * 0.85, Math.PI * 0.15);
  ctx.lineTo(pinX, pinY + 24);
  ctx.closePath();
  ctx.fillStyle = "#ff4d4d";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pinX, pinY, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillText(line, x + 62, y + 31);
}
