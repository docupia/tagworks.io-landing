"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { text, type Locale } from "@/lib/i18n";
import { getWebdesign, type Webdesign } from "@/lib/webdesign";
import { drawHero } from "../toon/draw";
import type { Hero } from "../toon/physics";
import {
  NAV_BAND_H, NAV_BASE_H, NAV_BASE_Y, NAV_BOTTOM, NAV_CROWN_H, NAV_HEIGHT, NAV_PANEL_H, NAV_PANEL_W, NAV_RADIUS, NAV_RINGS,
  NAV_BOARDS, NAV_SIDES, NAV_TOP, navAngle, navBandY, navFacing, navFlightAt, navRingY, navYawToFace,
} from "./nav-plan";
import { litWindows } from "./tower-plan";
import styles from "./tower-nav.module.css";

/**
 * 0013 — the billboard tower as a menu. A tall, thin tower fills the left of the window
 * (never more than a quarter of it); every board is a Web Design Lab experiment. Turn the
 * tower, click a board, and that experiment's sample opens in the frame on the right.
 */
const COLORS = ["#2563eb", "#ea580c", "#16a34a", "#db2777", "#7c3aed", "#0891b2", "#d97706", "#0f766e", "#be123c", "#4f46e5", "#65a30d", "#c026d3"];
const TAGGY_PX = 150;
const SELF = "0013";

const placed = (angle: number, y: number, w: number, h: number): CSSProperties => ({
  width: w,
  height: h,
  marginLeft: -w / 2,
  marginTop: -h / 2,
  transform: `translateY(${y}px) rotateY(${angle}deg) translateZ(${NAV_RADIUS}px)`,
});

function flyingHero(): Hero {
  return {
    x: 33, y: 22, w: 84, h: 112, vx: 0, vy: 0, onGround: false, facing: 1, coyote: 0, jumpBuffer: 0, jumpCut: false, airJumps: 0,
    stun: 0, dizzy: 0, squash: 0, squashV: 0, phase: 0, spin: 0, lookX: 300, mode: "air",
  };
}

const embedUrl = (id: string) => `/webdesign/${id}/embed`;

