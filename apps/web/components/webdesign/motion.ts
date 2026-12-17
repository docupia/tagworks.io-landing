/**
 * Small, deterministic animation helpers for web design scenes.
 * Everything is a pure function of time, so any moment can be drawn on its own.
 */
export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** 0 before `start`, 1 after `end`, linear in between. */
export const progress = (t: number, start: number, end: number) => clamp01((t - start) / (end - start));

export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;
export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
/** Overshoots a little, like a spring with low damping. */
export const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

/** Same sequence of numbers in [0, 1) for the same seed (mulberry32). */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
