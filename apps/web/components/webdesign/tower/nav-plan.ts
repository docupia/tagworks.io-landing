/**
 * 0013 — the billboard tower as a side menu. The 0010 tower made tall and thin: eight
 * sides, seven floors. Pure geometry and timing for the page and the tests (degrees, tower pixels).
 *
 * The tower's height is fixed: don't add floors. Which experiments hang on it is chosen by hand
 * (NAV_BOARDS); a new experiment goes up only when asked, in a free window (2026-12-23).
 */
export const NAV_SIDES = 8;
export const NAV_PANEL_W = 230;
export const NAV_PANEL_H = 196;
export const NAV_BAND_H = 18;
export const NAV_CROWN_H = 96;
export const NAV_BASE_H = 64;
export const NAV_RINGS = 7;
export const NAV_RADIUS = NAV_PANEL_W / (2 * Math.tan(Math.PI / NAV_SIDES));
export const NAV_STEP = 360 / NAV_SIDES;

export const NAV_HEIGHT = NAV_CROWN_H + NAV_RINGS * (NAV_PANEL_H + NAV_BAND_H) + NAV_BAND_H + NAV_BASE_H;
export const NAV_TOP = -NAV_HEIGHT / 2;
export const navRingY = (ring: number) => NAV_TOP + NAV_CROWN_H + NAV_BAND_H + ring * (NAV_PANEL_H + NAV_BAND_H) + NAV_PANEL_H / 2;
export const navBandY = (index: number) => NAV_TOP + NAV_CROWN_H + index * (NAV_PANEL_H + NAV_BAND_H) + NAV_BAND_H / 2;
export const NAV_BASE_Y = NAV_TOP + NAV_HEIGHT - NAV_BASE_H / 2;
export const NAV_BOTTOM = NAV_TOP + NAV_HEIGHT;

export type NavBoard = { id: string; ring: number; side: number };

/**
 * The boards, in the order Taggy visits them and the arrows step through (newest first).
 * Each one fills a window: `ring` 0 is the top floor, `side` 0..7 goes round the tower.
 * Every other window stays a window. To add one, pick a free ring/side; never add floors.
 */
export const NAV_BOARDS: readonly NavBoard[] = [
  { id: "0015", ring: 0, side: 0 },
  { id: "0014", ring: 0, side: 4 },
  { id: "0012", ring: 1, side: 3 },
  { id: "0011", ring: 1, side: 7 },
  { id: "0010", ring: 2, side: 6 },
  { id: "0009", ring: 2, side: 2 },
  { id: "0008", ring: 3, side: 1 },
  { id: "0007", ring: 3, side: 5 },
  { id: "0006", ring: 4, side: 4 },
  { id: "0005", ring: 4, side: 0 },
  { id: "0004", ring: 5, side: 7 },
  { id: "0003", ring: 5, side: 3 },
  { id: "0002", ring: 6, side: 2 },
  { id: "0001", ring: 6, side: 6 },
];

export const navAngle = (side: number) => side * NAV_STEP;
export const navFacing = (angle: number, yaw: number) => Math.cos(((angle + yaw) * Math.PI) / 180);
export function navYawToFace(side: number, from: number) {
  const target = -navAngle(side);
  return from + (((((target - from) % 360) + 540) % 360) - 180);
}

// Taggy goes down the tower board by board, then flies back up to the top.
export const NAV_TRAVEL = 2.2;
export const NAV_TAP = 1;
const OUT = NAV_RADIUS + 60;
const smooth = (x: number) => x * x * (3 - 2 * x);

export type NavFlight = { angle: number; y: number; r: number; touching: number | null; tap: number };

/** Taggy at `seconds`, visiting the boards at `slots` in order. */
export function navFlightAt(seconds: number, slots: readonly { ring: number; side: number }[]): NavFlight {
  const legs = Math.max(1, slots.length);
  const loop = legs * (NAV_TRAVEL + NAV_TAP);
  const t = ((seconds % loop) + loop) % loop;
  const leg = Math.floor(t / (NAV_TRAVEL + NAV_TAP));
  const into = t - leg * (NAV_TRAVEL + NAV_TAP);
  const from = slots[(leg + legs - 1) % legs] ?? { ring: 0, side: 0 };
  const to = slots[leg] ?? { ring: 0, side: 0 };
  const fromAngle = navAngle(from.side);
  let toAngle = navAngle(to.side);
  while (toAngle <= fromAngle + 20) toAngle += 360;
  const fromY = navRingY(from.ring);
  const toY = navRingY(to.ring);
  if (into < NAV_TRAVEL) {
    const k = smooth(into / NAV_TRAVEL);
    const arc = Math.sin(k * Math.PI);
    return { angle: fromAngle + (toAngle - fromAngle) * k, y: fromY + (toY - fromY) * k - arc * 90, r: OUT + arc * 130, touching: null, tap: 0 };
  }
  const tap = (into - NAV_TRAVEL) / NAV_TAP;
  return { angle: toAngle, y: toY + Math.sin(tap * Math.PI * 2) * 5, r: OUT - Math.sin(Math.min(1, tap * 2.5) * Math.PI) * 30, touching: leg, tap };
}