export function TowerNav({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  // The hand-picked boards (NAV_BOARDS), each in its own window.
  const boards = useMemo(() => NAV_BOARDS.filter((board) => board.id !== SELF && getWebdesign(board.id)), []);
  const items = useMemo(() => boards.map((board) => getWebdesign(board.id)!), [boards]);
  const kindLabel = (item: Webdesign) =>
    item.layout === "desktop" ? tx("Full page", "전체 화면") : item.interactive ? tx("Interactive", "인터랙티브") : tx("Motion", "모션");
  const labels = {
    menu: tx("Web Design Lab", "웹디자인 랩"),
    hint: tx("Drag to turn · click a board", "끌어서 돌리고, 광고판을 눌러요"),
    open: tx("Open full page", "전체 페이지로"),
    previous: tx("Previous", "이전"),
    next: tx("Next", "다음"),
    loading: tx("Loading…", "불러오는 중…"),
    frame: tx("Experiment sample", "실험 샘플"),
  };

  const rootRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const towerRef = useRef<HTMLDivElement>(null);
  const taggyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRefs = useRef(new Map<string, HTMLElement>());
  const boardRefs = useRef(new Map<number, HTMLElement>());
  const view = useRef({ yaw: 18, pitch: 5, spin: 0, target: null as number | null, idle: 0, seconds: 2.6 });
  const drag = useRef<{ id: number; x: number; y: number; moved: number; captured: boolean; last: number } | null>(null);
  const dragged = useRef(false);
  const hero = useRef<Hero>(flyingHero());
  const [scale, setScale] = useState(0.5);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(true);

  const turnTo = useCallback((k: number) => {
    const state = view.current;
    state.target = navYawToFace(boards[k].side, state.yaw);
    state.spin = 0;
    state.idle = 0;
  }, []);

  const choose = useCallback((k: number) => {
    setSelected(k);
    setLoading(true);
    turnTo(k);
    try {
      window.history.replaceState(null, "", `#${items[k].id}`);
    } catch {
      // Some embedded browsers refuse; the frame still changes.
    }
  }, [items, turnTo]);

  // Open on the experiment named in the address (#0007), else the newest; follow it if it changes.
  useEffect(() => {
    if (still) return;
    const fromHash = (first: boolean) => {
      const k = items.findIndex((item) => item.id === window.location.hash.slice(1));
      if (k >= 0) {
        setSelected((current) => {
          if (current !== k) setLoading(true);
          return k;
        });
        if (first) view.current.yaw = navYawToFace(boards[k].side, view.current.yaw);
        else turnTo(k);
      } else if (first) {
        view.current.yaw = navYawToFace(boards[0].side, 0) + 18;
      }
    };
    fromHash(true);
    const onHash = () => fromHash(false);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [items, still, turnTo]);

  // The frame may finish loading before the page is ready to hear about it; check, and never wait forever.
  const frameRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!loading || still) return;
    const done = () => {
      try {
        if (frameRef.current?.contentDocument?.readyState === "complete" && frameRef.current.contentWindow?.location.pathname.endsWith("/embed")) setLoading(false);
      } catch {
        setLoading(false);
      }
    };
    done();
    const poll = window.setInterval(done, 300);
    const giveUp = window.setTimeout(() => setLoading(false), 6000);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(giveUp);
    };
  }, [loading, selected, still]);

  // Fit the tower to its pane: tall and thin, so usually the width decides.
  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    const fit = () => {
      const width = pane.offsetWidth;
      const height = pane.offsetHeight - (still ? 0 : 96);
      setScale(Math.max(0.18, Math.min(1, (width * 0.9) / (2 * NAV_RADIUS + 140), height / (NAV_HEIGHT + 150))));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(pane);
    return () => observer.disconnect();
  }, [still]);

  const paint = useCallback(() => {
    const state = view.current;
    if (towerRef.current) towerRef.current.style.transform = `rotateX(${-state.pitch}deg) rotateY(${state.yaw}deg)`;
    for (const [key, el] of panelRefs.current) {
      const lit = navFacing(Number(key.split(":")[1]), state.yaw);
      el.style.setProperty("--shade", lit > 0 ? (0.62 * (1 - lit)).toFixed(3) : "0.62");
      // Faces round the back can't be seen: drop them, GPU layer and all. Boards stay, for Tab.
      if (!key.startsWith("a")) el.style.display = lit < -0.25 ? "none" : "";
    }
    const flight = navFlightAt(state.seconds, boards);
    for (const [k, el] of boardRefs.current) {
      if (k === flight.touching && flight.tap < 0.7) el.dataset.touched = "true";
      else delete el.dataset.touched;
    }
    const taggy = taggyRef.current;
    if (taggy) {
      const toward = Math.cos(((flight.angle + state.yaw) * Math.PI) / 180);
      const bank = flight.touching !== null ? 0 : toward >= 0 ? 12 : -12;
      taggy.style.transform = `translateY(${flight.y}px) rotateY(${flight.angle}deg) translateZ(${flight.r}px) rotateY(${-flight.angle - state.yaw}deg) rotateX(${state.pitch}deg) rotateZ(${bank}deg)`;
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) {
        const h = hero.current;
        h.facing = flight.touching !== null || toward >= 0 ? 1 : -1;
        h.squash = flight.touching !== null ? Math.max(0, Math.sin(Math.min(1, flight.tap * 2.5) * Math.PI)) * 0.18 : 0;
        ctx.clearRect(0, 0, TAGGY_PX, TAGGY_PX);
        drawHero(ctx, h, Math.round(state.seconds * 60), { noShadow: true });
      }
    }
  }, [boards]);

  useEffect(() => {
    paint();
    if (still) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const state = view.current;
      if (!reduced) state.seconds += dt;
      if (!drag.current) {
        if (state.target !== null) {
          const diff = state.target - state.yaw;
          state.yaw += diff * Math.min(1, dt * 6);
          if (Math.abs(diff) < 0.05) state.target = null;
        } else if (Math.abs(state.spin) > 0.5) {
          state.yaw += state.spin * dt;
          state.spin *= Math.exp(-2.6 * dt);
        } else {
          state.idle += dt;
          if (state.idle > 6 && !reduced) state.yaw -= 4 * dt;
        }
      }
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paint, still]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("[data-ui]")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0, captured: false, last: performance.now() };
    dragged.current = false;
    view.current.target = null;
    view.current.spin = 0;
    view.current.idle = 0;
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    current.x = event.clientX;
    current.y = event.clientY;
    current.moved += Math.abs(dx) + Math.abs(dy);
    if (current.moved > 6 && !current.captured) {
      // Only now: capturing on press would turn a click on a board into a click on the tower.
      current.captured = true;
      dragged.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!current.captured) return;
    const now = performance.now();
    const dt = Math.max(1, now - current.last) / 1000;
    current.last = now;
    const state = view.current;
    const turn = (dx * 0.55) / Math.max(0.3, scale);
    state.yaw += turn * 0.5;
    state.spin = state.spin * 0.6 + ((turn * 0.5) / dt) * 0.4;
    if (event.pointerType === "mouse") state.pitch = Math.min(20, Math.max(-6, state.pitch + dy * 0.12));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    if (performance.now() - current.last > 80) view.current.spin = 0;
    drag.current = null;
  };
  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (dragged.current) {
      event.preventDefault();
      event.stopPropagation();
      dragged.current = false;
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    choose((selected + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length);
  };

  const faces = [];
  for (let side = 0; side < NAV_SIDES; side += 1) {
    const angle = navAngle(side);
    faces.push(
      <div key={`crown-${side}`} ref={(el) => { if (el) panelRefs.current.set(`c${side}:${angle}`, el); }}
        className={`${styles.face} ${styles.crown}`} style={placed(angle, NAV_TOP + NAV_CROWN_H / 2, NAV_PANEL_W, NAV_CROWN_H)} aria-hidden="true">
        <span style={{ ["--neon" as string]: ["#22d3ee", "#f472b6", "#facc15", "#4ade80"][side % 4] }}>{"LAB#WEB#"[side]}</span>
      </div>,
    );
    for (let band = 0; band <= NAV_RINGS; band += 1) {
      faces.push(
        <div key={`band-${band}-${side}`} ref={(el) => { if (el) panelRefs.current.set(`b${band}-${side}:${angle}`, el); }}
          className={`${styles.face} ${styles.band}`} style={placed(angle, navBandY(band), NAV_PANEL_W, NAV_BAND_H)} aria-hidden="true" />,
      );
    }
    faces.push(
      <div key={`base-${side}`} ref={(el) => { if (el) panelRefs.current.set(`p${side}:${angle}`, el); }}
        className={`${styles.face} ${styles.base}`} style={placed(angle, NAV_BASE_Y, NAV_PANEL_W, NAV_BASE_H)} aria-hidden="true" />,
    );
  }
  const boardAt = new Map(boards.map((board, k) => [`${board.ring}:${board.side}`, k]));
  for (let ring = 0; ring < NAV_RINGS; ring += 1) {
    for (let side = 0; side < NAV_SIDES; side += 1) {
      const angle = navAngle(side);
      const style = placed(angle, navRingY(ring), NAV_PANEL_W, NAV_PANEL_H);
      const k = boardAt.get(`${ring}:${side}`);
      if (k === undefined) {
        faces.push(
          <div key={`glass-${ring}-${side}`} ref={(el) => { if (el) panelRefs.current.set(`g${ring}-${side}:${angle}`, el); }}
            className={`${styles.face} ${styles.glass}`} style={{ ...style, ["--lit" as string]: litWindows(ring + 20, side) || "none" }} aria-hidden="true" />,
        );
        continue;
      }
      const item = items[k];
      faces.push(
        <a key={item.id} href={`/webdesign/${item.id}`}
          ref={(el) => { if (el) { panelRefs.current.set(`a${k}:${angle}`, el); boardRefs.current.set(k, el); } }}
          className={`${styles.face} ${styles.board}`}
          style={{ ...style, ["--accent" as string]: COLORS[k % COLORS.length] }}
          data-selected={k === selected ? "true" : undefined}
          aria-current={k === selected ? "page" : undefined}
          tabIndex={still ? -1 : undefined}
          draggable={false}
          onClick={(event) => {
            // A plain click shows it on the right; a click with a modifier opens the full page as usual.
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
            event.preventDefault();
            choose(k);
          }}
          onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) turnTo(k); }}>
          <span className={styles.bulbs} aria-hidden="true" />
          <span className={styles.boardHead}>
            <span className={styles.boardId}>{item.id}</span>
            <span className={styles.boardKind}>{kindLabel(item)}</span>
          </span>
          <strong className={styles.boardTitle}>{tx(...item.title)}</strong>
        </a>,
      );
    }
  }

  const current = items[selected];
  return (
    <div ref={rootRef} className={`${styles.root} ${still ? styles.still : ""}`}>
      {/* One dusk city behind both the tower and the framed page. */}
      <div className={styles.sky} aria-hidden="true">
        <span className={styles.skylineFar} />
        <span className={styles.skylineNear} />
      </div>
      <div
        ref={paneRef}
        className={styles.menu}
        onPointerDown={still ? undefined : onPointerDown}
        onPointerMove={still ? undefined : onPointerMove}
        onPointerUp={still ? undefined : onPointerUp}
        onPointerCancel={still ? undefined : onPointerUp}
        onClickCapture={still ? undefined : onClickCapture}
        onKeyDown={still ? undefined : onKeyDown}
      >
        <p className={styles.menuTitle} data-ui>{labels.menu}</p>
        <nav className={styles.viewport} aria-label={labels.menu}>
          <div className={styles.scaler} style={{ transform: `translateY(${still ? 0 : 6}px) scale(${scale})` }}>
            <div ref={towerRef} className={styles.tower}>
              <div className={styles.cap} style={{ width: 2 * NAV_RADIUS, height: 2 * NAV_RADIUS, marginLeft: -NAV_RADIUS, marginTop: -NAV_RADIUS, transform: `translateY(${NAV_TOP}px) rotateX(90deg)` }} aria-hidden="true" />
              <div className={styles.plaza} style={{ width: 4.4 * NAV_RADIUS, height: 4.4 * NAV_RADIUS, marginLeft: -2.2 * NAV_RADIUS, marginTop: -2.2 * NAV_RADIUS, transform: `translateY(${NAV_BOTTOM}px) rotateX(90deg)` }} aria-hidden="true" />
              {faces}
              <div ref={taggyRef} className={styles.taggy} style={{ width: TAGGY_PX, height: TAGGY_PX, marginLeft: -TAGGY_PX / 2, marginTop: -TAGGY_PX / 2 }} aria-hidden="true">
                <svg className={styles.wings} viewBox="0 0 160 60" aria-hidden="true">
                  <path d="M78 34 C60 4 22 2 6 14 C22 18 26 26 20 34 C36 30 52 34 78 40 Z" />
                  <path d="M82 34 C100 4 138 2 154 14 C138 18 134 26 140 34 C124 30 108 34 82 40 Z" />
                </svg>
                <canvas ref={canvasRef} width={TAGGY_PX} height={TAGGY_PX} />
              </div>
            </div>
          </div>
        </nav>
        {still ? null : <p className={styles.hint} data-ui>{labels.hint}</p>}
      </div>

      <section className={styles.main} aria-label={labels.frame}>
        <div className={styles.window}>
        <header className={styles.bar}>
          <span className={styles.barId} style={{ ["--accent" as string]: COLORS[selected % COLORS.length] }}>{current.id}</span>
          <strong className={styles.barTitle}>{tx(...current.title)}</strong>
          {still ? null : (
            <span className={styles.barActions}>
              <button type="button" onClick={() => choose((selected + items.length - 1) % items.length)} aria-label={labels.previous}>↑</button>
              <button type="button" onClick={() => choose((selected + 1) % items.length)} aria-label={labels.next}>↓</button>
              <a href={`/webdesign/${current.id}`} target="_blank" rel="noopener">{labels.open} ↗</a>
            </span>
          )}
        </header>
        <div className={styles.frameWrap}>
          {still ? (
            <div className={styles.frameStill} aria-hidden="true">
              <span>{current.id}</span>
              <strong>{tx(...current.title)}</strong>
            </div>
          ) : (
            <>
              <iframe key={current.id} ref={frameRef} className={styles.frame} src={embedUrl(current.id)} title={`${current.id} · ${tx(...current.title)}`}
                onLoad={() => setLoading(false)} allow="fullscreen" />
              {loading ? <span className={styles.loading}>{labels.loading}</span> : null}
            </>
          )}
        </div>
        </div>
      </section>
    </div>
  );
}
