import { inked, INK, roundRect } from "./draw";
import type { OfficeGeometry } from "./office";

/**
 * 0005 — the office as a layer over the whole page. The worker's corner (board, desk, bin) is
 * a dock fixed at the bottom right; the courier waits at the bottom left and walks across the
 * whole window. Everything is laid out in one coordinate system: the dock's own 820×720
 * units, placed on screen at (x, y) and scaled by `scale`. The rest of the window is just
 * that system continued (the courier's spot on the left is at negative x).
 */
export const DOCK_W = 820;
export const DOCK_H = 720;

export type DockLayout = { x: number; y: number; w: number; h: number; scale: number; geo: OfficeGeometry };

/**
 * @param top        lowest y the dock may reach (under the site header)
 * @param waitScreen screen x where the courier waits (right of the reception form)
 */
export function dockLayout(viewW: number, viewH: number, top: number, waitScreen: number): DockLayout {
  const wanted = Math.min(600, Math.max(330, viewW * 0.36));
  const scale = Math.max(0.3, Math.min(wanted / DOCK_W, (viewH - top - 16) / DOCK_H));
  const w = DOCK_W * scale;
  const h = DOCK_H * scale;
  const x = viewW - w - 12;
  const y = viewH - h - 6;
  const toDock = (screen: number) => (screen - x) / scale;
  return {
    x, y, w, h, scale,
    geo: {
      floor: DOCK_H,
      desk: { x: 20, y: 470, w: 600 },
      board: { x: 60, y: 44, w: 520, h: 286 },
      trash: { x: 652, y: 548, w: 150, h: 172 },
      sheet: { w: 200, h: 32 },
      pilesX: [36, 404],
      pileMax: 9,
      workerX: 320,
      workerFeet: 566,
      standRise: 84,
      // The courier waits right of the reception form and hands over just left of the desk.
      waitX: Math.min(toDock(waitScreen), -140),
      dropX: -40,
      walk: 470,
    },
  };
}

/** The dock's own panel, so the worker's corner reads as one fixed widget over the page. */
export function drawDockPanel(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(8, 8);
  roundRect(ctx, -6, 0, DOCK_W + 6, DOCK_H + 40, 26);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, -6, 0, DOCK_W + 6, DOCK_H + 40, 26);
  inked(ctx, "#fff1d6", 6);
  ctx.fillStyle = "#f6d8a8";
  for (let y = 22; y < DOCK_H - 30; y += 26) {
    for (let x = (y / 26) % 2 ? 10 : 23; x < DOCK_W - 8; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#d9a066";
  ctx.fillRect(0, DOCK_H - 26, DOCK_W - 4, 26);
  ctx.fillStyle = INK;
  ctx.fillRect(0, DOCK_H - 28, DOCK_W - 4, 5);
}
