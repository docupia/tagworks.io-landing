import type { WorkSlug } from "@/lib/works";

/**
 * 0007 — TagWorks OS: a retro desktop where TagWorks apps open as windows. This file is the
 * window manager (open, focus, move, resize, minimise, maximise, close) and the shared to-do
 * list (the same browser storage as 0004 and 0005). Pure functions; the desktop draws them.
 */
export type WorkWindow = `work:${Exclude<WorkSlug, "webdesign">}`;
export type WindowId = "readme" | "todo" | "weather" | "lab" | "trash" | WorkWindow;

export type OsWindow = {
  id: WindowId;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
};

export type Desk = { windows: OsWindow[]; nextZ: number };
export type Area = { w: number; h: number };

/** Height of the taskbar at the bottom of the desktop. */
export const TASKBAR = 48;
export const MIN_W = 260;
export const MIN_H = 180;

const SIZES: Partial<Record<WindowId, { w: number; h: number }>> = {
  readme: { w: 470, h: 360 },
  todo: { w: 400, h: 430 },
  weather: { w: 430, h: 350 },
  lab: { w: 430, h: 420 },
  trash: { w: 340, h: 250 },
};
export const sizeOf = (id: WindowId) => SIZES[id] ?? { w: 470, h: 430 };

export const emptyDesk = (): Desk => ({ windows: [], nextZ: 1 });

/** Keep at least the title bar on the desktop, above the taskbar. */
function clampInto(win: OsWindow, area: Area): OsWindow {
  const w = Math.max(MIN_W, Math.min(win.w, area.w));
  const h = Math.max(MIN_H, Math.min(win.h, area.h - TASKBAR));
  const x = Math.min(Math.max(win.x, 80 - w), Math.max(0, area.w - 80));
  const y = Math.min(Math.max(win.y, 0), Math.max(0, area.h - TASKBAR - 34));
  return { ...win, w, h, x, y };
}

/** The window on top (and not minimised): the one the keyboard and the taskbar treat as active. */
export function activeWindow(desk: Desk) {
  return desk.windows.filter((win) => !win.minimized).sort((a, b) => b.z - a.z)[0]?.id ?? null;
}

export function focusWindow(desk: Desk, id: WindowId): Desk {
  if (!desk.windows.some((win) => win.id === id)) return desk;
  return {
    nextZ: desk.nextZ + 1,
    windows: desk.windows.map((win) => (win.id === id ? { ...win, z: desk.nextZ, minimized: false } : win)),
  };
}

/** Opens a window, or brings it back if it is already open. New ones cascade from the top left. */
export function openWindow(desk: Desk, id: WindowId, area: Area): Desk {
  if (desk.windows.some((win) => win.id === id)) return focusWindow(desk, id);
  const size = sizeOf(id);
  const step = desk.windows.length % 7;
  const win = clampInto({
    id, ...size, x: 150 + step * 38, y: 24 + step * 30, z: desk.nextZ, minimized: false, maximized: false,
  }, area);
  return { nextZ: desk.nextZ + 1, windows: [...desk.windows, win] };
}

export function closeWindow(desk: Desk, id: WindowId): Desk {
  return { ...desk, windows: desk.windows.filter((win) => win.id !== id) };
}

export function moveWindow(desk: Desk, id: WindowId, x: number, y: number, area: Area): Desk {
  return { ...desk, windows: desk.windows.map((win) => (win.id === id ? clampInto({ ...win, x, y }, area) : win)) };
}

export function resizeWindow(desk: Desk, id: WindowId, w: number, h: number, area: Area): Desk {
  return {
    ...desk,
    windows: desk.windows.map((win) => (win.id === id
      ? clampInto({ ...win, w: Math.min(w, area.w - win.x), h: Math.min(h, area.h - TASKBAR - win.y) }, area)
      : win)),
  };
}

export function toggleMinimize(desk: Desk, id: WindowId): Desk {
  const win = desk.windows.find((item) => item.id === id);
  if (!win) return desk;
  if (win.minimized) return focusWindow(desk, id);
  return { ...desk, windows: desk.windows.map((item) => (item.id === id ? { ...item, minimized: true } : item)) };
}

export function toggleMaximize(desk: Desk, id: WindowId): Desk {
  const focused = focusWindow(desk, id);
  return { ...focused, windows: focused.windows.map((win) => (win.id === id ? { ...win, maximized: !win.maximized } : win)) };
}

/** Taskbar button: open → minimise if it's on top, otherwise bring it up. */
export function taskbarClick(desk: Desk, id: WindowId): Desk {
  return activeWindow(desk) === id ? toggleMinimize(desk, id) : focusWindow(desk, id);
}

/** After the desktop changes size, pull every window back in. */
export function fitDesk(desk: Desk, area: Area): Desk {
  return { ...desk, windows: desk.windows.map((win) => clampInto(win, area)) };
}

// ── Saving the desk (which windows, where) ─────────────────────────────────

const WINDOW_IDS: readonly string[] = ["readme", "todo", "weather", "lab", "trash", "work:hosting", "work:notes", "work:bambooecho", "work:accountbook", "work:healthroutine"];
export const isWindowId = (value: unknown): value is WindowId => typeof value === "string" && WINDOW_IDS.includes(value);

export function loadDesk(saved: unknown, area: Area): Desk | null {
  const data = saved as { windows?: unknown } | null;
  if (!data || !Array.isArray(data.windows)) return null;
  const windows = data.windows
    .filter((win): win is OsWindow => Boolean(win) && isWindowId((win as OsWindow).id)
      && ["x", "y", "w", "h", "z"].every((key) => Number.isFinite((win as Record<string, unknown>)[key])))
    .slice(0, WINDOW_IDS.length)
    .map((win) => clampInto({ ...win, minimized: Boolean(win.minimized), maximized: Boolean(win.maximized) }, area));
  return { windows, nextZ: Math.max(1, ...windows.map((win) => win.z + 1)) };
}

// ── The shared to-do list (same storage and format as 0004/0005) ───────────

export type Todo = { tasks: { text: string; done: boolean }[]; doneCount: number };

export function readTodo(saved: unknown): Todo {
  const data = saved as { v?: number; tasks?: unknown; doneCount?: unknown } | null;
  if (data?.v !== 1 || !Array.isArray(data.tasks)) return { tasks: [], doneCount: 0 };
  return {
    tasks: data.tasks
      .filter((task): task is { text: string; done?: boolean } => Boolean(task) && typeof (task as { text?: unknown }).text === "string")
      .slice(0, 100)
      .map((task) => ({ text: task.text, done: task.done === true })),
    doneCount: typeof data.doneCount === "number" && data.doneCount >= 0 ? Math.floor(data.doneCount) : 0,
  };
}

export const writeTodo = (todo: Todo) => ({ v: 1 as const, tasks: todo.tasks, doneCount: todo.doneCount });

export function addTodo(todo: Todo, text: string): Todo {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 60);
  return clean ? { ...todo, tasks: [...todo.tasks, { text: clean, done: false }] } : todo;
}

export function toggleTodo(todo: Todo, index: number): Todo {
  return { ...todo, tasks: todo.tasks.map((task, i) => (i === index ? { ...task, done: !task.done } : task)) };
}

/** Throwing a done task away is what the bin in 0004 counts. */
export function throwTodo(todo: Todo, index: number): Todo {
  if (!todo.tasks[index]?.done) return todo;
  return { tasks: todo.tasks.filter((_, i) => i !== index), doneCount: todo.doneCount + 1 };
}
