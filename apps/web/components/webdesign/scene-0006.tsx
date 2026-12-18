"use client";

import { useEffect, useRef } from "react";
import { FALLBACK_WEATHER } from "@/lib/webdesign-weather";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import { useBeachWords } from "./beach-canvas";
import type { SceneProps } from "./scene-types";
import { coverView, drawBeach } from "./toon/beach";

/** 0006's still for the galleries: the beach on a sunny day (the real page fills the window). */
export function Scene0006({ t, locale }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const words = useBeachWords(locale);
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawBeach(ctx, FALLBACK_WEATHER, t, words, coverView(STAGE_WIDTH, STAGE_HEIGHT), null);
  }, [t, words]);
  return <canvas ref={canvasRef} width={STAGE_WIDTH} height={STAGE_HEIGHT} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}
