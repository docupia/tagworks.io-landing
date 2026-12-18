import type { SkyWeather } from "@/lib/webdesign-weather";
import { drawSky, drawWeatherFront } from "./sky";
import { drawBurst, drawHero, drawPointer, inked, INK, roundRect, shadowed } from "./draw";
import {
  BOARD, FLOOR, FLY_TIME, flyPoint, hiddenCount, onDesk, pileLayout, SCALE_OF_ACTORS,
  type Office, type OfficeGeometry, type Task,
} from "./office";

/** 0004 drawing: a comic office with a reception window, a desk, a board and a bin. */
const FONT = "system-ui, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
const HAND = "'Comic Sans MS', 'Chalkboard SE', 'Apple SD Gothic Neo', 'Noto Sans KR', cursive";
const BOARD_FACE = "#fbfbf6";

export type OfficeText = {
  inbox: string;
  hint: string;
  badge: string;
  live: boolean;
  doneLabel: string;
  leftLabel: string;
  empty: string;
};

/** Wall, window, clock face, reception booth, board frame, plant: drawn once. */
export function drawOfficeBackground(ctx: CanvasRenderingContext2D, inbox: string) {
  ctx.fillStyle = "#ffe9c7";
  ctx.fillRect(0, 0, 1920, FLOOR);
  ctx.fillStyle = "#f6d8a8";
  for (let y = 14; y < FLOOR - 30; y += 28) {
    for (let x = (y / 28) % 2 ? 14 : 28; x < 1920; x += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Baseboard and wooden floor
  ctx.fillStyle = "#c98d55";
  ctx.fillRect(0, FLOOR - 30, 1920, 30);
  ctx.fillStyle = "#d9a066";
  ctx.fillRect(0, FLOOR, 1920, 1080 - FLOOR);
  ctx.strokeStyle = "rgba(27, 27, 31, 0.3)";
  ctx.lineWidth = 4;
  for (let row = 0; row < 3; row += 1) {
    const y = FLOOR + row * 40;
    ctx.beginPath();
    ctx.moveTo(0, y + 40);
    ctx.lineTo(1920, y + 40);
    for (let x = row % 2 ? 90 : 0; x < 1920; x += 180) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 40);
    }
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.fillRect(0, FLOOR - 34, 1920, 6);
  ctx.fillRect(0, FLOOR - 3, 1920, 6);

  // Window: its shadow and a plain sky; the live weather is drawn into it every frame.
  shadowed(ctx, () => roundRect(ctx, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, 10), "#bfe6ff");

  // Reception booth
  shadowed(ctx, () => roundRect(ctx, 40, 380, 360, 600, 14), "#2ec4b6");
  roundRect(ctx, 80, 410, 280, 130, 10);
  inked(ctx, "#dbeafe", 6);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(110, 520);
  ctx.lineTo(170, 430);
  ctx.moveTo(150, 520);
  ctx.lineTo(200, 445);
  ctx.stroke();
  roundRect(ctx, 54, 540, 332, 24, 6);
  inked(ctx, "#e0a458", 5);
  ctx.fillStyle = "rgba(27, 27, 31, 0.12)";
  for (let y = 760; y < 960; y += 40) ctx.fillRect(60, y, 320, 16);
  shadowed(ctx, () => roundRect(ctx, 70, 296, 300, 70, 12), "#ff4d4d", 6, 6);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 40px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(inbox, 220, 333);

  // Clock face (hands are drawn live)
  ctx.beginPath();
  ctx.arc(560, 200, 66, 0, Math.PI * 2);
  inked(ctx, "#ffffff", 8);
  ctx.fillStyle = INK;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(560 + Math.cos(angle) * 50, 200 + Math.sin(angle) * 50, i % 3 ? 3 : 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBoardFrame(ctx, BOARD);

  // Plant
  ctx.fillStyle = "#16a34a";
  for (const [dx, dy, r] of [[-30, -70, 34], [24, -90, 38], [0, -130, 36], [-40, -120, 28], [40, -50, 26]]) {
    ctx.beginPath();
    ctx.ellipse(1440 + dx, FLOOR - 110 + dy, r * 0.6, r, dx * 0.02, 0, Math.PI * 2);
    inked(ctx, "#22c55e", 5);
  }
  shadowed(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(1395, FLOOR - 120);
    ctx.lineTo(1485, FLOOR - 120);
    ctx.lineTo(1470, FLOOR - 4);
    ctx.lineTo(1410, FLOOR - 4);
    ctx.closePath();
  }, "#e76f51", 6, 6);
}

/** The board's wooden frame, white face and marker tray. */
export function drawBoardFrame(ctx: CanvasRenderingContext2D, board: OfficeGeometry["board"]) {
  shadowed(ctx, () => roundRect(ctx, board.x - 16, board.y - 16, board.w + 32, board.h + 32, 12), "#b7793f");
  roundRect(ctx, board.x, board.y, board.w, board.h, 4);
  inked(ctx, BOARD_FACE, 5);
  roundRect(ctx, board.x + 60, board.y + board.h + 12, board.w - 120, 18, 6);
  inked(ctx, "#b7793f", 5);
  for (const [x, color] of [[board.x + 120, "#2563eb"], [board.x + 180, "#ef4444"]] as const) {
    roundRect(ctx, x, board.y + board.h + 2, 46, 14, 5);
    inked(ctx, color, 3);
  }
}

/** The wall clock shows the visitor's own local time, second hand included. */
function drawClockHands(ctx: CanvasRenderingContext2D, now: Date) {
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;
  const hands: [number, number, number, string][] = [
    [hours / 12, 30, 8, INK],
    [minutes / 60, 46, 5, INK],
    [Math.floor(seconds) / 60, 50, 2.5, "#ef4444"],
  ];
  ctx.lineCap = "round";
  for (const [turn, length, width, color] of hands) {
    const angle = turn * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(560, 200);
    ctx.lineTo(560 + Math.cos(angle) * length, 200 + Math.sin(angle) * length);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(560, 200, 6, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
}

const WINDOW = { x: 1450, y: 210, w: 360, h: 300 };
/** The 1920×1080 sky of 0003, shrunk into the window: this part of it shows through. */
const WINDOW_SCALE = 0.5;
const WINDOW_SKY_LEFT = 940;

/** Weather outside the window (the same sky as 0003), the frame over it and the city on the sill. */
function drawWindow(ctx: CanvasRenderingContext2D, sky: { weather: SkyWeather; line: string } | null, seconds: number) {
  ctx.save();
  roundRect(ctx, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, 10);
  ctx.clip();
  if (sky) {
    ctx.translate(WINDOW.x, WINDOW.y);
    ctx.scale(WINDOW_SCALE, WINDOW_SCALE);
    ctx.translate(-WINDOW_SKY_LEFT, 0);
    drawSky(ctx, sky.weather, seconds, { x: 1440, y: 330 });
    drawWeatherFront(ctx, sky.weather, seconds);
  } else {
    ctx.fillStyle = "#bfe6ff";
    ctx.fillRect(WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h);
  }
  ctx.restore();
  // Glass glint, frame and bars
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(WINDOW.x + 30, WINDOW.y + 120);
  ctx.lineTo(WINDOW.x + 110, WINDOW.y + 30);
  ctx.moveTo(WINDOW.x + 52, WINDOW.y + 128);
  ctx.lineTo(WINDOW.x + 120, WINDOW.y + 52);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  roundRect(ctx, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(WINDOW.x + WINDOW.w / 2, WINDOW.y);
  ctx.lineTo(WINDOW.x + WINDOW.w / 2, WINDOW.y + WINDOW.h);
  ctx.moveTo(WINDOW.x, WINDOW.y + WINDOW.h / 2);
  ctx.lineTo(WINDOW.x + WINDOW.w, WINDOW.y + WINDOW.h / 2);
  ctx.stroke();
  roundRect(ctx, WINDOW.x - 20, WINDOW.y + WINDOW.h - 4, WINDOW.w + 40, 22, 6);
  inked(ctx, "#e0a458", 5);
  if (sky) {
    ctx.font = `800 22px ${FONT}`;
    const width = ctx.measureText(sky.line).width + 30;
    const x = WINDOW.x + WINDOW.w / 2 - width / 2;
    roundRect(ctx, x, WINDOW.y + WINDOW.h + 26, width, 38, 19);
    inked(ctx, "#ffffff", 4);
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(sky.line, WINDOW.x + WINDOW.w / 2, WINDOW.y + WINDOW.h + 46);
  }
}

/** Text wrapped to the board, written roughly by hand (each letter a little off). */
function boardLines(ctx: CanvasRenderingContext2D, text: string, board: OfficeGeometry["board"]) {
  const room = board.w - 120;
  ctx.font = `700 66px ${HAND}`;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > room && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
    // A very long word without spaces (common in Korean) is broken by letters.
    while (ctx.measureText(line).width > room) {
      const chars = [...line];
      let cut = chars.length - 1;
      while (cut > 1 && ctx.measureText(chars.slice(0, cut).join("")).width > room) cut -= 1;
      lines.push(chars.slice(0, cut).join(""));
      line = chars.slice(cut).join("");
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function drawBoardText(ctx: CanvasRenderingContext2D, task: Task, appear: number, board: OfficeGeometry["board"]) {
  const lines = boardLines(ctx, task.text, board);
  const total = lines.reduce((sum, item) => sum + [...item].length, 0);
  let shown = Math.ceil(total * appear);
  const progress = task.wipes.length / task.needed;
  ctx.save();
  ctx.beginPath();
  ctx.rect(board.x, board.y, board.w, board.h);
  ctx.clip();
  ctx.globalAlpha = 1 - progress * 0.45;
  ctx.fillStyle = "#1e3a8a";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const top = board.y + board.h / 2 - (lines.length - 1) * 42;
  lines.forEach((line, row) => {
    let x = board.x + (board.w - ctx.measureText(line).width) / 2;
    [...line].forEach((char, index) => {
      if (shown <= 0) return;
      shown -= 1;
      const wobble = ((task.id * 31 + row * 17 + index * 13) % 11) - 5;
      ctx.save();
      ctx.translate(x, top + row * 84 + wobble * 0.8);
      ctx.rotate(wobble * 0.012);
      ctx.fillText(char, 0, 0);
      ctx.restore();
      x += ctx.measureText(char).width;
    });
  });
  ctx.globalAlpha = 1;
  // Rubbed-out patches: board colour with a faint smear.
  for (const wipe of task.wipes) {
    ctx.save();
    ctx.translate(wipe.x, wipe.y);
    ctx.rotate(wipe.rot);
    ctx.fillStyle = "rgba(229, 231, 235, 0.9)";
    ctx.beginPath();
    ctx.ellipse(0, 0, wipe.r * 1.35, wipe.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BOARD_FACE;
    ctx.beginPath();
    ctx.ellipse(0, 0, wipe.r * 1.25, wipe.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-wipe.r, i * 12);
      ctx.lineTo(wipe.r, i * 12 + 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  // How much is left to rub out
  const barX = board.x + board.w - 190;
  const barY = board.y + 22;
  roundRect(ctx, barX, barY, 160, 18, 9);
  inked(ctx, "#ffffff", 3);
  if (progress > 0) {
    roundRect(ctx, barX + 3, barY + 3, Math.max(12, 154 * Math.min(1, progress)), 12, 6);
    ctx.fillStyle = "#22c55e";
    ctx.fill();
  }
}

function drawSheet(ctx: CanvasRenderingContext2D, task: Task, x: number, y: number, rot: number, bump: number, SHEET: OfficeGeometry["sheet"]) {
  ctx.save();
  ctx.translate(x + SHEET.w / 2, y + SHEET.h / 2 + bump);
  ctx.rotate(rot);
  const fill = task.status === "done" ? "#dcfce7" : task.status === "active" ? "#fff3b0" : "#ffffff";
  roundRect(ctx, -SHEET.w / 2, -SHEET.h / 2, SHEET.w, SHEET.h, 4);
  inked(ctx, fill, 3);
  ctx.fillStyle = INK;
  ctx.font = `700 20px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const chars = [...task.text];
  let label = task.text;
  while (ctx.measureText(label).width > SHEET.w - (task.status === "done" ? 44 : 20) && chars.length) {
    chars.pop();
    label = `${chars.join("")}…`;
  }
  ctx.fillText(label, -SHEET.w / 2 + 10, 1);
  if (task.status === "done") {
    ctx.strokeStyle = "#16a34a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(SHEET.w / 2 - 30, 0);
    ctx.lineTo(SHEET.w / 2 - 22, 8);
    ctx.lineTo(SHEET.w / 2 - 8, -9);
    ctx.stroke();
  }
  if (task.status === "active") {
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.strokeRect(-SHEET.w / 2 - 5, -SHEET.h / 2 - 5, SHEET.w + 10, SHEET.h + 10);
  }
  ctx.restore();
}

function drawDesk(ctx: CanvasRenderingContext2D, DESK: OfficeGeometry["desk"], FLOOR: number) {
  shadowed(ctx, () => roundRect(ctx, DESK.x + 20, DESK.y + 26, DESK.w - 40, FLOOR - DESK.y - 26, 6), "#a86a36");
  for (const y of [DESK.y + 70, DESK.y + 140]) {
    roundRect(ctx, DESK.x + DESK.w - 230, y, 180, 56, 6);
    inked(ctx, "#c47f45", 4);
    ctx.beginPath();
    ctx.arc(DESK.x + DESK.w - 140, y + 28, 7, 0, Math.PI * 2);
    inked(ctx, "#ffd23f", 3);
  }
  roundRect(ctx, DESK.x, DESK.y, DESK.w, 30, 8);
  inked(ctx, "#c47f45", 6);
}

function drawBin(ctx: CanvasRenderingContext2D, office: Office, part: "back" | "front") {
  const shake = Math.sin(office.binShake * 30) * office.binShake * 6;
  const { x, y, w } = office.geo.trash;
  const FLOOR = office.geo.floor;
  if (part === "back") {
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + shake, y, w / 2, 22, 0, 0, Math.PI * 2);
    inked(ctx, "#475569", 6);
    return;
  }
  ctx.save();
  ctx.translate(shake, 0);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - 22, FLOOR - 2);
  ctx.lineTo(x + 22, FLOOR - 2);
  ctx.closePath();
  inked(ctx, "#94a3b8", 6);
  ctx.strokeStyle = "rgba(27, 27, 31, 0.35)";
  ctx.lineWidth = 4;
  for (let i = 1; i < 5; i += 1) {
    const top = x + (w * i) / 5;
    ctx.beginPath();
    ctx.moveTo(top, y + 10);
    ctx.lineTo(x + 22 + ((w - 44) * i) / 5, FLOOR - 12);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y, w / 2, 22, 0, 0, Math.PI);
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Done counter on the bin
  ctx.font = `900 54px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 10;
  ctx.strokeStyle = INK;
  ctx.strokeText(String(office.doneCount), x + w / 2, y + 100);
  ctx.fillStyle = "#ffd23f";
  ctx.fillText(String(office.doneCount), x + w / 2, y + 100);
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.beginPath();
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI * 2;
    const r = i % 2 ? 22 : 28;
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  inked(ctx, "#ffffff", 4);
  ctx.strokeStyle = "rgba(27, 27, 31, 0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(6, 2);
  ctx.lineTo(-4, 12);
  ctx.moveTo(8, -14);
  ctx.lineTo(14, 4);
  ctx.stroke();
  ctx.restore();
}

function drawHudBits(ctx: CanvasRenderingContext2D, office: Office, text: OfficeText) {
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

  const left = onDesk(office).filter((task) => task.status !== "done").length
    + office.tasks.filter((task) => task.status === "queued" || task.status === "carrying").length;
  const counts = `${text.leftLabel} ${left} · ${text.doneLabel} ${office.doneCount}`;
  ctx.font = `800 28px ${FONT}`;
  const countsWidth = ctx.measureText(counts).width + 40;
  shadowed(ctx, () => roundRect(ctx, 1876 - countsWidth, 116, countsWidth, 50, 8), "#ffffff", 4, 5);
  ctx.fillStyle = INK;
  ctx.fillText(counts, 1876 - countsWidth + 20, 142);
}

/**
 * Board text, chair, worker, desk, piles, courier, bin, balls and effects, placed by
 * `office.geo`. Shared by 0004 (room on a stage) and 0005 (dock over a page).
 */
export function drawOfficeScene(ctx: CanvasRenderingContext2D, office: Office, empty: string) {
  const geo = office.geo;
  const DESK = geo.desk;
  const SHEET = geo.sheet;
  // Board
  const boardTask = office.tasks.find((task) => task.id === office.board.taskId);
  if (boardTask) {
    drawBoardText(ctx, boardTask, office.board.appear, geo.board);
  } else if (!onDesk(office).length && !office.tasks.some((task) => task.status === "queued" || task.status === "carrying")) {
    ctx.font = `700 44px ${HAND}`;
    ctx.fillStyle = "rgba(30, 58, 138, 0.45)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(empty, geo.board.x + geo.board.w / 2, geo.board.y + geo.board.h / 2);
  }

  // Chair, worker, desk
  const chairX = geo.workerX - 80;
  shadowed(ctx, () => roundRect(ctx, chairX, geo.workerFeet - 210, 160, 200, 30), "#374151", 6, 6);
  const worker = office.worker;
  drawHero(ctx, worker, office.frame, { scale: SCALE_OF_ACTORS, noShadow: true, reach: worker.reach });
  drawDesk(ctx, DESK, geo.floor);

  // Piles of paper
  const bump = Math.sin(office.pileBump * Math.PI) * 6;
  for (const item of pileLayout(office)) drawSheet(ctx, item.task, item.x, item.y, item.rot, bump * (item.task.status === "desk" ? 1 : 0), SHEET);
  const extra = hiddenCount(office);
  if (extra) {
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK;
    const labelX = geo.pilesX[1] + SHEET.w / 2;
    const labelY = DESK.y - geo.pileMax * SHEET.h - 30;
    ctx.strokeText(`+${extra}`, labelX, labelY);
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(`+${extra}`, labelX, labelY);
  }

  // Courier, carrying the papers overhead
  const courier = office.courier;
  drawHero(ctx, courier, office.frame, { scale: SCALE_OF_ACTORS, color: "#f97316", carry: courier.load.length > 0 });
  if (courier.load.length) {
    const cx = courier.x + courier.w / 2;
    const top = courier.y + courier.h - 112 * SCALE_OF_ACTORS - 26;
    courier.load.forEach((id, index) => {
      const task = office.tasks.find((item) => item.id === id);
      if (task) drawSheet(ctx, task, cx - SHEET.w / 2 + (index % 2) * 6, top - index * 14, 0.02 * (index % 3 - 1), 0, SHEET);
    });
  }

  // Bin, with paper balls flying in
  drawBin(ctx, office, "back");
  for (const task of office.tasks) {
    if (task.status !== "flying" || !task.fly) continue;
    const t = Math.min(1, task.fly.age / FLY_TIME);
    const point = flyPoint(office, task, t);
    drawBall(ctx, point.x, point.y, t * 9);
  }
  drawBin(ctx, office, "front");

  for (const item of office.crumbs) {
    ctx.globalAlpha = 1 - item.age / item.life;
    ctx.beginPath();
    ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2);
    inked(ctx, "#f9a8d4", 2);
  }
  ctx.globalAlpha = 1;
  office.bursts.forEach((item, index) => drawBurst(ctx, item, index));
  for (const item of office.floaters) {
    ctx.globalAlpha = 1 - item.age / item.life;
    ctx.font = `900 56px ${FONT}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    ctx.strokeText(item.text, item.x, item.y);
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(item.text, item.x, item.y);
  }
  ctx.globalAlpha = 1;

  // A done paper being dragged to the bin
  if (office.held) {
    const task = office.tasks.find((item) => item.id === office.held?.id);
    if (task) {
      drawSheet(ctx, task, office.held.x - SHEET.w / 2, office.held.y - SHEET.h / 2 - 6, -0.08, 0, SHEET);
    }
  }

}

export function drawOffice(
  ctx: CanvasRenderingContext2D,
  office: Office,
  background: CanvasImageSource,
  text: OfficeText,
  pointer: { x: number; y: number; press: number } | null,
  outside: { now: Date; sky: { weather: SkyWeather; line: string } | null; seconds: number },
) {
  ctx.drawImage(background, 0, 0);
  drawClockHands(ctx, outside.now);
  drawWindow(ctx, outside.sky, outside.seconds);

  drawOfficeScene(ctx, office, text.empty);
  drawHudBits(ctx, office, text);
  if (pointer && !text.live) drawPointer(ctx, pointer.x, pointer.y, pointer.press);
}
