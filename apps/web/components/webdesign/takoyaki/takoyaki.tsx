"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { text, type Locale } from "@/lib/i18n";
import { fill } from "@/lib/plans";
import { bigRect, gridFor, nextPlate, PLATE, VIDEOS, type Grid, type Side, type Video } from "./plate-plan";
import styles from "./takoyaki.module.css";

/**
 * 0017 — flip the algorithm. Ten identical balls in an iron plate; each press makes one hop,
 * turn over in the air and land as a window with a video in it. A window can be enlarged
 * without reloading its player (the same iframe grows). When all ten are open a new plate
 * comes; asking for one earlier turns every open window back over first.
 */

const COLORS = ["#ff5a3c", "#ffb800", "#12b886", "#2f7bff", "#ff6fb1", "#8a5cf6", "#00a8c6", "#f2711c", "#5fbf3a", "#e0457b"];
const DROPS = ["#f6c35b", "#5fbf3a", "#f6c35b", "#ff6f8d", "#f6c35b", "#5fbf3a", "#fff0c4", "#ff6f8d"];
const GAP = 14;
const MARGIN = 20;
/** Time to look at the last window before the next plate comes. */
const NEXT_PLATE_MS = 9000;
const FLIP_MS = 860;
const LANDING = 0.72;
const STILL_OPEN = [1, 3, 4, 7, 8];

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Presses down, springs up, turns one and a half times, lands flat and wobbles to rest. */
function flipFrames(from: number, height: number, turns = true): Keyframe[] {
  const up = Math.min(height * 0.62, 190);
  const at = (offset: number, y: number, turn: number, sx: number, sy: number, easing = "ease-out"): Keyframe => ({
    offset, easing, transform: `perspective(1100px) translateY(${y}px) rotateX(${turns ? from + turn : 0}deg) scale(${sx}, ${sy})`,
  });
  return [
    at(0, 0, 0, 1, 1),
    at(0.1, height * 0.07, 0, 1.13, 0.76),
    at(0.26, -up * 0.66, 130, 0.9, 1.14),
    at(0.44, -up, 290, 1.05, 1.05, "ease-in"),
    at(0.62, -up * 0.45, 460, 1, 1.08, "ease-in"),
    at(LANDING, height * 0.05, 540, 1.16, 0.74),
    at(0.82, -height * 0.07, 540, 0.95, 1.08, "ease-in-out"),
    at(0.91, 0, 540, 1.04, 0.95, "ease-in-out"),
    at(1, 0, 540, 1, 1),
  ];
}

const HOP: Keyframe[] = [
  { transform: "none" },
  { transform: "translateY(3%) scale(1.07, .9)", offset: 0.2 },
  { transform: "translateY(-9%) scale(.96, 1.06) rotate(3deg)", offset: 0.5 },
  { transform: "translateY(0) scale(1.05, .93)", offset: 0.75 },
  { transform: "none" },
];

function playerUrl(video: Video, muted: boolean) {
  const query = new URLSearchParams({ autoplay: "1", mute: muted ? "1" : "0", playsinline: "1", rel: "0", enablejsapi: "1", origin: window.location.origin });
  return `https://www.youtube-nocookie.com/embed/${video.id}?${query}`;
}

/** The address is set once: a new one (muted or not) would start the video over. */
function Player({ video, muted, frameRef, onReady }: { video: Video; muted: boolean; frameRef: (frame: HTMLIFrameElement | null) => void; onReady: () => void }) {
  const [src] = useState(() => playerUrl(video, muted));
  return (
    <iframe ref={frameRef} className={styles.player} title={video.title} src={src} onLoad={onReady}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
  );
}

