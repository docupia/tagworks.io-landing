/**
 * 0013 — the billboard tower as a side menu. The 0010 tower made tall and thin: eight
 * sides, seven floors, two boards a floor, one for each Web Design Lab experiment, newest at
 * the top. Pure geometry and timing for the page and the tests (degrees, tower pixels).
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
export const NAV_SLOTS = NAV_RINGS * 2;

export const NAV_HEIGHT = NAV_CROWN_H + NAV_RINGS * (NAV_PANEL_H + NAV_BAND_H) + NAV_BAND_H + NAV_BASE_H;
export const NAV_TOP = -NAV_HEIGHT / 2;
export const navRingY = (ring: number) => NAV_TOP + NAV_CROWN_H + NAV_BAND_H + ring * (NAV_PANEL_H + NAV_BAND_H) + NAV_PANEL_H / 2;
export const navBandY = (index: number) => NAV_TOP + NAV_CROWN_H + index * (NAV_PANEL_H + NAV_BAND_H) + NAV_BAND_H / 2;
export const NAV_BASE_Y = NAV_TOP + NAV_HEIGHT - NAV_BASE_H / 2;
export const NAV_BOTTOM = NAV_TOP + NAV_HEIGHT;

/**
 * Where the k-th board (0 = newest) hangs: two a floor on opposite sides, each floor
 * turned three sides on from the one above, so the boards wind round the tower.
 */
export function navSlot(k: number) {
  const ring = Math.floor(k / 2);
  const side = ((ring * 3) + (k % 2) * (NAV_SIDES / 2)) % NAV_SIDES;
  return { ring, side };
}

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

/** Taggy at `seconds`, visiting `count` boards in order (slot indices). */
export function navFlightAt(seconds: number, count: number): NavFlight {
  const legs = Math.max(1, count);
  const loop = legs * (NAV_TRAVEL + NAV_TAP);
  const t = ((seconds % loop) + loop) % loop;
  const leg = Math.floor(t / (NAV_TRAVEL + NAV_TAP));
  const into = t - leg * (NAV_TRAVEL + NAV_TAP);
  const from = navSlot((leg + legs - 1) % legs);
  const to = navSlot(leg);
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
