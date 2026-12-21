import { seeded } from "../motion";

/**
 * 0010 — the billboard tower. Pure geometry and timing, shared by the page, its
 * gallery still and the tests. Angles are in degrees, lengths in tower pixels
 * (the tower is scaled to fit the window afterwards).
 */
export const SIDES = 10;
export const PANEL_W = 260;
export const PANEL_H = 230;
export const BAND_H = 26;
export const CROWN_H = 84;
export const BASE_H = 70;
/** Radius at which SIDES panels of PANEL_W close into a ring. */
export const RADIUS = PANEL_W / (2 * Math.tan(Math.PI / SIDES));
export const STEP_DEG = 360 / SIDES;
export const RINGS = 3;

export type AdId = "hosting" | "everyday" | "notes" | "accountbook" | "health" | "labs" | "webdesign" | "blog" | "request";
export type Ad = { id: AdId; href: string; color: string; mark: string; ring: number; side: number };

/** Nine boards on three rings, staggered so no two sit one above the other. */
export const ADS: Ad[] = [
  { id: "hosting", href: "/hosting", color: "#2563eb", mark: "</>", ring: 0, side: 0 },
  { id: "everyday", href: "/everyday-apps", color: "#16a34a", mark: "☀", ring: 1, side: 2 },
  { id: "notes", href: "/notes", color: "#0284c7", mark: "✓", ring: 2, side: 4 },
  { id: "accountbook", href: "/accountbook", color: "#d97706", mark: "₩", ring: 0, side: 3 },
  { id: "health", href: "/healthroutine", color: "#db2777", mark: "♥", ring: 1, side: 5 },
  { id: "labs", href: "/labs", color: "#7c3aed", mark: "⚗", ring: 2, side: 7 },
  { id: "webdesign", href: "/webdesign", color: "#ea580c", mark: "✎", ring: 0, side: 6 },
  { id: "blog", href: "/blog", color: "#be185d", mark: "¶", ring: 1, side: 8 },
  { id: "request", href: "/consulting", color: "#0f766e", mark: "✉", ring: 2, side: 1 },
];

/** Top of the tower to the bottom: crown, then band + ring three times, a last band, the base. */
export const TOP_Y = -(CROWN_H + RINGS * (PANEL_H + BAND_H) + BAND_H + BASE_H) / 2;
export const ringCenterY = (ring: number) => TOP_Y + CROWN_H + BAND_H + ring * (PANEL_H + BAND_H) + PANEL_H / 2;
export const bandCenterY = (index: number) => TOP_Y + CROWN_H + index * (PANEL_H + BAND_H) + BAND_H / 2;
export const BASE_Y = TOP_Y + CROWN_H + RINGS * (PANEL_H + BAND_H) + BAND_H + BASE_H / 2;
export const BOTTOM_Y = TOP_Y + CROWN_H + RINGS * (PANEL_H + BAND_H) + BAND_H + BASE_H;

export const sideAngle = (side: number) => side * STEP_DEG;
export const adAt = (ring: number, side: number) => ADS.find((ad) => ad.ring === ring && ad.side === side) ?? null;

/** Lit windows for a glass panel: the same every time for the same panel. */
export function litWindows(ring: number, side: number) {
  const random = seeded(1000 + ring * 37 + side * 11);
  const cells: string[] = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      if (random() < 0.32) cells.push(`linear-gradient(#ffe7a0, #ffc94a) ${8 + col * 52}px ${8 + row * 46}px / 42px 36px no-repeat`);
    }
  }
  return cells.join(", ");
}

/** Yaw that brings a side to the front, the short way round from `from`. */
export function yawToFace(side: number, from: number) {
  const target = -sideAngle(side);
  const turn = ((((target - from) % 360) + 540) % 360) - 180;
  return from + turn;
}

/** How much a side faces the viewer at this yaw: 1 straight on, ≤ 0 turned away. */
export const facing = (angle: number, yaw: number) => Math.cos(((angle + yaw) * Math.PI) / 180);

// Taggy's flight: to each board in turn, a tap, then on to the next.
export const VISIT_ORDER: AdId[] = ["hosting", "accountbook", "everyday", "notes", "health", "webdesign", "labs", "blog", "request"];
export const TRAVEL = 2.6;
export const TAP = 1.1;
export const LOOP = VISIT_ORDER.length * (TRAVEL + TAP);
const OUT = RADIUS + 70;

export type Flight = { angle: number; y: number; r: number; touching: AdId | null; heading: number; tap: number };

const adById = (id: AdId) => ADS.find((ad) => ad.id === id)!;
const smooth = (x: number) => x * x * (3 - 2 * x);

export function flightAt(seconds: number): Flight {
  const t = ((seconds % LOOP) + LOOP) % LOOP;
  const leg = Math.floor(t / (TRAVEL + TAP));
  const into = t - leg * (TRAVEL + TAP);
  const from = adById(VISIT_ORDER[(leg + VISIT_ORDER.length - 1) % VISIT_ORDER.length]);
  const to = adById(VISIT_ORDER[leg]);
  const fromAngle = sideAngle(from.side);
  // Always onward round the tower, never back.
  let toAngle = sideAngle(to.side);
  while (toAngle <= fromAngle + 30) toAngle += 360;
  const fromY = ringCenterY(from.ring);
  const toY = ringCenterY(to.ring);
  if (into < TRAVEL) {
    const k = smooth(into / TRAVEL);
    const arc = Math.sin(k * Math.PI);
    return {
      angle: fromAngle + (toAngle - fromAngle) * k,
      y: fromY + (toY - fromY) * k - arc * 150,
      r: OUT + arc * 170,
      touching: null,
      heading: 1,
      tap: 0,
    };
  }
  const tap = (into - TRAVEL) / TAP;
  return {
    angle: toAngle,
    y: toY + Math.sin(tap * Math.PI * 2) * 6,
    r: OUT - Math.sin(Math.min(1, tap * 2.5) * Math.PI) * 34,
    touching: to.id,
    heading: 1,
    tap,
  };
}
