/**
 * 0011 — the TagWorks gallery: a square loop of corridors round a central core, walked
 * Street View style from stop to stop. Pure geometry, shared by the page and the tests.
 *
 * World: x right, y down (CSS), z towards the viewer. The floor is y = EYE below the eye,
 * the ceiling y = CEIL above it. A heading (yaw, degrees) looks along (sin yaw, -cos yaw).
 */
export const SIDE = 3000;
export const S = SIDE / 2;
export const HALF = 400;
export const EYE = 170;
export const CEIL = -450;
export const WALL_H = EYE - CEIL;
export const STOPS_PER_SIDE = 4;
export const STOP_GAP = SIDE / STOPS_PER_SIDE;

export type Vec = { x: number; z: number };
export type HallId = "lobby" | "apps" | "labs" | "making";
export const HALLS: { id: HallId; color: string }[] = [
  { id: "lobby", color: "#2563eb" },
  { id: "apps", color: "#16a34a" },
  { id: "labs", color: "#7c3aed" },
  { id: "making", color: "#ea580c" },
];

const CORNERS: Vec[] = [{ x: -S, z: S }, { x: S, z: S }, { x: S, z: -S }, { x: -S, z: -S }];
const DIRS: Vec[] = [{ x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }, { x: 0, z: 1 }];
/** Towards the core, on the walker's left. */
const left = (side: number): Vec => ({ x: DIRS[side].z, z: -DIRS[side].x });

/** A point on side `side`, `t` along it from its corner, `u` to the left of its centre line. */
export function at(side: number, t: number, u = 0): Vec {
  const c = CORNERS[side];
  const d = DIRS[side];
  const l = left(side);
  return { x: c.x + d.x * t + l.x * u, z: c.z + d.z * t + l.z * u };
}

export const yawOf = (d: Vec) => (Math.atan2(d.x, -d.z) * 180) / Math.PI;
export const lookVector = (yaw: number): Vec => ({ x: Math.sin((yaw * Math.PI) / 180), z: -Math.cos((yaw * Math.PI) / 180) });
/** Signed difference b − a in (−180, 180]. */
export const angleDiff = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

export type Stop = Vec & { index: number; side: number; heading: number };
export const STOPS: Stop[] = Array.from({ length: 4 * STOPS_PER_SIDE }, (_, index) => {
  const side = Math.floor(index / STOPS_PER_SIDE);
  const point = at(side, (index % STOPS_PER_SIDE) * STOP_GAP);
  return { ...point, index, side, heading: yawOf(DIRS[side]) };
});
export const nextStop = (index: number) => (index + 1) % STOPS.length;
export const prevStop = (index: number) => (index + STOPS.length - 1) % STOPS.length;
export const sideOfStop = (index: number) => STOPS[index].side;

/** A flat thing in the world: placed by its centre, turned by yaw (about y) then pitch (about x). */
export type Plane = {
  key: string;
  kind: "wall" | "floor" | "ceiling" | "banner" | "exhibit";
  side: number;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  rotY: number;
  rotX: number;
  /** Corners in world x/z, for culling what's behind the camera. */
  corners: Vec[];
  inner?: boolean;
};

const deg = (rad: number) => (rad * 180) / Math.PI;

/** An upright plane on side `side`, centred at t/u, facing `normal`. */
function upright(key: string, kind: Plane["kind"], side: number, t: number, u: number, y: number, w: number, h: number, normal: Vec, extra: Partial<Plane> = {}): Plane {
  const centre = at(side, t, u);
  const rotY = deg(Math.atan2(normal.x, normal.z));
  const across = { x: Math.cos((rotY * Math.PI) / 180), z: -Math.sin((rotY * Math.PI) / 180) };
  return {
    key, kind, side, ...centre, y, w, h, rotY, rotX: 0,
    corners: [
      { x: centre.x - across.x * w / 2, z: centre.z - across.z * w / 2 },
      { x: centre.x + across.x * w / 2, z: centre.z + across.z * w / 2 },
    ],
    ...extra,
  };
}

