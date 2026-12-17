"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import type { Locale } from "@/lib/i18n";
import { parseStageTime, STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import { Scene0001 } from "./scene-0001";
import styles from "./stage.module.css";

/** Scene for each experiment id. Add a new scene file and one line here. */
const SCENES: Record<string, ComponentType<{ t: number; locale: Locale }>> = {
  "0001": Scene0001,
};

declare global {
  interface Window {
    /** For recorders: seek(seconds) draws that moment and stops the clock. */
    webdesign?: { id: string; duration: number; width: number; height: number; seek: (seconds: number) => void; play: () => void; pause: () => void };
  }
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Plays a web design scene on a clock. `?t=3.5` freezes a moment, `?capture=1` shows
 * the bare 1920×1080 stage full screen without controls (for screen recording).
 */
export function WebdesignStage({ id, duration, poster, locale, labels }: {
  id: string;
  duration: number;
  poster: number;
  locale: Locale;
  labels: { play: string; pause: string; timeline: string };
}) {
  const Scene = SCENES[id];
  const [time, setTime] = useState(poster);
  const [playing, setPlaying] = useState(false);
  const [capture, setCapture] = useState(false);
  const [scale, setScale] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef(poster);

  const seek = useCallback((seconds: number) => {
    const next = Math.min(Math.max(seconds, 0), duration);
    timeRef.current = next;
    setTime(next);
  }, [duration]);

  // Start: query string first, then reduced-motion preference, else play from 0.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const fixed = parseStageTime(query.get("t"), duration);
    setCapture(query.get("capture") === "1");
    if (fixed !== null) {
      seek(fixed);
    } else if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      seek(0);
      setPlaying(true);
    }
    window.webdesign = {
      id, duration, width: STAGE_WIDTH, height: STAGE_HEIGHT,
      seek: (seconds) => { setPlaying(false); seek(seconds); },
      play: () => setPlaying(true),
      pause: () => setPlaying(false),
    };
    return () => { delete window.webdesign; };
  }, [duration, id, seek]);

  // Clock
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = (timeRef.current + (now - last) / 1000) % duration;
      last = now;
      seek(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, playing, seek]);

  // Fit the 1920×1080 stage into its box.
  useIsoLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () => setScale(Math.min(box.clientWidth / STAGE_WIDTH, box.clientHeight / STAGE_HEIGHT));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [capture]);

  if (!Scene) return null;

  return (
    <div className={capture ? styles.capture : styles.player}>
      <div ref={boxRef} className={styles.box}>
        <div className={styles.stage} style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, scale: String(scale), visibility: scale ? "visible" : "hidden" }}
          data-time={time.toFixed(3)} aria-hidden="true">
          <Scene t={time} locale={locale} />
        </div>
      </div>
      {capture ? null : (
        <div className={styles.controls}>
          <button type="button" className={styles.play} onClick={() => setPlaying((value) => !value)} aria-pressed={playing}>
            {playing ? labels.pause : labels.play}
          </button>
          <input className={styles.range} type="range" min={0} max={duration} step={0.01} value={time}
            aria-label={labels.timeline}
            onChange={(event) => { setPlaying(false); seek(Number(event.currentTarget.value)); }} />
          <output className={styles.time}>{time.toFixed(2)} / {duration.toFixed(2)}s</output>
        </div>
      )}
    </div>
  );
}
