/**
 * A small "stable fluids" solver (Jos Stam, 1999) for the matcha bowl, on the CPU.
 * The grid is N×N cells plus a one-cell border; everything outside the round bowl is wall.
 * Fields: velocity (u, v), tea (how dark the matcha is there) and foam (0 = liquid, 1 = fine foam).
 */
export type Fluid = {
  n: number;
  u: Float32Array;
  v: Float32Array;
  tea: Float32Array;
  foam: Float32Array;
  /** 1 inside the bowl, 0 outside. */
  inside: Uint8Array;
  scratch: Float32Array[];
};

export const at = (n: number, x: number, y: number) => x + (n + 2) * y;

export function createFluid(n: number, seed = 7): Fluid {
  const size = (n + 2) * (n + 2);
  const inside = new Uint8Array(size);
  const tea = new Float32Array(size);
  let state = seed >>> 0 || 1;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  // Freshly poured tea is uneven: soft dark clumps of powder in a lighter liquid.
  const clumps = Array.from({ length: 26 }, () => ({ x: random() * n, y: random() * n, r: 2 + random() * n * 0.07, d: 0.3 + random() * 0.5 }));
  const centre = (n + 1) / 2;
  const radius = n / 2 - 0.5;
  for (let y = 1; y <= n; y++) {
    for (let x = 1; x <= n; x++) {
      const i = at(n, x, y);
      if (Math.hypot(x - centre, y - centre) <= radius) inside[i] = 1;
      let dark = 0.35;
      for (const clump of clumps) {
        const d = Math.hypot(x - clump.x, y - clump.y) / clump.r;
        if (d < 1) dark += clump.d * (1 - d * d);
      }
      // Fine streaks of undissolved powder.
      tea[i] = Math.min(1, dark + (random() - 0.5) * 0.12);
    }
  }
  return {
    n,
    u: new Float32Array(size),
    v: new Float32Array(size),
    tea,
    foam: new Float32Array(size),
    inside,
    scratch: [new Float32Array(size), new Float32Array(size), new Float32Array(size), new Float32Array(size)],
  };
}

/** Walls: zero flow outside the bowl; at the edge, `kind` 1/2 reflect u/v, 0 copies the neighbour. */
function bound(f: Fluid, kind: 0 | 1 | 2, field: Float32Array) {
  const { n, inside } = f;
  for (let y = 0; y <= n + 1; y++) {
    for (let x = 0; x <= n + 1; x++) {
      const i = at(n, x, y);
      if (inside[i]) continue;
      field[i] = kind === 0 ? field[at(n, Math.min(n, Math.max(1, x)), Math.min(n, Math.max(1, y)))] : 0;
    }
  }
}

function solve(f: Fluid, kind: 0 | 1 | 2, x: Float32Array, x0: Float32Array, a: number, c: number, rounds: number) {
  const { n } = f;
  const row = n + 2;
  for (let k = 0; k < rounds; k++) {
    for (let y = 1; y <= n; y++) {
      for (let i = 1 + row * y, end = i + n; i < end; i++) {
        x[i] = (x0[i] + a * (x[i - 1] + x[i + 1] + x[i - row] + x[i + row])) / c;
      }
    }
    bound(f, kind, x);
  }
}

function advect(f: Fluid, kind: 0 | 1 | 2, d: Float32Array, d0: Float32Array, u: Float32Array, v: Float32Array, dt: number) {
  const { n } = f;
  const dt0 = dt * n;
  for (let y = 1; y <= n; y++) {
    for (let x = 1; x <= n; x++) {
      const i = at(n, x, y);
      let px = x - dt0 * u[i];
      let py = y - dt0 * v[i];
      px = Math.min(n + 0.5, Math.max(0.5, px));
      py = Math.min(n + 0.5, Math.max(0.5, py));
      const x0 = Math.floor(px);
      const y0 = Math.floor(py);
      const s1 = px - x0;
      const t1 = py - y0;
      d[i] = (1 - s1) * ((1 - t1) * d0[at(n, x0, y0)] + t1 * d0[at(n, x0, y0 + 1)])
        + s1 * ((1 - t1) * d0[at(n, x0 + 1, y0)] + t1 * d0[at(n, x0 + 1, y0 + 1)]);
    }
  }
  bound(f, kind, d);
}

