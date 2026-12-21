"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { text, type Locale } from "@/lib/i18n";
import { drawHero } from "../toon/draw";
import type { Hero } from "../toon/physics";
import styles from "./ad-tower.module.css";
import {
  ADS, adAt, BAND_H, BASE_H, BASE_Y, BOTTOM_Y, bandCenterY, CROWN_H, facing, flightAt, litWindows, PANEL_H, PANEL_W, RADIUS,
  RINGS, ringCenterY, SIDES, sideAngle, TOP_Y, yawToFace, type Ad, type AdId,
} from "./tower-plan";

/**
 * 0010 — a round tower wrapped in billboards. CSS 3D: every board is a real link set
 * round a ring with rotateY + translateZ, so it is sharp, clickable and reachable by
 * keyboard. Drag to turn the tower, click a board to go there. Taggy flies round and
 * taps the boards one by one.
 */
type Copy = { title: string; line: string };

const TOWER_W = 2 * RADIUS + 360;
const TOWER_H = BOTTOM_Y - TOP_Y + 260;
const PITCH_MIN = -6;
const PITCH_MAX = 24;
const TAGGY_PX = 180;

const panelStyle = (angle: number, y: number, w: number, h: number): CSSProperties => ({
  width: w,
  height: h,
  marginLeft: -w / 2,
  marginTop: -h / 2,
  transform: `translateY(${y}px) rotateY(${angle}deg) translateZ(${RADIUS}px)`,
});

/** A standing Taggy for drawHero, in "air" pose. */
function flyingHero(): Hero {
  return {
    x: 48, y: 30, w: 84, h: 112, vx: 0, vy: 0, onGround: false, facing: 1, coyote: 0, jumpBuffer: 0, jumpCut: false, airJumps: 0,
    stun: 0, dizzy: 0, squash: 0, squashV: 0, phase: 0, spin: 0, lookX: 300, mode: "air",
  };
}