/** A level plane (floor or ceiling) over t0…t1 of side `side`, the corridor's full width. */
function level(key: string, kind: "floor" | "ceiling", side: number, t0: number, t1: number): Plane {
  const centre = at(side, (t0 + t1) / 2);
  const d = DIRS[side];
  // Local x along the side.
  const rotY = deg(Math.atan2(-d.z, d.x));
  const corners = [at(side, t0, -HALF), at(side, t0, HALF), at(side, t1, -HALF), at(side, t1, HALF)];
  return { key, kind, side, ...centre, y: kind === "floor" ? EYE : CEIL, w: t1 - t0, h: 2 * HALF, rotY, rotX: kind === "floor" ? 90 : -90, corners };
}

function tiles(t0: number, t1: number, count: number) {
  const size = (t1 - t0) / count;
  return Array.from({ length: count }, (_, i) => [t0 + i * size, t0 + (i + 1) * size] as const);
}

/**
 * Walls and floors of the whole loop, cut into short tiles. Every tile is a GPU layer, so
 * short ones let more of what's out of view be dropped. There's no ceiling plane: a flat
 * ceiling looks the same as the room's own background colour, and costs nothing.
 */
export function architecture(): Plane[] {
  const planes: Plane[] = [];
  for (let side = 0; side < 4; side += 1) {
    const l = left(side);
    const inward = { x: -l.x, z: -l.z };
    // Each side owns its starting corner: floor from −HALF to SIDE − HALF.
    for (const [i, [t0, t1]] of tiles(-HALF, SIDE - HALF, 8).entries()) {
      planes.push(level(`f${side}-${i}`, "floor", side, t0, t1));
    }
    for (const [i, [t0, t1]] of tiles(HALF, SIDE - HALF, 6).entries()) {
      planes.push(upright(`wi${side}-${i}`, "wall", side, (t0 + t1) / 2, HALF, (EYE + CEIL) / 2, t1 - t0, WALL_H, inward, { inner: true }));
    }
    for (const [i, [t0, t1]] of tiles(-HALF, SIDE + HALF, 10).entries()) {
      planes.push(upright(`wo${side}-${i}`, "wall", side, (t0 + t1) / 2, -HALF, (EYE + CEIL) / 2, t1 - t0, WALL_H, l, { inner: false }));
    }
  }
  return planes;
}

// What hangs where.
export type BannerId = "entrance" | "lobby" | "apps" | "labs" | "making" | "exit";
export type ExhibitId =
  | "welcome" | "guide" | "latest"
  | "everyday" | "notes" | "accountbook" | "health"
  | "labs" | "webdesignWall" | "webdesign"
  | "hosting" | "blog" | "request";
export type Exhibit = { id: ExhibitId; side: number; t: number; wall: "in" | "out"; href: string | null; color: string; mark: string; wide?: boolean };

/**
 * Entrance and exit hang across the corridor, far enough ahead to be seen. Each hall's
 * name is on the corner wall that the walker heads towards at the end of the hall before.
 */
export const BANNERS: { id: BannerId; side: number; t: number; corner?: boolean }[] = [
  { id: "entrance", side: 0, t: 1125 },
  { id: "exit", side: 3, t: 1875 },
  { id: "lobby", side: 0, t: 0, corner: true },
  { id: "apps", side: 1, t: 0, corner: true },
  { id: "labs", side: 2, t: 0, corner: true },
  { id: "making", side: 3, t: 0, corner: true },
];

export const EXHIBITS: Exhibit[] = [
  { id: "welcome", side: 0, t: 750, wall: "in", href: "/", color: "#2563eb", mark: "#" },
  { id: "guide", side: 0, t: 1500, wall: "out", href: null, color: "#1b1b1f", mark: "?" },
  { id: "latest", side: 0, t: 2250, wall: "in", href: "/webdesign", color: "#ea580c", mark: "★" },
  { id: "everyday", side: 1, t: 750, wall: "out", href: "/everyday-apps", color: "#16a34a", mark: "☀" },
  { id: "notes", side: 1, t: 750, wall: "in", href: "/notes", color: "#0284c7", mark: "✓" },
  { id: "accountbook", side: 1, t: 1500, wall: "out", href: "/accountbook", color: "#d97706", mark: "₩" },
  { id: "health", side: 1, t: 2250, wall: "in", href: "/healthroutine", color: "#db2777", mark: "♥" },
  { id: "labs", side: 2, t: 750, wall: "in", href: "/labs", color: "#7c3aed", mark: "⚗" },
  { id: "webdesignWall", side: 2, t: 1500, wall: "out", href: "/webdesign", color: "#ea580c", mark: "✎", wide: true },
  { id: "webdesign", side: 2, t: 2250, wall: "in", href: "/webdesign", color: "#ea580c", mark: "✎" },
  { id: "hosting", side: 3, t: 750, wall: "in", href: "/hosting", color: "#2563eb", mark: "</>" },
  { id: "blog", side: 3, t: 1500, wall: "out", href: "/blog", color: "#be185d", mark: "¶" },
  { id: "request", side: 3, t: 2250, wall: "in", href: "/consulting", color: "#0f766e", mark: "✉" },
];