function Dough({ seed }: { seed: number }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={styles.doughArt} style={{ rotate: `${(seed * 67) % 360}deg` }}>
      <circle cx="31" cy="36" r="3.4" fill="#5fa83a" /><circle cx="64" cy="27" r="2.6" fill="#6dbb45" />
      <circle cx="70" cy="58" r="3.2" fill="#5fa83a" /><circle cx="43" cy="72" r="2.8" fill="#6dbb45" />
      <path d="M48 40l9 3M26 57l7 5M58 73l8-4" stroke="#e8566f" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M42 53c5-4 11-3 13 2" stroke="#b4405a" strokeWidth="4.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

type BallProps = {
  index: number; video: Video; side: Side; delay: number; still: boolean; grid: Grid;
  player: boolean; big: boolean; bigStyle?: CSSProperties; labels: Labels;
  onFlip: () => void; onSettled: (side: Side) => void; onLanding: () => void; onBig: (big: boolean) => void; onBack: () => void; onReady: () => void;
  frameRef: (frame: HTMLIFrameElement | null) => void; bodyRef: (body: HTMLDivElement | null) => void;
};
type Labels = { flip: string; enlarge: string; shrink: string; back: string };

function Ball(props: BallProps) {
  const { index, video, side, delay, still, grid, player, big, bigStyle, labels } = props;
  const body = useRef<HTMLDivElement | null>(null);
  const win = useRef<HTMLDivElement | null>(null);
  const core = useRef<HTMLSpanElement | null>(null);
  const handlers = useRef(props);
  useIsoLayoutEffect(() => { handlers.current = props; });
  const flying = side === "up" || side === "down";

  // One flight per change of side. The transform is gone afterwards, so the player sits flat.
  useIsoLayoutEffect(() => {
    if (!flying || !body.current || !win.current || !core.current) return;
    const done = () => handlers.current.onSettled(side === "up" ? "open" : "raw");
    const timing = { duration: calm() ? 1 : FLIP_MS, delay: calm() ? 0 : delay, fill: "both" as const };
    const flight = body.current.animate(flipFrames(side === "up" ? 0 : 180, grid.cellH), timing);
    // Round while it turns, a window once it lies still.
    const round = { borderRadius: "50%", scale: `${Math.min(1, (grid.cellH * 0.9) / (grid.cellW || 1))} .9` };
    const square = { borderRadius: "18px", scale: "1 1" };
    const shape = win.current.animate(side === "up"
      ? [{ ...round, offset: 0 }, { ...round, offset: 0.5 }, { ...square, offset: LANDING }, { ...square, offset: 1 }]
      : [{ ...square, offset: 0 }, { ...square, offset: 0.1 }, { ...round, offset: 0.4 }, { ...round, offset: 1 }], timing);
    // The ball's own roundness: follows the flight without turning, so it's never a thin disc edge-on.
    const core1 = core.current.animate(flipFrames(0, grid.cellH, false), timing);
    const core2 = core.current.animate(side === "up"
      ? [{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.6 }, { opacity: 0, offset: 0.68 }, { opacity: 0, offset: 1 }]
      : [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.12 }, { opacity: 1, offset: 0.24 }, { opacity: 1, offset: 1 }], timing);
    const landing = window.setTimeout(() => handlers.current.onLanding(), timing.delay + timing.duration * LANDING);
    flight.onfinish = done;
    return () => { window.clearTimeout(landing); flight.onfinish = null; [flight, shape, core1, core2].forEach((animation) => animation.cancel()); };
    // The grid is read at take-off; a resize mid-air doesn't restart the flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side]);

  return (
    <div className={styles.cell} data-big={big ? "1" : undefined} data-side={side}>
      <span className={styles.mould} aria-hidden="true" />
      {flying ? (
        <span className={styles.splash} aria-hidden="true" style={{ "--wait": `${delay}ms` } as CSSProperties}>
          {DROPS.map((color, i) => (
            <i key={i} style={{ background: color, "--dx": `${Math.cos((i / DROPS.length) * 6.28 + index) * 96}px`, "--dy": `${-46 - ((i * 37) % 70)}px` } as CSSProperties} />
          ))}
        </span>
      ) : null}
      {flying ? <span ref={core} className={styles.core} aria-hidden="true" /> : null}
      {side === "open" && !still ? <span className={styles.steam} aria-hidden="true"><i /><i /><i /></span> : null}
      <div ref={(node) => { body.current = node; props.bodyRef(node); }} style={big ? bigStyle : undefined}
        className={`${styles.body} ${flying ? styles.flying : ""}`}>
        {side !== "open" ? (
          <button type="button" className={styles.dough} disabled={flying} onClick={props.onFlip} aria-label={labels.flip}
            style={{ "--beat": `${(index * 0.37) % 1.6}s` } as CSSProperties}>
            <Dough seed={index + 1} />
          </button>
        ) : null}
        {side !== "raw" ? (
          <div ref={win} className={styles.window} style={{ "--frame": COLORS[index] } as CSSProperties}>
            <div className={styles.picture}>
              {side === "open" && player ? (
                <Player video={video} muted={!big} frameRef={props.frameRef} onReady={props.onReady} />
              ) : still ? (
                <span className={styles.art}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l12 7-12 7z" fill="currentColor" /></svg></span>
              ) : (
                <button type="button" className={styles.thumb} onClick={() => props.onBig(true)} aria-label={`${labels.enlarge}: ${video.title}`} disabled={flying}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" draggable={false} />
                </button>
              )}
            </div>
            <div className={styles.caption}>
              <p><strong>{video.title}</strong><span>{video.by}</span></p>
              {big ? null : (
                <button type="button" onClick={props.onBack} aria-label={`${labels.back}: ${video.title}`} title={labels.back}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h9a5 5 0 010 10h-3M5 10l4-4M5 10l4 4" /></svg>
                </button>
              )}
              <button type="button" data-size="" onClick={() => props.onBig(!big)} aria-label={`${big ? labels.shrink : labels.enlarge}: ${video.title}`} title={big ? labels.shrink : labels.enlarge}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={big ? "M10 4v6H4M14 20v-6h6M10 10L4 4M14 14l6 6" : "M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"} /></svg>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const allRaw = (): Side[] => Array<Side>(PLATE).fill("raw");

export function Takoyaki({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const app = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const bodies = useRef<(HTMLDivElement | null)[]>([]);
  const frames = useRef<(HTMLIFrameElement | null)[]>([]);
  const deck = useRef<Video[]>(VIDEOS.slice(PLATE));
  const [plate, setPlate] = useState<Video[]>(() => VIDEOS.slice(0, PLATE));
  const [sides, setSides] = useState<Side[]>(() => still ? allRaw().map((side, i) => STILL_OPEN.includes(i) ? "open" : side) : allRaw());
  const [size, setSize] = useState({ w: 0, h: 0, x: 0, y: 0, appW: 0, appH: 0 });
  const [big, setBig] = useState<number | null>(null);
  const [turning, setTurning] = useState(false);
  const [waits, setWaits] = useState<number[]>(() => Array<number>(PLATE).fill(0));
  /** The visitor wants to stay on a finished plate. */
  const [stay, setStay] = useState(false);

  const grid = gridFor(size.w, size.h, GAP);
  const open = sides.filter((side) => side === "open").length;
  const done = open === PLATE && !turning;
  const counting = done && !stay && big === null && !still;

  useIsoLayoutEffect(() => {
    const measure = () => {
      if (!app.current || !board.current) return;
      setSize({
        w: board.current.clientWidth, h: board.current.clientHeight, x: board.current.offsetLeft, y: board.current.offsetTop,
        appW: app.current.clientWidth, appH: app.current.clientHeight,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (app.current) observer.observe(app.current);
    return () => observer.disconnect();
  }, []);

  // The server can't shuffle (its page would differ from the browser's); nothing is showing yet.
  useEffect(() => {
    if (still) return;
    const first = nextPlate([], [], Math.random);
    deck.current = first.rest;
    setPlate(first.plate);
  }, [still]);

  const command = useCallback((index: number, func: string) => {
    frames.current[index]?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "https://www.youtube-nocookie.com");
  }, []);
  /** One picture moves at a time. */
  const current = useRef(-1);
  const pauseOthers = useCallback((index: number) => {
    current.current = index;
    for (let i = 0; i < PLATE; i += 1) if (i !== index) command(i, "pauseVideo");
  }, [command]);

  /** A player that loads after a newer window opened would start by itself: it isn't listening at first, so ask again. */
  const ready = (index: number) => {
    for (const wait of [0, 400, 1000, 2000]) {
      window.setTimeout(() => { if (current.current !== index) command(index, "pauseVideo"); }, wait);
    }
  };

  const hop = useCallback((from: number, strength = 1) => {
    if (calm()) return;
    bodies.current.forEach((body, i) => {
      if (!body || i === from || body.querySelector("iframe")) return;
      const cols = grid.cols;
      const distance = Math.hypot((i % cols) - (from % cols), Math.floor(i / cols) - Math.floor(from / cols));
      if (strength < 1 && distance > 1.5) return;
      body.firstElementChild?.animate(HOP, { duration: 380, delay: distance * 55, easing: "ease-out" });
    });
  }, [grid.cols]);

  const setSide = (index: number, side: Side) => setSides((now) => now.map((old, i) => (i === index ? side : old)));
  const flip = (index: number) => {
    if (turning || sides[index] !== "raw") return;
    setStay(false);
    setWaits((now) => now.map((wait, i) => (i === index ? 0 : wait)));
    setSide(index, "up");
  };
  const back = (index: number) => {
    if (turning || sides[index] !== "open") return;
    setWaits((now) => now.map((wait, i) => (i === index ? 0 : wait)));
    setSide(index, "down");
  };
  const settled = (index: number, side: Side) => {
    setSide(index, side);
    if (side === "open") pauseOthers(index);
  };

  /** New plate: whatever is open turns over, one after the other, then the videos change. */
  const refresh = () => {
    if (turning) return;
    setBig(null);
    setTurning(true);
  };
  useEffect(() => {
    if (!turning || sides.some((side) => side === "up" || side === "down")) return;
    if (sides.includes("open")) {
      let order = 0;
      setWaits(sides.map((side) => (side === "open" ? (order++) * 75 : 0)));
      setSides(sides.map((side) => (side === "open" ? "down" : side)));
      return;
    }
    const next = nextPlate(deck.current, plate, Math.random);
    deck.current = next.rest;
    setPlate(next.plate);
    setStay(false);
    setTurning(false);
    hop(0);
  }, [hop, plate, sides, turning]);

  useEffect(() => {
    if (!counting) return;
    const timer = window.setTimeout(() => setTurning(true), NEXT_PLATE_MS);
    return () => window.clearTimeout(timer);
  }, [counting]);

  // Enlarge: the same window grows out of its place in the plate, so the video keeps playing.
  const rect = bigRect(size.appW, size.appH, Math.min(MARGIN, size.appW * 0.03));
  const placeOf = (index: number) => ({
    x: size.x + (index % grid.cols) * (grid.cellW + GAP),
    y: size.y + Math.floor(index / grid.cols) * (grid.cellH + GAP),
  });
  const bigStyle = (index: number): CSSProperties => {
    const place = placeOf(index);
    return { left: rect.x - place.x, top: rect.y - place.y, width: rect.w, height: rect.h };
  };
  const enlarge = (index: number, on: boolean) => {
    const body = bodies.current[index];
    if (!body || turning) return;
    const place = placeOf(index);
    const small = { left: "0px", top: "0px", width: `${grid.cellW}px`, height: `${grid.cellH}px` };
    const large = { left: `${rect.x - place.x}px`, top: `${rect.y - place.y}px`, width: `${rect.w}px`, height: `${rect.h}px` };
    setBig(on ? index : null);
    if (on) {
      pauseOthers(index);
      command(index, "unMute");
      command(index, "playVideo");
    } else {
      command(index, "mute");
    }
    if (!calm()) body.animate(on ? [small, large] : [large, small], { duration: 420, easing: "cubic-bezier(.3, 1.35, .5, 1)" });
    requestAnimationFrame(() => body.querySelector<HTMLButtonElement>("[data-size]")?.focus({ preventScroll: true }));
  };
  useEffect(() => {
    if (big === null) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") enlarge(big, false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div ref={app} className={styles.app} data-still={still ? "1" : undefined} data-big={big !== null ? "1" : undefined}>
      <div className={styles.bar}>
        <p className={styles.count} aria-live="polite">
          <span className={styles.pips} aria-hidden="true">
            {sides.map((side, i) => <i key={i} style={side === "open" || side === "up" ? { background: COLORS[i] } : undefined} />)}
          </span>
          <span className={styles.status}>{done ? tx("All flipped!", "다 뒤집었어요!") : fill(tx("{n} of {total} flipped", "{total}개 중 {n}개 뒤집음"), { n: open, total: PLATE })}</span>
        </p>
        {counting ? <button type="button" className={styles.quiet} onClick={() => setStay(true)}>{tx("Keep this plate", "이 판 더 보기")}</button> : null}
        <button type="button" className={styles.fresh} onClick={refresh} aria-disabled={turning}>
          {counting ? <span className={styles.timer} style={{ animationDuration: `${NEXT_PLATE_MS}ms` }} aria-hidden="true" /> : null}
          <span>{tx("New plate", "새 판 굽기")}</span>
        </button>
      </div>
      <div ref={board} className={styles.board}
        style={{ gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`, gap: GAP, "--d": `${Math.min(grid.cellW, grid.cellH) * 0.9}px`, visibility: size.w ? "visible" : "hidden" } as CSSProperties}>
        {plate.map((video, i) => (
          <Ball key={i} index={i} video={video} side={sides[i]} delay={waits[i]} still={still} grid={grid}
            player={!still && (grid.plays || big === i)} big={big === i} bigStyle={bigStyle(i)}
            labels={{
              flip: fill(tx("Flip ball {n}", "{n}번 뒤집기"), { n: i + 1 }), enlarge: tx("Enlarge", "크게 보기"),
              shrink: tx("Back to the plate", "판으로 돌아가기"), back: tx("Turn it back", "다시 뒤집기"),
            }}
            onFlip={() => flip(i)} onBack={() => back(i)} onReady={() => ready(i)} onSettled={(side) => settled(i, side)}
            onLanding={() => { if (!turning) hop(i, 0.5); }} onBig={(on) => enlarge(i, on)}
            frameRef={(frame) => { frames.current[i] = frame; }} bodyRef={(body) => { bodies.current[i] = body; }} />
        ))}
      </div>
      {big !== null ? <div className={styles.shade} onClick={() => enlarge(big, false)} aria-hidden="true" /> : null}
    </div>
  );
}
