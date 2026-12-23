"use client";

import { useEffect, useRef } from "react";

type Props = { lines: string[]; label: string; reduced: boolean; still?: boolean };

/**
 * Big letters that fill with matcha: the level rises, the surface sways,
 * a pale foam line rides on top and the cursor makes the tea slosh where it passes.
 */
export function MatchaTitle({ lines, label, reduced, still = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ x: number; strength: number }>({ x: -1, strength: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const mask = document.createElement("canvas");
    const maskContext = mask.getContext("2d")!;
    let frame = 0;
    const start = performance.now();
    let width = 0;
    let height = 0;
    let fontSize = 0;
    let lineGap = 0;

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = Math.max(1, Math.round(rect.width * dpr));
      height = Math.max(1, Math.round(rect.height * dpr));
      canvas.width = width;
      canvas.height = height;
      mask.width = width;
      mask.height = height;
      // As large as fits: the longest line spans ~94% of the width.
      fontSize = height / (lines.length * 1.02);
      maskContext.font = `900 ${fontSize}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
      const widest = Math.max(...lines.map((line) => maskContext.measureText(line).width));
      fontSize = Math.min(fontSize, (fontSize * width * 0.94) / widest);
      lineGap = fontSize * 0.98;
      maskContext.clearRect(0, 0, width, height);
      maskContext.font = `900 ${fontSize}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
      maskContext.textAlign = "center";
      maskContext.textBaseline = "middle";
      maskContext.fillStyle = "#000";
      const top = height / 2 - ((lines.length - 1) * lineGap) / 2;
      lines.forEach((line, index) => maskContext.fillText(line, width / 2, top + index * lineGap));
    };

    const draw = (now: number) => {
      if (canvas.width !== Math.round(canvas.getBoundingClientRect().width * Math.min(2, window.devicePixelRatio || 1))) layout();
      const t = (now - start) / 1000;
      // The level rises over ~2.6 s, then breathes a little.
      const rise = still || reduced ? 1 : Math.min(1, t / 2.6);
      const eased = 1 - Math.pow(1 - rise, 3);
      const block = lines.length * lineGap;
      const bottom = height / 2 + block / 2;
      const level = bottom - eased * block * 0.94 + Math.sin(t * 0.8) * fontSize * 0.02;
      const p = pointer.current;
      p.strength *= 0.96;
      const surface = (x: number) => {
        let y = level
          + Math.sin(x / width * 9 + t * 1.6) * fontSize * 0.035
          + Math.sin(x / width * 23 - t * 2.3) * fontSize * 0.015;
        if (p.x >= 0) {
          const d = (x - p.x) / (width * 0.12);
          y += Math.exp(-d * d) * Math.sin(d * 3 - t * 9) * fontSize * 0.12 * p.strength;
        }
        return y;
      };
      context.clearRect(0, 0, width, height);
      // Tea body: darker at the bottom, brighter towards the surface.
      const body = context.createLinearGradient(0, level, 0, bottom);
      body.addColorStop(0, "#8fb03a");
      body.addColorStop(0.35, "#6f8f27");
      body.addColorStop(1, "#3c5a14");
      context.fillStyle = body;
      context.beginPath();
      context.moveTo(0, height);
      for (let x = 0; x <= width; x += 6) context.lineTo(x, surface(x));
      context.lineTo(width, height);
      context.closePath();
      context.fill();
      // Slow swirls of thicker powder inside.
      context.save();
      context.clip();
      context.globalAlpha = 0.18;
      for (let k = 0; k < 6; k++) {
        const y = level + ((k + 0.5) / 6) * (bottom - level);
        context.strokeStyle = k % 2 ? "#2f4a0e" : "#b4cf62";
        context.lineWidth = fontSize * 0.06;
        context.beginPath();
        for (let x = -20; x <= width + 20; x += 12) {
          const yy = y + Math.sin(x / width * 5 + t * (0.4 + k * 0.07) + k) * fontSize * 0.08;
          if (x === -20) context.moveTo(x, yy);
          else context.lineTo(x, yy);
        }
        context.stroke();
      }
      // Rising bubbles.
      context.globalAlpha = 0.5;
      context.fillStyle = "#e6efc0";
      for (let k = 0; k < 40; k++) {
        const x = ((k * 137.5) % 100) / 100 * width;
        const span = bottom - level;
        const y = bottom - (((t * (0.08 + (k % 5) * 0.02) + k * 0.173) % 1) * span);
        context.beginPath();
        context.arc(x + Math.sin(t * 2 + k) * 4, y, Math.max(1, fontSize * (0.006 + (k % 3) * 0.003)), 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      // Foam line and a wet highlight on the surface.
      context.globalAlpha = 1;
      context.strokeStyle = "#d9e6a6";
      context.lineWidth = fontSize * 0.045;
      context.beginPath();
      for (let x = 0; x <= width; x += 6) {
        if (x === 0) context.moveTo(x, surface(x));
        else context.lineTo(x, surface(x));
      }
      context.stroke();
      context.strokeStyle = "rgba(255, 255, 240, 0.55)";
      context.lineWidth = fontSize * 0.01;
      context.stroke();
      // Keep only what's inside the letters.
      context.globalCompositeOperation = "destination-in";
      context.drawImage(mask, 0, 0);
      context.globalCompositeOperation = "source-over";
      // Glass outline of the letters, so the empty part still reads.
      context.save();
      context.globalAlpha = 0.9;
      context.font = `900 ${fontSize}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.strokeStyle = "#3c5a14";
      context.lineWidth = Math.max(1.5, fontSize * 0.012);
      const top = height / 2 - ((lines.length - 1) * lineGap) / 2;
      lines.forEach((line, index) => context.strokeText(line, width / 2, top + index * lineGap));
      context.restore();
      if (!still) frame = requestAnimationFrame(draw);
    };
    layout();
    frame = requestAnimationFrame(draw);
    const onResize = () => layout();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [lines, reduced, still]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      style={{ width: "100%", height: "100%", display: "block" }}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        pointer.current = { x: (event.clientX - rect.left) * dpr, strength: Math.min(1, pointer.current.strength + 0.08) };
      }}
    />
  );
}