export function AdTower({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const copy = useMemo<Record<AdId, Copy>>(() => ({
    hosting: { title: tx("Hosting", "호스팅"), line: tx("Put an HTML page online and get a link to share.", "HTML 페이지를 올리면 바로 공유할 링크가 생겨요.") },
    everyday: { title: tx("Everyday Apps", "생활 앱"), line: tx("Notes, Account Book, Health Routine: small tools for every day.", "노트, 가계부, 건강루틴처럼 매일 쓰는 작은 도구들이에요.") },
    notes: { title: tx("Notes", "노트"), line: tx("To-dos and plans in one line.", "할 일과 일정을 한 줄로.") },
    accountbook: { title: tx("Account Book", "가계부"), line: tx("Sort what you spend with tags.", "쓴 돈을 태그로 정리해요.") },
    health: { title: tx("Health Routine", "건강루틴"), line: tx("Tick off today's workout.", "오늘 운동을 체크해요.") },
    labs: { title: tx("Labs", "랩스"), line: tx("Apps and experiments still being tried out.", "아직 시험 중인 앱과 실험들이에요.") },
    webdesign: { title: tx("Web Design Lab", "웹디자인 랩"), line: tx("Web pages that move and play.", "움직이고 놀 수 있는 웹 페이지.") },
    blog: { title: tx("Blog", "블로그"), line: tx("How things get made, and how to use them", "만드는 이야기와 쓰는 방법") },
    request: { title: tx("Request a Website", "웹사이트 개발 의뢰"), line: tx("Tell us what you need, and we'll build the site.", "필요한 사이트를 알려 주시면 만들어 드려요.") },
  }), [tx]);
  const go = tx("Go", "바로가기");
  const hint = tx("Drag to turn the tower · click a board to go", "끌어서 빌딩을 돌리고, 광고판을 누르면 이동해요");
  const findLabel = tx("Find a board", "광고판 찾기");

  const rootRef = useRef<HTMLDivElement>(null);
  const towerRef = useRef<HTMLDivElement>(null);
  const taggyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRefs = useRef(new Map<string, HTMLElement>());
  const adRefs = useRef(new Map<AdId, HTMLElement>());
  const view = useRef({ yaw: -12, pitch: 8, spin: 0, target: null as number | null, idle: 0, seconds: 2.9 });
  const drag = useRef<{ id: number; x: number; y: number; moved: number; captured: boolean; last: number } | null>(null);
  const dragged = useRef(false);
  const hero = useRef<Hero>(flyingHero());
  const [scale, setScale] = useState(0.6);

  // Fit the tower to its box.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fit = () => {
      const width = root.offsetWidth;
      const height = root.offsetHeight;
      // Leave room for the hint above and the board buttons below.
      const room = still ? height : height - (width < 640 ? 120 : 110);
      setScale(Math.max(0.28, Math.min(1.05, width / TOWER_W, room / TOWER_H)));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    return () => observer.disconnect();
  }, [still]);

  /** Writes the camera, the panels' shading and Taggy for the current state. */
  const paint = useCallback(() => {
    const state = view.current;
    if (towerRef.current) towerRef.current.style.transform = `rotateX(${-state.pitch}deg) rotateY(${state.yaw}deg)`;
    for (const [key, el] of panelRefs.current) {
      const angle = Number(key.split(":")[1]);
      const lit = facing(angle, state.yaw);
      el.style.setProperty("--shade", lit > 0 ? (0.6 * (1 - lit)).toFixed(3) : "0.6");
    }
    const flight = flightAt(state.seconds);
    for (const [id, el] of adRefs.current) {
      if (id === flight.touching && flight.tap < 0.7) el.dataset.touched = "true";
      else delete el.dataset.touched;
    }
    const taggy = taggyRef.current;
    if (taggy) {
      // Out along the angle, then turned back to face the viewer.
      const toward = Math.cos(((flight.angle + state.yaw) * Math.PI) / 180);
      const bank = flight.touching ? 0 : toward >= 0 ? 12 : -12;
      taggy.style.transform = `translateY(${flight.y}px) rotateY(${flight.angle}deg) translateZ(${flight.r}px) rotateY(${-flight.angle - state.yaw}deg) rotateX(${state.pitch}deg) rotateZ(${bank}deg)`;
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) {
        const h = hero.current;
        h.facing = flight.touching ? 1 : toward >= 0 ? 1 : -1;
        h.squash = flight.touching ? Math.max(0, Math.sin(Math.min(1, flight.tap * 2.5) * Math.PI)) * 0.18 : 0;
        ctx.clearRect(0, 0, TAGGY_PX, TAGGY_PX);
        drawHero(ctx, h, Math.round(state.seconds * 60), { noShadow: true });
      }
    }
  }, []);

  // The loop: inertia, idle drift, easing to a chosen board, Taggy's clock.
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
          if (state.idle > 4 && !reduced) state.yaw -= 5 * dt;
        }
      }
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paint, still]);

  const turnTo = (ad: Ad) => {
    const state = view.current;
    state.target = yawToFace(ad.side, state.yaw);
    state.spin = 0;
    state.idle = 0;
    if (state.pitch > 14 || state.pitch < 0) state.pitch = 8;
  };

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
    const turn = dx * 0.32;
    state.yaw += turn;
    state.spin = state.spin * 0.6 + (turn / dt) * 0.4;
    if (event.pointerType === "mouse") state.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, state.pitch + dy * 0.12));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    if (performance.now() - current.last > 80) view.current.spin = 0;
    drag.current = null;
  };
  // A drag that ends on a board must not open it.
  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (dragged.current) {
      event.preventDefault();
      event.stopPropagation();
      dragged.current = false;
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const state = view.current;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const ahead = state.target ?? state.yaw;
      state.target = ahead + (event.key === "ArrowLeft" ? 36 : -36);
      state.idle = 0;
    }
  };

  const panels = [];
  for (let side = 0; side < SIDES; side += 1) {
    const angle = sideAngle(side);
    // Crown: one neon letter a side.
    panels.push(
      <div key={`crown-${side}`} ref={(el) => { if (el) panelRefs.current.set(`c${side}:${angle}`, el); }}
        className={`${styles.face} ${styles.crown}`} style={panelStyle(angle, TOP_Y + CROWN_H / 2, PANEL_W, CROWN_H)} aria-hidden="true">
        <span style={{ ["--neon" as string]: ["#22d3ee", "#f472b6", "#facc15", "#4ade80", "#a78bfa"][side % 5] }}>{"#TAGWORKS#"[side]}</span>
      </div>,
    );
    for (let band = 0; band <= RINGS; band += 1) {
      panels.push(
        <div key={`band-${band}-${side}`} ref={(el) => { if (el) panelRefs.current.set(`b${band}-${side}:${angle}`, el); }}
          className={`${styles.face} ${styles.band}`} style={panelStyle(angle, bandCenterY(band), PANEL_W, BAND_H)} aria-hidden="true" />,
      );
    }
    for (let ring = 0; ring < RINGS; ring += 1) {
      const ad = adAt(ring, side);
      const style = panelStyle(angle, ringCenterY(ring), PANEL_W, PANEL_H);
      if (ad) {
        const words = copy[ad.id];
        panels.push(
          <Link key={ad.id} href={ad.href} prefetch={false}
            ref={(el) => { if (el) { panelRefs.current.set(`a-${ad.id}:${angle}`, el); adRefs.current.set(ad.id, el); } }}
            className={`${styles.face} ${styles.ad}`}
            style={{ ...style, ["--accent" as string]: ad.color }}
            tabIndex={still ? -1 : undefined}
            onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) turnTo(ad); }}
            draggable={false}>
            <span className={styles.bulbs} aria-hidden="true" />
            <span className={styles.adMark} aria-hidden="true">{ad.mark}</span>
            <strong className={styles.adTitle}>{words.title}</strong>
            <span className={styles.adLine}>{words.line}</span>
            <span className={styles.adGo}>{go} →</span>
          </Link>,
        );
      } else {
        panels.push(
          <div key={`glass-${ring}-${side}`} ref={(el) => { if (el) panelRefs.current.set(`g${ring}-${side}:${angle}`, el); }}
            className={`${styles.face} ${styles.glass}`}
            style={{ ...style, ["--lit" as string]: litWindows(ring, side) || "none" }} aria-hidden="true" />,
        );
      }
    }
    panels.push(
      <div key={`base-${side}`} ref={(el) => { if (el) panelRefs.current.set(`p${side}:${angle}`, el); }}
        className={`${styles.face} ${styles.base}`} style={panelStyle(angle, BASE_Y, PANEL_W, BASE_H)} aria-hidden="true" />,
    );
  }

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${still ? styles.still : ""}`}
      onPointerDown={still ? undefined : onPointerDown}
      onPointerMove={still ? undefined : onPointerMove}
      onPointerUp={still ? undefined : onPointerUp}
      onPointerCancel={still ? undefined : onPointerUp}
      onClickCapture={still ? undefined : onClickCapture}
      onKeyDown={still ? undefined : onKeyDown}
    >
      <div className={styles.sky} aria-hidden="true">
        <span className={styles.beamA} />
        <span className={styles.beamB} />
        <span className={styles.skylineFar} />
        <span className={styles.skylineNear} />
        <span className={styles.ground} />
      </div>
      <div className={styles.viewport}>
        <div className={styles.scaler} style={{ transform: `translateY(${still ? 0 : -20}px) scale(${scale})` }}>
          <div ref={towerRef} className={styles.tower}>
            <div className={styles.cap} style={{ width: 2 * RADIUS, height: 2 * RADIUS, marginLeft: -RADIUS, marginTop: -RADIUS, transform: `translateY(${TOP_Y}px) rotateX(90deg)` }} aria-hidden="true">
              <span>#</span>
            </div>
            <div className={styles.plaza} style={{ width: 4 * RADIUS, height: 4 * RADIUS, marginLeft: -2 * RADIUS, marginTop: -2 * RADIUS, transform: `translateY(${BOTTOM_Y}px) rotateX(90deg)` }} aria-hidden="true" />
            {panels}
            <div ref={taggyRef} className={styles.taggy} style={{ width: TAGGY_PX, height: TAGGY_PX, marginLeft: -TAGGY_PX / 2, marginTop: -TAGGY_PX / 2 }} aria-hidden="true">
              <svg className={styles.wings} viewBox="0 0 160 60" aria-hidden="true">
                <path d="M78 34 C60 4 22 2 6 14 C22 18 26 26 20 34 C36 30 52 34 78 40 Z" />
                <path d="M82 34 C100 4 138 2 154 14 C138 18 134 26 140 34 C124 30 108 34 82 40 Z" />
              </svg>
              <canvas ref={canvasRef} width={TAGGY_PX} height={TAGGY_PX} />
            </div>
          </div>
        </div>
      </div>

      {still ? null : (
        <>
          <p className={styles.hint} data-ui>{hint}</p>
          <nav className={styles.finder} aria-label={findLabel} data-ui>
            {ADS.map((ad) => (
              <button key={ad.id} type="button" className={styles.chip} style={{ ["--accent" as string]: ad.color }} onClick={() => turnTo(ad)}>
                <span aria-hidden="true">{ad.mark}</span> {copy[ad.id].title}
              </button>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
