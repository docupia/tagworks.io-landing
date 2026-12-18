import { seeded } from "../motion";
import type { Burst, Dust, Floater, Hero } from "./physics";

/**
 * 0004 — "Work alone" (나홀로 일해): a to-do list as an office mini-game.
 *
 * A courier takes each task from the reception window on the left to the desk, where the
 * papers pile up. Click a paper: it goes up on the board behind the worker. Click the board:
 * the worker rubs it out bit by bit. All rubbed out = done; throw the paper in the bin.
 *
 * Fixed 60 Hz steps and seeded randomness, like 0002, so the demo replays to any moment.
 */
export const OFFICE_STEP = 1 / 60;
export const FLOOR = 960;
export const DESK = { x: 700, y: 720, w: 640 };
export const BOARD = { x: 700, y: 92, w: 640, h: 380 };
export const TRASH = { x: 1560, y: 770, w: 180, h: 190 };
export const SHEET = { w: 200, h: 34 };
/** Papers per pile; two piles on the desk, the rest counted as "+N". */
export const PILE_MAX = 14;
const SCALE = 1.6;

/**
 * Where everything stands. 0004 uses the room below on its 1920×1080 stage; 0005 builds one
 * from the browser window (a dock at the bottom right, the courier crossing the whole screen).
 */
export type OfficeGeometry = {
  floor: number;
  desk: { x: number; y: number; w: number };
  board: { x: number; y: number; w: number; h: number };
  trash: { x: number; y: number; w: number; h: number };
  sheet: { w: number; h: number };
  pilesX: [number, number];
  pileMax: number;
  workerX: number;
  /** Worker's feet when seated; standing lifts them by `standRise`. */
  workerFeet: number;
  standRise: number;
  /** Where the courier waits for work, and where he hands it over. */
  waitX: number;
  dropX: number;
  walk: number;
};

export const ROOM: OfficeGeometry = {
  floor: FLOOR, desk: DESK, board: BOARD, trash: TRASH, sheet: SHEET,
  pilesX: [728, 1112], pileMax: PILE_MAX, workerX: 1020, workerFeet: 800, standRise: 76,
  waitX: 430, dropX: 640, walk: 560,
};

export type TaskStatus = "queued" | "carrying" | "desk" | "active" | "done" | "flying" | "thrown";
export type Wipe = { x: number; y: number; r: number; rot: number };
export type Task = {
  id: number;
  text: string;
  status: TaskStatus;
  /** Rubs needed to clear the board (longer tasks take more). */
  needed: number;
  wipes: Wipe[];
  /** Shown y on the pile, easing to its place when papers below are taken away. */
  shownY: number | null;
  fly: { age: number; fromX: number; fromY: number } | null;
};
export type Actor = Hero;
export type OfficeWords = { done: string; dunk: string };

export type Office = {
  geo: OfficeGeometry;
  frame: number;
  tasks: Task[];
  nextId: number;
  courier: Actor & { job: "wait" | "toDesk" | "drop" | "back"; timer: number; load: number[] };
  worker: Actor & { stand: number; scrub: number; reach: { x: number; y: number } | null };
  /** The task on the board, and how far its text has been written up (0…1). */
  board: { taskId: number | null; appear: number };
  /** A done paper being dragged by the visitor. */
  held: { id: number; x: number; y: number } | null;
  bursts: Burst[];
  crumbs: Dust[];
  floaters: Floater[];
  pileBump: number;
  binShake: number;
  doneCount: number;
  words: OfficeWords;
  random: () => number;
  log: { frame: number; kind: "add" | "deliver" | "select" | "wipe" | "done" | "throw" | "dunk" }[];
};

function actor(x: number, feet: number, facing: 1 | -1): Actor {
  return {
    x: x - 42, y: feet - 112, w: 84, h: 112, vx: 0, vy: 0, onGround: true,
    facing, coyote: 0, jumpBuffer: 0, jumpCut: true, airJumps: 0, stun: 0, dizzy: 0,
    squash: 0, squashV: 0, phase: 0, spin: 0, lookX: x + facing * 200, mode: "idle",
  };
}

export function createOffice(words: OfficeWords, geo: OfficeGeometry = ROOM): Office {
  return {
    geo,
    frame: 0,
    tasks: [],
    nextId: 1,
    courier: { ...actor(geo.waitX, geo.floor, 1), job: "wait", timer: 0, load: [] },
    worker: { ...actor(geo.workerX, geo.workerFeet, 1), stand: 0, scrub: 0, reach: null },
    board: { taskId: null, appear: 0 },
    held: null,
    bursts: [], crumbs: [], floaters: [],
    pileBump: 0, binShake: 0, doneCount: 0,
    words,
    random: seeded(404),
    log: [],
  };
}

