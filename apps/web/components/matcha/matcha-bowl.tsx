"use client";

import { useCallback, useEffect, useRef, type PointerEvent } from "react";
import { aerate, createFluid, foamLevel, stepFluid, stir, type Fluid } from "./fluid";
import { paintTea } from "./paint";
import { grade, newWhisk, whiskMove, DONE, type WhiskState } from "./whisk";

const GRID = 96;
const PIXELS = 260; // the liquid is painted at 260×260, then drawn smoothly at the bowl's size

export type BowlReport = { progress: number; foam: number; done: boolean; grade: ReturnType<typeof grade> };

type Props = {
  /** Called a few times a second with the whisking so far. */
  onReport: (report: BowlReport) => void;
  /** Bump to pour a fresh bowl. */
  pour: number;
  /** Bump to whisk for a second without a pointer (the keyboard button). */
  burst: number;
  label: string;
  reduced: boolean;
  /** A still frame (no loop, no input). */
  still?: boolean;
};

/**
 * A matcha bowl seen from above. Drag across it to whisk: the tea follows the whisk,
 * quick side-to-side strokes raise fine foam. Until the visitor touches it, it whisks itself.
 */
export function MatchaBowl({ onReport, pour, burst, label, reduced, still = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fluid = useRef<Fluid>(createFluid(GRID));
  const whisk = useRef<WhiskState>(newWhisk());
  const pointer = useRef<{ x: number; y: number; t: number; down: boolean; seen: boolean } | null>(null);
  const touched = useRef(false);
  const tine = useRef({ x: 0.5, y: 0.5, angle: 0 });
  const reportRef = useRef(onReport);
  useEffect(() => {
    reportRef.current = onReport;
  }, [onReport]);
  // Keyboard whisking: each press of the button whisks briskly for a second.
  const burstLeft = useRef(0);
  const burstClock = useRef(0);
  useEffect(() => {
    if (burst > 0) {
      touched.current = true;
      burstLeft.current = 1;
    }
  }, [burst]);

  // A fresh bowl.
  useEffect(() => {
    fluid.current = createFluid(GRID, 7 + pour * 13);
    whisk.current = newWhisk();
    touched.current = false;
    reportRef.current({ progress: 0, foam: 0, done: false, grade: "rough" });
  }, [pour]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const tea = document.createElement("canvas");
    tea.width = PIXELS;
    tea.height = PIXELS;
    const teaContext = tea.getContext("2d")!;
    const image = teaContext.createImageData(PIXELS, PIXELS);
    let frame = 0;
    let last = performance.now();
    let lastReport = 0;
    let demoClock = 0;

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const size = Math.max(1, Math.round(rect.width * dpr));
      if (canvas.width !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const f = fluid.current;

      // The bowl whisks itself until someone takes over.
      if (!touched.current && !reduced && !still) {
        demoClock += dt;
        const x = 0.5 + Math.sin(demoClock * 9) * 0.16;
        const y = 0.5 + Math.sin(demoClock * 0.9) * 0.12;
        const dx = x - tine.current.x;
        const dy = y - tine.current.y;
        stir(f, 1 + x * GRID, 1 + y * GRID, (dx / Math.max(dt, 0.001)) * 0.25, (dy / Math.max(dt, 0.001)) * 0.25, 7, Math.hypot(dx, dy) * 0.4);
        tine.current = { x, y, angle: tine.current.angle + dx * 4 };
      }
      if (burstLeft.current > 0 && dt > 0) {
        burstLeft.current -= dt;
        burstClock.current += dt;
        // A W: sharp side-to-side strokes, five a second, drifting up and down.
        const phase = (burstClock.current * 5) % 2;
        const x = 0.5 + (phase < 1 ? phase - 0.5 : 1.5 - phase) * 0.34;
        const y = 0.5 + Math.sin(burstClock.current * 1.3) * 0.12;
        const dx = x - tine.current.x;
        const dy = y - tine.current.y;
        const before = whisk.current.progress;
        const foam = whiskMove(whisk.current, dx, dy, dt);
        stir(f, 1 + x * GRID, 1 + y * GRID, (dx / dt) * 0.22, (dy / dt) * 0.22, 7, foam);
        aerate(f, (whisk.current.progress - before) * 0.9);
        tine.current = { x, y, angle: tine.current.angle + dx * 6 };
      }
      if (!still) stepFluid(f, dt || 1 / 60);

      paintTea(f, image);
      teaContext.putImageData(image, 0, 0);

      // The bowl: shadow, glazed ceramic, inner wall, then the tea.
      const s = size;
      const c = s / 2;
      context.clearRect(0, 0, s, s);
      context.save();
      context.fillStyle = "rgba(40, 30, 10, 0.22)";
      context.beginPath();
      context.ellipse(c + s * 0.012, c + s * 0.022, s * 0.455, s * 0.455, 0, 0, Math.PI * 2);
      context.filter = `blur(${Math.round(s * 0.012)}px)`;
      context.fill();
      context.restore();
      const glaze = context.createRadialGradient(c - s * 0.12, c - s * 0.14, s * 0.05, c, c, s * 0.47);
      glaze.addColorStop(0, "#5b554c");
      glaze.addColorStop(0.75, "#2f2c28");
      glaze.addColorStop(1, "#1d1b19");
      context.fillStyle = glaze;
      context.beginPath();
      context.arc(c, c, s * 0.46, 0, Math.PI * 2);
      context.fill();
      // Rim highlight.
      context.strokeStyle = "rgba(255, 246, 220, 0.25)";
      context.lineWidth = s * 0.008;
      context.beginPath();
      context.arc(c, c, s * 0.455, Math.PI * 1.05, Math.PI * 1.7);
      context.stroke();
      // Inner wall.
      const wall = context.createRadialGradient(c, c, s * 0.34, c, c, s * 0.42);
      wall.addColorStop(0, "#14120f");
      wall.addColorStop(1, "#3d3832");
      context.fillStyle = wall;
      context.beginPath();
      context.arc(c, c, s * 0.42, 0, Math.PI * 2);
      context.fill();
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      const tr = s * 0.37;
      context.drawImage(tea, c - tr, c - tr, tr * 2, tr * 2);
      // A thin wet line where the tea meets the wall.
      context.strokeStyle = "rgba(220, 235, 170, 0.22)";
      context.lineWidth = s * 0.004;
      context.beginPath();
      context.arc(c, c, tr, Math.PI * 1.1, Math.PI * 1.6);
      context.stroke();

      // The bamboo whisk (chasen), seen from above: a ring of tines.
      const showWhisk = Boolean(pointer.current?.seen) || burstLeft.current > 0 || (!touched.current && !still && !reduced);
      if (showWhisk) {
        const wx = c - tr + tine.current.x * tr * 2;
        const wy = c - tr + tine.current.y * tr * 2;
        const wr = s * 0.055;
        context.save();
        context.translate(wx, wy);
        context.rotate(tine.current.angle);
        context.strokeStyle = "rgba(233, 214, 160, 0.95)";
        context.lineWidth = Math.max(1, s * 0.0025);
        for (let k = 0; k < 40; k++) {
          const a = (k / 40) * Math.PI * 2;
          context.beginPath();
          context.moveTo(Math.cos(a) * wr * 0.25, Math.sin(a) * wr * 0.25);
          context.lineTo(Math.cos(a) * wr, Math.sin(a) * wr);
          context.stroke();
        }
        context.fillStyle = "#c9ad6e";
        context.beginPath();
        context.arc(0, 0, wr * 0.3, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }

      if (now - lastReport > 200) {
        lastReport = now;
        const w = whisk.current;
        reportRef.current({ progress: w.progress, foam: foamLevel(f), done: w.progress >= DONE, grade: grade(w) });
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reduced, still, pour]);

  const toBowl = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    // The tea fills 74% of the canvas, centred.
    const x = ((event.clientX - rect.left) / rect.width - 0.13) / 0.74;
    const y = ((event.clientY - rect.top) / rect.height - 0.13) / 0.74;
    return { x, y };
  }, []);

  const move = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    if (still) return;
    const { x, y } = toBowl(event);
    const now = performance.now();
    const previous = pointer.current;
    const inside = Math.hypot(x - 0.5, y - 0.5) < 0.5;
    if (previous && previous.seen && inside) {
      const dt = Math.max(0.004, (now - previous.t) / 1000);
      const dx = x - previous.x;
      const dy = y - previous.y;
      // Whisking counts while the button is down (or a finger is on the bowl).
      if (previous.down) {
        const before = whisk.current.progress;
        const foam = whiskMove(whisk.current, dx, dy, dt);
        stir(fluid.current, 1 + x * GRID, 1 + y * GRID, (dx / dt) * 0.22, (dy / dt) * 0.22, 7, foam);
        aerate(fluid.current, (whisk.current.progress - before) * 0.9);
      } else {
        // Hovering just drags the surface a little.
        stir(fluid.current, 1 + x * GRID, 1 + y * GRID, (dx / dt) * 0.05, (dy / dt) * 0.05, 5);
      }
      tine.current = { x, y, angle: tine.current.angle + dx * 6 };
    } else if (inside) {
      tine.current = { ...tine.current, x, y };
    }
    pointer.current = { x, y, t: now, down: previous?.down ?? false, seen: inside };
  }, [still, toBowl]);

  const down = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    if (still) return;
    touched.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const { x, y } = toBowl(event);
    pointer.current = { x, y, t: performance.now(), down: true, seen: Math.hypot(x - 0.5, y - 0.5) < 0.5 };
    tine.current = { ...tine.current, x, y };
  }, [still, toBowl]);

  const up = useCallback(() => {
    if (pointer.current) pointer.current = { ...pointer.current, down: false };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      style={{ width: "100%", aspectRatio: "1 / 1", display: "block", touchAction: "none", cursor: still ? "default" : "none" }}
      onPointerMove={move}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => {
        if (pointer.current) pointer.current = { ...pointer.current, down: false, seen: false };
      }}
    />
  );
}
