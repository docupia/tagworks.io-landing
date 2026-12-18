"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { text } from "@/lib/i18n";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import type { SkyWeather } from "@/lib/webdesign-weather";
import type { SceneProps } from "../scene-types";
import { drawBackground, drawWorld, type Layers } from "./draw";
import { advanceDemo, createWorld, step, STEP, type Input, type World } from "./physics";
import { drawCityTag, drawSky, drawWeatherFront } from "./sky";

/** A live sky (0003): the weather to draw and the line for the city tag. */
export type PlaygroundSky = { weather: SkyWeather; line: string };

/**
 * The comic-book playground (0002, and 0003 with a live sky). The demo replays from the
 * timeline like any scene; the moment the visitor points, clicks or presses a key, the
 * character is theirs.
 */
const JUMP_KEYS = new Set([" ", "ArrowUp", "w", "W"]);
const LEFT_KEYS = new Set(["ArrowLeft", "a", "A"]);
const RIGHT_KEYS = new Set(["ArrowRight", "d", "D"]);

export function ToonPlayground({ t, locale, playing = true, seekCount = 0, onLive, sky }: SceneProps & { sky?: PlaygroundSky }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const words = useMemo(() => ({
    thud: tx("THUD!", "쿵!"), bam: tx("BAM!", "쾅!"), tok: tx("TOK!", "통!"), boing: tx("BOING!", "뿅!"), bonk: tx("BONK!", "퍽!"),
  }), [tx]);
  const chipLabels = useMemo(() => [
    { label: `#${tx("Making", "만들기")}`, color: "#bfdbfe" },
    { label: `#${tx("Thinking", "생각하기")}`, color: "#ddd6fe" },
    { label: `#${tx("Enjoying", "즐기기")}`, color: "#fed7aa" },
    { label: `#${tx("Working", "일하기")}`, color: "#bbf7d0" },
  ], [tx]);
  const hint = tx("Mouse: walk · far away: run · click: jump", "마우스: 걷기 · 멀리: 달리기 · 클릭: 점프");
  const demoBadge = tx("DEMO · point here to play", "데모 · 마우스를 올려 조종");
  const liveBadge = tx("Playing live", "직접 조종 중");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backgroundRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<World | null>(null);
  const liveRef = useRef(false);
  const skyRef = useRef(sky);
  useEffect(() => { skyRef.current = sky; }, [sky]);
  const liveSky = sky !== undefined;
  const seenSeek = useRef(seekCount);
  const [live, setLive] = useState(false);
  const pointer = useRef({ x: null as number | null, y: 540, pressed: false, held: false });
  const keys = useRef(new Set<string>());

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const world = worldRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !world) return;
    if (!backgroundRef.current) {
      const background = document.createElement("canvas");
      background.width = STAGE_WIDTH;
      background.height = STAGE_HEIGHT;
      const backgroundCtx = background.getContext("2d");
      if (backgroundCtx) drawBackground(backgroundCtx, world, { sky: !liveSky });
      backgroundRef.current = background;
    }
    // The sky moves on the world's own clock, so a replayed frame looks the same every time.
    const current = skyRef.current;
    const seconds = world.frame * STEP;
    const layers: Layers = current ? {
      behind: (layer) => drawSky(layer, current.weather, seconds),
      front: (layer) => drawWeatherFront(layer, current.weather, seconds),
      top: (layer) => drawCityTag(layer, current.line),
    } : {};
    drawWorld(ctx, world, backgroundRef.current, { hint, badge: liveRef.current ? liveBadge : demoBadge, live: liveRef.current }, layers);
  }, [demoBadge, hint, liveBadge, liveSky]);

  // New weather: draw it now, even while paused.
  useEffect(() => { paint(); }, [paint, sky?.weather, sky?.line]);

  // Demo: the world is a replay of the script up to `t`.
  useEffect(() => {
    if (seenSeek.current !== seekCount) {
      seenSeek.current = seekCount;
      liveRef.current = false;
      setLive(false);
      worldRef.current = null;
    }
    if (liveRef.current) return;
    let world = worldRef.current;
    if (!world || world.frame > Math.round(t / STEP)) world = createWorld(words, chipLabels);
    worldRef.current = world;
    advanceDemo(world, t);
    paint();
  }, [chipLabels, paint, seekCount, t, words]);

  // A new language: same world, new words.
  useEffect(() => {
    if (!worldRef.current) return;
    worldRef.current.words = words;
    worldRef.current.chipLabels = chipLabels;
    paint();
  }, [chipLabels, paint, words]);

  // Live: real-time steps at a fixed 60 Hz with the visitor's input.
  useEffect(() => {
    if (!live || !playing) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      carry = Math.min(carry + (now - last) / 1000, STEP * 5);
      last = now;
      const world = worldRef.current;
      while (world && carry >= STEP) {
        const held = [...keys.current];
        const keyDir = (held.some((key) => RIGHT_KEYS.has(key)) ? 1 : 0) - (held.some((key) => LEFT_KEYS.has(key)) ? 1 : 0);
        const input: Input = {
          targetX: pointer.current.x,
          cursorY: pointer.current.y,
          jumpPressed: pointer.current.pressed,
          jumpHeld: pointer.current.held,
          keyDir: keyDir as -1 | 0 | 1,
          keyRun: keys.current.has("Shift"),
        };
        pointer.current.pressed = false;
        step(world, input);
        carry -= STEP;
      }
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, paint, playing]);

  const takeOver = useCallback(() => {
    if (liveRef.current) return;
    liveRef.current = true;
    setLive(true);
    onLive?.();
  }, [onLive]);

  const locate = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    pointer.current.x = ((event.clientX - rect.left) / rect.width) * STAGE_WIDTH;
    pointer.current.y = ((event.clientY - rect.top) / rect.height) * STAGE_HEIGHT;
  };

  const onKey = (event: KeyboardEvent<HTMLCanvasElement>, down: boolean) => {
    const key = event.key;
    const known = JUMP_KEYS.has(key) || LEFT_KEYS.has(key) || RIGHT_KEYS.has(key) || key === "Shift";
    if (!known) return;
    event.preventDefault();
    if (down) {
      keys.current.add(key);
      if (JUMP_KEYS.has(key) && !event.repeat) {
        pointer.current.pressed = true;
        pointer.current.held = true;
      }
      if (LEFT_KEYS.has(key) || RIGHT_KEYS.has(key)) pointer.current.x = null;
      takeOver();
    } else {
      keys.current.delete(key);
      if (JUMP_KEYS.has(key)) pointer.current.held = false;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={STAGE_WIDTH}
      height={STAGE_HEIGHT}
      tabIndex={0}
      aria-label={tx(
        "Comic playground. Point to walk or run, click or press Space to jump, arrow keys to move.",
        "만화 놀이터. 마우스로 걷거나 달리고, 클릭이나 스페이스로 점프, 방향키로 이동해요.",
      )}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", touchAction: "pan-y", outline: "none" }}
      onPointerMove={(event) => { locate(event); takeOver(); }}
      onPointerDown={(event) => {
        locate(event);
        event.currentTarget.focus({ preventScroll: true });
        pointer.current.pressed = true;
        pointer.current.held = true;
        takeOver();
      }}
      onPointerUp={() => { pointer.current.held = false; }}
      onPointerCancel={() => { pointer.current.held = false; }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") pointer.current.x = null;
        pointer.current.held = false;
      }}
      onKeyDown={(event) => onKey(event, true)}
      onKeyUp={(event) => onKey(event, false)}
      onBlur={() => { keys.current.clear(); pointer.current.held = false; }}
    />
  );
}