export const SCALE_OF_ACTORS = SCALE;

/** A new layout (the window was resized): the worker moves at once, the courier walks there. */
export function setGeometry(office: Office, geo: OfficeGeometry) {
  office.geo = geo;
  office.worker.x = geo.workerX - office.worker.w / 2;
  office.courier.y = geo.floor - office.courier.h;
  for (const task of office.tasks) task.shownY = null;
}
export const MAX_TASK_LENGTH = 60;

export function neededRubs(text: string) {
  return Math.min(10, Math.max(4, Math.round(3 + [...text].length / 4)));
}

const note = (office: Office, kind: Office["log"][number]["kind"]) => {
  office.log.push({ frame: office.frame, kind });
  if (office.log.length > 200) office.log.shift();
};

function burst(office: Office, x: number, y: number, text: string, size: number, color: string) {
  office.bursts.push({ x, y, text, age: 0, life: 0.9, size, rot: (office.random() - 0.5) * 0.4, color });
  if (office.bursts.length > 8) office.bursts.shift();
}

function crumbs(office: Office, x: number, y: number, count: number) {
  for (let i = 0; i < count; i += 1) {
    office.crumbs.push({
      x, y, vx: (office.random() - 0.5) * 420, vy: -60 - office.random() * 200,
      r: 5 + office.random() * 6, age: 0, life: 0.5 + office.random() * 0.3,
    });
  }
  if (office.crumbs.length > 90) office.crumbs.splice(0, office.crumbs.length - 90);
}

/** Papers on the desk, bottom first (what the piles show). */
export const onDesk = (office: Office) =>
  office.tasks.filter((task) => (task.status === "desk" || task.status === "active" || task.status === "done") && office.held?.id !== task.id);

/** Where each paper sits: pile, position and a slight tilt. Papers past two piles aren't drawn. */
export function pileLayout(office: Office) {
  const { pilesX, desk, sheet, pileMax } = office.geo;
  return onDesk(office).flatMap((task, index) => {
    if (index >= pileMax * 2) return [];
    const pile = index < pileMax ? 0 : 1;
    const level = index % pileMax;
    const jitter = ((task.id * 37) % 13) - 6;
    return [{
      task,
      x: pilesX[pile] + jitter,
      y: task.shownY ?? desk.y - (level + 1) * sheet.h,
      targetY: desk.y - (level + 1) * sheet.h,
      rot: (((task.id * 53) % 9) - 4) * 0.008,
    }];
  });
}

export const hiddenCount = (office: Office) => Math.max(0, onDesk(office).length - office.geo.pileMax * 2);

/** The paper under a stage point, topmost first. */
export function paperAt(office: Office, x: number, y: number) {
  const layout = pileLayout(office);
  const { sheet } = office.geo;
  for (let i = layout.length - 1; i >= 0; i -= 1) {
    const item = layout[i];
    if (x >= item.x && x <= item.x + sheet.w && y >= item.y - 2 && y <= item.y + sheet.h + 2) return item;
  }
  return null;
}

export const onBoard = (office: Office, x: number, y: number) => {
  const { board } = office.geo;
  return x >= board.x && x <= board.x + board.w && y >= board.y && y <= board.y + board.h;
};
export const overBin = (office: Office, x: number, y: number) => {
  const { trash, floor } = office.geo;
  return x >= trash.x - 60 && x <= trash.x + trash.w + 60 && y >= trash.y - 140 && y <= floor;
};

// ── Actions ────────────────────────────────────────────────────────────────

export function addTask(office: Office, text: string) {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, MAX_TASK_LENGTH);
  if (!clean) return null;
  const task: Task = { id: office.nextId, text: clean, status: "queued", needed: neededRubs(clean), wipes: [], shownY: null, fly: null };
  office.nextId += 1;
  office.tasks.push(task);
  note(office, "add");
  return task.id;
}

/** Put a task straight on the desk (loading a saved list). */
export function placeTask(office: Office, text: string, done: boolean) {
  const id = addTask(office, text);
  const task = office.tasks.find((item) => item.id === id);
  if (task) task.status = done ? "done" : "desk";
  return id;
}