function project(f: Fluid, rounds: number) {
  const { n, u, v } = f;
  const [p, div] = f.scratch;
  const h = 1 / n;
  for (let y = 1; y <= n; y++) {
    for (let x = 1; x <= n; x++) {
      const i = at(n, x, y);
      div[i] = -0.5 * h * (u[i + 1] - u[i - 1] + v[i + n + 2] - v[i - n - 2]);
      p[i] = 0;
    }
  }
  bound(f, 0, div);
  bound(f, 0, p);
  solve(f, 0, p, div, 1, 4, rounds);
  for (let y = 1; y <= n; y++) {
    for (let x = 1; x <= n; x++) {
      const i = at(n, x, y);
      u[i] -= (0.5 * (p[i + 1] - p[i - 1])) / h;
      v[i] -= (0.5 * (p[i + n + 2] - p[i - n - 2])) / h;
    }
  }
  bound(f, 1, u);
  bound(f, 2, v);
}

/** One step: the tea and foam ride the flow, the flow slows a little (tea is a bit thicker than water). */
export function stepFluid(f: Fluid, dt: number, rounds = 12) {
  const [a, b, c] = f.scratch;
  const { u, v } = f;
  // Advect the velocity by itself (copy first: advect reads the old field).
  a.set(u);
  b.set(v);
  advect(f, 1, u, a, a, b, dt);
  advect(f, 2, v, b, a, b, dt);
  project(f, rounds);
  // Drag: matcha is a little viscous, so swirls fade over a few seconds.
  const drag = Math.pow(0.55, dt);
  for (let i = 0; i < u.length; i++) {
    u[i] *= drag;
    v[i] *= drag;
  }
  c.set(f.tea);
  advect(f, 0, f.tea, c, u, v, dt);
  c.set(f.foam);
  advect(f, 0, f.foam, c, u, v, dt);
  // Foam settles slowly when nobody whisks.
  const settle = Math.pow(0.985, dt);
  for (let i = 0; i < f.foam.length; i++) f.foam[i] *= settle;
}

/** Push the tea at (x, y) (grid units) with velocity (dx, dy), in a soft brush of radius r. */
export function stir(f: Fluid, x: number, y: number, dx: number, dy: number, r: number, foam = 0) {
  const { n, inside } = f;
  const x0 = Math.max(1, Math.floor(x - r));
  const x1 = Math.min(n, Math.ceil(x + r));
  const y0 = Math.max(1, Math.floor(y - r));
  const y1 = Math.min(n, Math.ceil(y + r));
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const i = at(n, cx, cy);
      if (!inside[i]) continue;
      const d = Math.hypot(cx - x, cy - y) / r;
      if (d >= 1) continue;
      const w = (1 - d) * (1 - d);
      f.u[i] += dx * w;
      f.v[i] += dy * w;
      if (foam) {
        f.foam[i] = Math.min(1, f.foam[i] + foam * w);
        // Whisking lightens the tea: air goes in and the powder spreads out.
        f.tea[i] += (0.42 - f.tea[i]) * Math.min(1, foam * w * 2);
      }
    }
  }
}

/** Whisking aerates the whole bowl a little, not just under the whisk. */
export function aerate(f: Fluid, amount: number) {
  if (amount <= 0) return;
  for (let i = 0; i < f.foam.length; i++) {
    if (!f.inside[i]) continue;
    f.foam[i] = Math.min(1, f.foam[i] + amount * (1.15 - f.foam[i]));
    f.tea[i] += (0.4 - f.tea[i]) * amount * 0.6;
  }
}

/** Mean foam over the bowl (0..1). */
export function foamLevel(f: Fluid) {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < f.foam.length; i++) {
    if (!f.inside[i]) continue;
    sum += f.foam[i];
    count++;
  }
  return count ? sum / count : 0;
}
