/**
 * How well you whisk. Real usucha is whisked with quick M/W strokes from the wrist, not circles:
 * a stroke that turns back on itself beats one that just goes round.
 */
export type WhiskState = {
  /** 0..1: how far the bowl is from done. */
  progress: number;
  lastDx: number;
  /** Seconds since the last clearly sideways move. */
  sinceSide: number;
  /** Recent direction reversals per second (decays). */
  rhythm: number;
  /** For the grade: how much of the whisking had a good rhythm. */
  beatWork: number;
  work: number;
};

export const DONE = 1;

export function newWhisk(): WhiskState {
  return { progress: 0, lastDx: 0, sinceSide: 0, rhythm: 0, beatWork: 0, work: 0 };
}

/**
 * One pointer move of (dx, dy) in bowl diameters over dt seconds.
 * Returns how much foam this move should add where the whisk is.
 */
export function whiskMove(state: WhiskState, dx: number, dy: number, dt: number) {
  const step = Math.hypot(dx, dy);
  if (dt <= 0 || step === 0) return 0;
  const speed = step / dt; // bowl diameters per second
  // A reversal of the side-to-side direction is one beat of the W.
  // Only clearly sideways moves count: in a circle the direction turns slowly through vertical.
  const sideways = Math.abs(dx) > step * 0.8;
  // ...and a W turns back sharply, while a circle spends a while going up or down in between.
  if (sideways && state.lastDx !== 0 && state.sinceSide < 0.09 && Math.sign(dx) !== Math.sign(state.lastDx)) state.rhythm += 1;
  if (sideways) {
    state.lastDx = dx;
    state.sinceSide = 0;
  } else {
    state.sinceSide += dt;
  }
  state.rhythm *= Math.pow(0.35, dt);
  const beat = Math.min(1, state.rhythm / 4); // ~4 beats a second is a good brisk whisk
  const brisk = Math.min(1, speed / 2.5);
  const gain = step * brisk * (0.35 + 0.65 * beat);
  state.progress = Math.min(DONE, state.progress + gain * 0.065);
  state.work += step * brisk;
  state.beatWork += step * brisk * beat;
  return gain * 0.9;
}

/** Foam quality shown on the finished bowl. */
export function grade(state: WhiskState): "fine" | "good" | "rough" {
  const share = state.work ? state.beatWork / state.work : 0;
  return share >= 0.55 ? "fine" : share >= 0.3 ? "good" : "rough";
}