export function selectTask(office: Office, id: number) {
  const task = office.tasks.find((item) => item.id === id);
  if (!task || (task.status !== "desk" && task.status !== "active")) return false;
  const current = office.tasks.find((item) => item.id === office.board.taskId);
  if (current && current !== task && current.status === "active") current.status = "desk";
  task.status = "active";
  if (office.board.taskId !== id) office.board = { taskId: id, appear: 0 };
  note(office, "select");
  return true;
}

/** One rub on the board at (x, y). Returns true when this rub finished the task. */
export function wipeBoard(office: Office, x: number, y: number) {
  const task = office.tasks.find((item) => item.id === office.board.taskId);
  if (!task || task.status !== "active") return false;
  task.wipes.push({ x, y, r: 54 + office.random() * 18, rot: office.random() * Math.PI });
  office.worker.scrub = 0.35;
  office.worker.reach = { x, y };
  crumbs(office, x, y + 20, 5);
  note(office, "wipe");
  if (task.wipes.length >= task.needed) {
    task.status = "done";
    office.board = { taskId: null, appear: 0 };
    office.worker.squashV -= 7;
    const { board } = office.geo;
    burst(office, board.x + board.w / 2, board.y + board.h / 2, office.words.done, 1.1, "#16a34a");
    note(office, "done");
    return true;
  }
  return false;
}

/** Throw a done paper in the bin, from where it is (or from the visitor's drop point). */
export function throwTask(office: Office, id: number, from?: { x: number; y: number }) {
  const task = office.tasks.find((item) => item.id === id);
  if (!task || task.status !== "done") return false;
  const spot = pileLayout(office).find((item) => item.task.id === id);
  task.status = "flying";
  const { sheet, desk } = office.geo;
  task.fly = { age: 0, fromX: from?.x ?? (spot ? spot.x + sheet.w / 2 : desk.x + 100), fromY: from?.y ?? (spot?.y ?? desk.y - 40) };
  if (office.held?.id === id) office.held = null;
  note(office, "throw");
  return true;
}

export const FLY_TIME = 0.7;

/** Ball position along its arc into the bin (t = 0…1). */
export function flyPoint(office: Office, task: Task, t: number) {
  const { desk, trash } = office.geo;
  const fly = task.fly ?? { fromX: desk.x, fromY: desk.y, age: 0 };
  const toX = trash.x + trash.w / 2;
  const toY = trash.y + 20;
  const peak = Math.min(fly.fromY, toY) - 220;
  const x = fly.fromX + (toX - fly.fromX) * t;
  const y = (1 - t) ** 2 * fly.fromY + 2 * (1 - t) * t * peak + t ** 2 * toY;
  return { x, y };
}

// ── Step ───────────────────────────────────────────────────────────────────

function walkTo(body: Actor, target: number, walk: number) {
  const dx = target - (body.x + body.w / 2);
  if (Math.abs(dx) < 6) {
    body.vx = 0;
    body.mode = "idle";
    return true;
  }
  body.facing = dx > 0 ? 1 : -1;
  const speed = Math.min(walk, Math.abs(dx) * 8);
  body.vx = body.facing * speed;
  body.x += body.vx * OFFICE_STEP;
  body.mode = "walk";
  body.phase += speed * OFFICE_STEP * 0.0042 / SCALE;
  return false;
}