export const EXHIBIT_W = 440;
export const EXHIBIT_H = 320;
export const WIDE_W = 960;
export const WIDE_H = 380;
export const EXHIBIT_Y = -70;

export function exhibitPlane(exhibit: Exhibit): Plane {
  const l = left(exhibit.side);
  const inner = exhibit.wall === "in";
  const normal = inner ? { x: -l.x, z: -l.z } : l;
  const w = exhibit.wide ? WIDE_W : EXHIBIT_W;
  const h = exhibit.wide ? WIDE_H : EXHIBIT_H;
  return upright(`x-${exhibit.id}`, "exhibit", exhibit.side, exhibit.t, inner ? HALF - 3 : -HALF + 3, EXHIBIT_Y, w, h, normal);
}

export function bannerPlane(banner: (typeof BANNERS)[number]): Plane {
  if (banner.corner) {
    // On this hall's outer wall at its corner, facing back down the hall before it.
    return upright(`b-${banner.id}`, "banner", banner.side, banner.t, -HALF + 3, -90, 2 * HALF - 160, 170, left(banner.side));
  }
  const d = DIRS[banner.side];
  return upright(`b-${banner.id}`, "banner", banner.side, banner.t, 0, CEIL + 150, 2 * HALF - 100, 120, { x: -d.x, z: -d.z });
}

/** Where to stand and which way to look to see an exhibit. */
export function viewOf(exhibit: Exhibit) {
  const stop = STOPS.find((item) => item.side === exhibit.side && Math.abs((item.index % STOPS_PER_SIDE) * STOP_GAP - exhibit.t) < 1)!;
  const l = left(exhibit.side);
  const toward = exhibit.wall === "in" ? l : { x: -l.x, z: -l.z };
  return { stop: stop.index, yaw: yawOf(toward) };
}

/** Which side of the loop a point is on (the side whose stretch, corner included, holds it). */
export function sideAt(p: Vec) {
  for (let side = 0; side < 4; side += 1) {
    const c = CORNERS[side];
    const d = DIRS[side];
    const l = left(side);
    const t = (p.x - c.x) * d.x + (p.z - c.z) * d.z;
    const u = (p.x - c.x) * l.x + (p.z - c.z) * l.z;
    if (t >= -HALF - 1 && t < SIDE - HALF && Math.abs(u) <= HALF + 1) return side;
  }
  return 0;
}

/**
 * Whether a plane could be seen from here looking along yaw. Out: the far side of the
 * core, anything wholly behind, and anything wholly outside the view to the left or
 * right (`half`: half the view's width in degrees, with some margin). Every plane left in
 * is a GPU layer, so this is what keeps the gallery's memory down (it shares it with any
 * page that frames it, like 0013).
 */
export function planeVisible(plane: Plane, eye: Vec, yaw: number, side: number, half = 62) {
  if ((plane.side - side + 4) % 4 === 2) return false;
  const look = lookVector(yaw);
  const right = { x: -look.z, z: look.x };
  let ahead = false;
  let low = Infinity;
  let high = -Infinity;
  for (const corner of plane.corners) {
    const dx = corner.x - eye.x;
    const dz = corner.z - eye.z;
    const forward = dx * look.x + dz * look.z;
    if (forward > 10) ahead = true;
    const angle = (Math.atan2(dx * right.x + dz * right.z, forward) * 180) / Math.PI;
    low = Math.min(low, angle);
    high = Math.max(high, angle);
  }
  if (!ahead) return false;
  // Corners all round you (the floor you stand on): in view.
  if (high - low > 180) return true;
  return high > -half && low < half;
}
