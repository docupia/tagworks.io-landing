/**
 * 0014 — where each cut is for a reading position `p`. p = 0 is the title; p = k means k
 * cuts have landed. Cut i rises over (i + 0.15 … i + 1], lands, then, as later cuts land
 * on it, drifts up, shrinks, darkens and fades: the last cut is sharp, the one before
 * still clear, the third faint, the fourth gone.
 */
export const STEP_SHARE = 0.72;

const SWAY_X = [-0.9, 0.8, -0.4, 1, -1, 0.5];
const SWAY_Y = [-0.4, 0.5, -0.1, 0.3, -0.6, 0.2];
const TILT = [-1.4, 1.2, -0.6, 1.6, -1.1, 0.8];

export type CutState = { visible: boolean; opacity: number; x: number; y: number; rotate: number; scale: number; dim: number };

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** How visible a landed cut is, `age` cuts after it landed. */
export function fadeFor(age: number) {
  if (age <= 1) return 1;
  if (age <= 2) return 1 - (age - 1) * 0.25;
  if (age <= 3) return 0.75 - (age - 2) * 0.45;
  if (age <= 4) return 0.3 - (age - 3) * 0.3;
  return 0;
}

export function cutState(i: number, p: number, width: number, height: number, reduced = false): CutState {
  const k = i % 6;
  const landX = SWAY_X[k] * Math.min(70, width * 0.06);
  const landY = SWAY_Y[k] * 24;
  const landR = reduced ? 0 : TILT[k];
  const enter = clamp((p - i - 0.15) / 0.85);
  if (enter <= 0) return { visible: false, opacity: 0, x: landX, y: height, rotate: 0, scale: 1, dim: 0 };
  if (enter < 1) {
    const e = easeOut(enter);
    if (reduced) return { visible: true, opacity: e, x: landX, y: landY, rotate: 0, scale: 1, dim: 0 };
    const from = (k % 2 === 0 ? -1 : 1) * 7;
    return {
      visible: true,
      opacity: Math.min(1, 0.25 + enter * 3), // solid early, so the cut beneath never shows through
      x: landX + (1 - e) * from * 6,
      y: landY + (1 - e) * height * 0.8,
      rotate: from + (landR - from) * e,
      scale: 1,
      dim: 0,
    };
  }
  const age = Math.max(0, p - (i + 1));
  const opacity = fadeFor(age);
  return {
    visible: opacity > 0.01,
    opacity,
    x: landX,
    y: landY - (reduced ? 0 : Math.min(age, 4) * height * 0.045),
    rotate: landR,
    scale: reduced ? 1 : 1 - Math.min(age, 4) * 0.045,
    dim: Math.min(0.55, age * 0.22),
  };
}