export function stepOffice(office: Office) {
  office.frame += 1;
  const courier = office.courier;
  const worker = office.worker;
  const geo = office.geo;

  // Courier: wait at the window → carry everything waiting → put it on the pile → back.
  if (courier.job === "wait") {
    const waiting = office.tasks.filter((task) => task.status === "queued").slice(0, 6);
    if (waiting.length) {
      for (const task of waiting) task.status = "carrying";
      courier.load = waiting.map((task) => task.id);
      courier.job = "toDesk";
    } else {
      walkTo(courier, geo.waitX, geo.walk);
      courier.facing = 1;
    }
  } else if (courier.job === "toDesk") {
    if (walkTo(courier, geo.dropX, geo.walk)) {
      courier.job = "drop";
      courier.timer = 0.28;
      courier.facing = 1;
    }
  } else if (courier.job === "drop") {
    courier.timer -= OFFICE_STEP;
    if (courier.timer <= 0) {
      for (const id of courier.load) {
        const task = office.tasks.find((item) => item.id === id);
        if (task?.status === "carrying") {
          task.status = "desk";
          task.shownY = geo.desk.y - 150; // tossed up from the courier's hands, lands on the pile
        }
      }
      courier.load = [];
      office.pileBump = 1;
      crumbs(office, geo.pilesX[0] + geo.sheet.w / 2, geo.desk.y - 10, 4);
      note(office, "deliver");
      courier.job = "back";
    }
  } else if (walkTo(courier, geo.waitX, geo.walk)) {
    courier.job = "wait";
  }
  courier.lookX = courier.x + courier.w / 2 + courier.facing * 300;

  // Worker: stands up to the board while a task is on it.
  const target = office.board.taskId !== null ? 1 : 0;
  worker.stand += Math.sign(target - worker.stand) * Math.min(Math.abs(target - worker.stand), OFFICE_STEP * 4);
  const feet = geo.workerFeet - worker.stand * geo.standRise;
  worker.y = feet - worker.h;
  worker.scrub = Math.max(0, worker.scrub - OFFICE_STEP);
  if (worker.scrub <= 0) worker.reach = null;
  worker.lookX = office.board.taskId !== null ? geo.board.x + geo.board.w / 2 : courier.x;
  worker.facing = 1;
  worker.squashV += (-worker.squash * 190 - worker.squashV * 13) * OFFICE_STEP;
  worker.squash = Math.min(0.45, Math.max(-0.35, worker.squash + worker.squashV * OFFICE_STEP));
  office.board.appear = Math.min(1, office.board.appear + OFFICE_STEP * 2.5);

  // Papers settle onto their place in the pile.
  for (const item of pileLayout(office)) {
    const task = item.task;
    const current = task.shownY ?? item.targetY;
    const next = current + Math.min(Math.max(item.targetY - current, -900 * OFFICE_STEP), 1400 * OFFICE_STEP);
    task.shownY = Math.abs(next - item.targetY) < 0.5 ? item.targetY : next;
  }

  // Balls flying into the bin.
  for (const task of office.tasks) {
    if (task.status !== "flying" || !task.fly) continue;
    task.fly.age += OFFICE_STEP;
    if (task.fly.age >= FLY_TIME) {
      task.status = "thrown";
      office.doneCount += 1;
      office.binShake = 1;
      burst(office, geo.trash.x + geo.trash.w / 2, geo.trash.y - 90, office.words.dunk, 0.85, "#2563eb");
      office.floaters.push({ x: geo.trash.x + geo.trash.w / 2, y: geo.trash.y - 20, text: "+1", age: 0, life: 0.8 });
      note(office, "dunk");
    }
  }
  // Keep the list short: thrown papers are history.
  if (office.tasks.length > 120) office.tasks = office.tasks.filter((task) => task.status !== "thrown");

  office.pileBump = Math.max(0, office.pileBump - OFFICE_STEP * 4);
  office.binShake = Math.max(0, office.binShake - OFFICE_STEP * 3);
  office.bursts = office.bursts.filter((item) => (item.age += OFFICE_STEP) < item.life);
  office.floaters = office.floaters.filter((item) => {
    item.age += OFFICE_STEP;
    item.y -= 90 * OFFICE_STEP;
    return item.age < item.life;
  });
  office.crumbs = office.crumbs.filter((item) => {
    item.age += OFFICE_STEP;
    item.vy += 900 * OFFICE_STEP;
    item.x += item.vx * OFFICE_STEP;
    item.y += item.vy * OFFICE_STEP;
    return item.age < item.life;
  });
}

// ── Saving (the visitor's own list, in the browser) ────────────────────────

export type SavedOffice = { v: 1; tasks: { text: string; done: boolean }[]; doneCount: number };

export function saveOffice(office: Office): SavedOffice {
  return {
    v: 1,
    tasks: office.tasks
      .filter((task) => task.status !== "thrown" && task.status !== "flying")
      .map((task) => ({ text: task.text, done: task.status === "done" })),
    doneCount: office.doneCount + office.tasks.filter((task) => task.status === "flying").length,
  };
}

export function loadOffice(words: OfficeWords, saved: unknown, geo: OfficeGeometry = ROOM): Office {
  const office = createOffice(words, geo);
  const data = saved as Partial<SavedOffice> | null;
  if (data?.v !== 1 || !Array.isArray(data.tasks)) return office;
  for (const item of data.tasks.slice(0, 100)) {
    if (item && typeof item.text === "string") placeTask(office, item.text, item.done === true);
  }
  office.doneCount = typeof data.doneCount === "number" && data.doneCount >= 0 ? Math.floor(data.doneCount) : 0;
  return office;
}

// ── Demo ───────────────────────────────────────────────────────────────────

