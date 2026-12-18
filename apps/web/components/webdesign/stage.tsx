"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { parseStageTime, STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import { useFitScale } from "./fit";
import { SCENES } from "./scenes";
import styles from "./stage.module.css";

declare global {
  interface Window {
    /** For recorders: seek(seconds) draws that moment (of the demo) and stops the clock. */
    webdesign?: { id: string; duration: number; width: number; height: number; seek: (seconds: number) => void; play: () => void; pause: () => void };
  }
}

/**
 * Plays a web design scene on a clock. `?t=3.5` freezes a moment, `?capture=1` shows
 * the bare 1920×1080 stage full screen without controls (for screen recording).
 * Interactive scenes play a demo on the same clock until the visitor takes over ("live");
 * seeking or "Replay demo" goes back to the demo.
 */
export function WebdesignStage({ id, duration, poster, locale, interactive = false, labels }: {
  id: string;
  duration: number;
  poster: number;
  locale: Locale;
  interactive?: boolean;
  labels: { play: string; pause: string; timeline: string; live?: string; replay?: string; fullscreen?: string; exitFullscreen?: string };
}) {
  const Scene = SCENES[id];
  const [time, setTime] = useState(poster);
  const [playing, setPlaying] = useState(false);
  const [capture, setCapture] = useState(false);
  const [live, setLive] = useState(false);
  const [seekCount, setSeekCount] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef(poster);
  const scale = useFitScale(boxRef, [capture, fullscreen]);

  const seek = useCallback((seconds: number) => {
    const next = Math.min(Math.max(seconds, 0), duration);
    timeRef.current = next;
    setTime(next);
  }, [duration]);

  /** A seek by the visitor or a recorder: always back to the (demo) timeline. */
  const seekByUser = useCallback((seconds: number) => {
    setPlaying(false);
    setLive(false);
    setSeekCount((count) => count + 1);
    seek(seconds);
  }, [seek]);

  const goLive = useCallback(() => {
    setLive(true);
    setPlaying(true);
  }, []);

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
      seek: seekByUser,
      play: () => setPlaying(true),
      pause: () => setPlaying(false),
    };
    return () => { delete window.webdesign; };
  }, [duration, id, seek, seekByUser]);

  // Clock (stands still while the visitor plays live)
  useEffect(() => {
    if (!playing || live) return;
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
  }, [duration, live, playing, seek]);

  // Full screen: the browser's own full-screen mode where it exists; elsewhere (iPhone Safari)
  // the player covers the window. Either way the stage is scaled to fit, with no scrolling.
  const enterFullscreen = async () => {
    const player = playerRef.current;
    if (player?.requestFullscreen && document.fullscreenEnabled) {
      try {
        await player.requestFullscreen({ navigationUI: "hide" });
        return;
      } catch {
        // fall through to the window-sized version
      }
    }
    setFullscreen(true);
  };
  const exitFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    setFullscreen(false);
  };
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === playerRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  useEffect(() => {
    if (!fullscreen || document.fullscreenElement) return;
    // Window-sized version: no page scrolling behind it, Esc to leave.
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  if (!Scene) return null;

  return (
    <div ref={playerRef} className={capture ? styles.capture : fullscreen ? styles.fullscreen : styles.player}>
      <div ref={boxRef} className={styles.box}>
        <div className={styles.stage} style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, scale: String(scale), visibility: scale ? "visible" : "hidden" }}
          data-time={time.toFixed(3)} data-live={live ? "1" : undefined} aria-hidden={interactive ? undefined : true}>
          <Scene t={time} locale={locale} playing={playing} seekCount={seekCount} onLive={goLive} />
        </div>
      </div>
      {fullscreen && labels.exitFullscreen ? (
        <button type="button" className={styles.exit} onClick={exitFullscreen} aria-label={labels.exitFullscreen} title={labels.exitFullscreen}>
          ✕
        </button>
      ) : null}
      {capture || fullscreen ? null : (
        <div className={styles.controls}>
          <button type="button" className={styles.play} onClick={() => setPlaying((value) => !value)} aria-pressed={playing}>
            {playing ? labels.pause : labels.play}
          </button>
          {live && labels.replay ? (
            <button type="button" className={styles.replay} onClick={() => { seekByUser(0); setPlaying(true); }}>
              {labels.replay}
            </button>
          ) : null}
          <input className={styles.range} type="range" min={0} max={duration} step={0.01} value={time}
            aria-label={labels.timeline} disabled={live}
            onChange={(event) => seekByUser(Number(event.currentTarget.value))} />
          <output className={styles.time}>{live && labels.live ? labels.live : `${time.toFixed(2)} / ${duration.toFixed(2)}s`}</output>
          {labels.fullscreen ? (
            <button type="button" className={styles.fullscreenButton} onClick={() => void enterFullscreen()}>
              <span aria-hidden="true">⛶</span> {labels.fullscreen}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