export const OFFICE_DEMO_DURATION = 20;
export type DemoAction =
  | { at: number; kind: "type"; text: string; until: number }
  | { at: number; kind: "select"; nth: number }
  | { at: number; kind: "wipe"; x: number; y: number }
  | { at: number; kind: "throw"; nth: number };

/** Board points to rub, spread over where the text is written. */
export function rubSpots(count: number, board: OfficeGeometry["board"] = BOARD) {
  return Array.from({ length: count }, (_, i) => ({
    x: board.x + board.w * (0.19 + (i % 3) * 0.31) + ((i * 47) % 40),
    y: board.y + board.h * (0.34 + (Math.floor(i / 3) % 3) * 0.24) + ((i * 29) % 30),
  }));
}

/**
 * Five tasks typed at the window, then two of them worked off and thrown away.
 * Built from the (translated) task texts, because longer texts need more rubs.
 */
export function buildDemo(texts: string[]): DemoAction[] {
  const actions: DemoAction[] = [];
  let at = 0.4;
  texts.forEach((text) => {
    const until = at + 0.75;
    actions.push({ at, kind: "type", text, until });
    at = until + 0.2;
  });
  let time = 7.4;
  for (const nth of [0, 1]) {
    actions.push({ at: time, kind: "select", nth });
    time += 0.6;
    for (const spot of rubSpots(neededRubs(texts[nth]))) {
      actions.push({ at: time, kind: "wipe", x: spot.x, y: spot.y });
      time += 0.3;
    }
    time += 0.7;
    actions.push({ at: time, kind: "throw", nth });
    time += 1.1;
  }
  return actions;
}

const frameAt = (seconds: number) => Math.round(seconds / OFFICE_STEP);

/** Applies the demo actions due on this frame, then steps. */
export function stepDemo(office: Office, actions: DemoAction[]) {
  const frame = office.frame + 1;
  for (const action of actions) {
    const due = frameAt(action.kind === "type" ? action.until : action.at);
    if (due !== frame) continue;
    const ids = office.tasks.map((task) => task.id);
    if (action.kind === "type") addTask(office, action.text);
    if (action.kind === "select" && ids[action.nth] !== undefined) selectTask(office, ids[action.nth]);
    if (action.kind === "wipe") wipeBoard(office, action.x, action.y);
    if (action.kind === "throw" && ids[action.nth] !== undefined) throwTask(office, ids[action.nth]);
  }
  stepOffice(office);
}

export function advanceOfficeDemo(office: Office, actions: DemoAction[], seconds: number) {
  const target = frameAt(seconds);
  while (office.frame < target) stepDemo(office, actions);
}

/** What the demo's reception window shows being typed at `seconds`. */
export function demoTyping(actions: DemoAction[], seconds: number) {
  for (const action of actions) {
    if (action.kind === "type" && seconds >= action.at && seconds < action.until) {
      const chars = [...action.text];
      return chars.slice(0, Math.ceil(((seconds - action.at) / (action.until - action.at - 0.15)) * chars.length)).join("");
    }
  }
  return "";
}

/** Where the demo's pretend pointer is, and whether it's pressing. */
export function demoPointer(office: Office, actions: DemoAction[], seconds: number) {
  const ids = office.tasks.map((task) => task.id);
  const spotOf = (nth: number) => {
    const item = pileLayout(office).find((entry) => entry.task.id === ids[nth]);
    return item ? { x: item.x + SHEET.w * 0.6, y: item.y + 10 } : { x: DESK.x + 120, y: DESK.y - 20 };
  };
  let point: { x: number; y: number } | null = null;
  let press = 0;
  for (const action of actions) {
    if (action.kind === "type") {
      if (seconds >= action.at - 0.2 && seconds < action.until + 0.3) point = { x: 330, y: 700 };
      if (Math.abs(seconds - action.until) < 0.15) press = 1 - Math.abs(seconds - action.until) / 0.15;
      continue;
    }
    if (seconds < action.at - 0.45 || seconds > action.at + 0.35) continue;
    if (action.kind === "select") point = spotOf(action.nth);
    if (action.kind === "wipe") point = { x: action.x + 20, y: action.y + 10 };
    if (action.kind === "throw") {
      const start = spotOf(action.nth);
      const end = { x: TRASH.x + TRASH.w / 2, y: TRASH.y - 40 };
      const t = Math.min(1, Math.max(0, (seconds - (action.at - 0.45)) / 0.45));
      point = { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
    }
    if (Math.abs(seconds - action.at) < 0.12) press = 1 - Math.abs(seconds - action.at) / 0.12;
  }
  return point ? { ...point, press } : null;
}
