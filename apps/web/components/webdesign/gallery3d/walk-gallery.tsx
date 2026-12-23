"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { text, type Locale } from "@/lib/i18n";
import { skipRouteProgress } from "@/lib/route-progress";
import { webdesignsNewestFirst } from "@/lib/webdesign";
import styles from "./walk-gallery.module.css";
import {
  angleDiff, architecture, BANNERS, bannerPlane, EXHIBITS, exhibitPlane, HALF, HALLS, lookVector, nextStop, planeVisible, prevStop,
  S, sideAt, STOPS, viewOf, yawOf, EYE, type BannerId, type Exhibit, type ExhibitId, type Plane,
} from "./gallery-plan";

/**
 * 0011 — the TagWorks gallery, walked like Street View. A square loop of corridors in
 * CSS 3D: the camera stands at one of sixteen stops. Drag to look round; click an arrow
 * on the floor, or ahead, to walk to the next stop; click a picture to walk up to it,
 * and click it again to open its page. The exit leads back to the entrance.
 */
type Cam = { x: number; z: number; yaw: number; pitch: number };
type Move = { from: Cam; to: Cam; start: number; duration: number; stop: number; then?: number };

const placed = (plane: Plane): CSSProperties => ({
  width: plane.w,
  height: plane.h,
  marginLeft: -plane.w / 2,
  marginTop: -plane.h / 2,
  transform: `translate3d(${plane.x}px, ${plane.y}px, ${plane.z}px) rotateY(${plane.rotY}deg) rotateX(${plane.rotX}deg)`,
});
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

export function WalkGallery({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const hallName = useMemo(() => ({
    lobby: tx("Entrance lobby", "입구 로비"),
    apps: tx("Everyday Apps hall", "생활 앱 관"),
    labs: tx("Labs hall", "실험실"),
    making: tx("Making hall", "만들기 관"),
  }), [tx]);
  const banners = useMemo<Record<BannerId, string>>(() => ({
    entrance: tx("ENTRANCE · The TagWorks Gallery", "입구 · TagWorks 전시관"),
    lobby: `← ${tx("Entrance lobby", "입구 로비")}`,
    apps: `← ${tx("Everyday Apps hall", "생활 앱 관")}`,
    labs: `← ${tx("Labs hall", "실험실")}`,
    making: `← ${tx("Making hall", "만들기 관")}`,
    exit: tx("EXIT · back to the entrance →", "출구 · 입구로 이어져요 →"),
  }), [tx]);
  const exhibits = useMemo<Record<ExhibitId, { title: string; line: string }>>(() => ({
    welcome: { title: tx("Welcome to TagWorks", "TagWorks에 어서 오세요"), line: tx("Small tools for everyday life, made one at a time.", "매일 쓰는 작은 도구들을 하나씩 만들어요.") },
    guide: { title: tx("How to look round", "관람 안내"), line: tx("Drag to look around. Click the arrows on the floor to walk, and a picture to go up to it.", "끌어서 둘러보세요. 바닥 화살표를 누르면 걸어가고, 그림을 누르면 그 앞으로 가요.") },
    latest: { title: tx("Newest in the lab", "새로 나온 실험"), line: tx("The latest web design experiment, fresh off the bench.", "방금 나온 웹디자인 실험이에요.") },
    everyday: { title: tx("Everyday Apps", "생활 앱"), line: tx("Notes, Account Book, Health Routine: small tools for every day.", "노트, 가계부, 건강루틴처럼 매일 쓰는 작은 도구들이에요.") },
    notes: { title: tx("Notes", "노트"), line: tx("To-dos and plans in one line.", "할 일과 일정을 한 줄로.") },
    accountbook: { title: tx("Account Book", "가계부"), line: tx("Sort what you spend with tags.", "쓴 돈을 태그로 정리해요.") },
    health: { title: tx("Health Routine", "건강루틴"), line: tx("Tick off today's workout.", "오늘 운동을 체크해요.") },
    labs: { title: tx("Labs", "랩스"), line: tx("Apps and experiments still being tried out.", "아직 시험 중인 앱과 실험들이에요.") },
    webdesignWall: { title: tx("Web Design Lab", "웹디자인 랩"), line: "" },
    webdesign: { title: tx("Web Design Lab", "웹디자인 랩"), line: tx("Web pages that move and play.", "움직이고 놀 수 있는 웹 페이지.") },
    hosting: { title: tx("Hosting", "호스팅"), line: tx("Put an HTML page online and get a link to share.", "HTML 페이지를 올리면 바로 공유할 링크가 생겨요.") },
    blog: { title: tx("Blog", "블로그"), line: tx("How things get made, and how to use them", "만드는 이야기와 쓰는 방법") },
    request: { title: tx("Request a Website", "웹사이트 개발 의뢰"), line: tx("Tell us what you need, and we'll build the site.", "필요한 사이트를 알려 주시면 만들어 드려요.") },
  }), [tx]);
  const labels = {
    go: tx("Go", "바로가기"),
    walkUp: tx("Click to walk up", "누르면 앞으로 가요"),
    hint: tx("Drag to look around · click the floor arrows or ahead to walk", "끌어서 둘러보고, 바닥 화살표나 앞쪽을 누르면 걸어가요"),
    map: tx("Gallery map", "전시관 지도"),
    forward: tx("Walk forward", "앞으로"),
    back: tx("Walk back", "뒤로"),
    stop: tx("Stop", "관람 지점"),
  };
  const wallItems = useMemo(() => webdesignsNewestFirst(), []);
  // The newest experiment other than this gallery itself.
  const latest = wallItems.find((item) => item.id !== "0011") ?? wallItems[0];

  const planes = useMemo(() => architecture(), []);
  const hung = useMemo(() => EXHIBITS.map((exhibit) => ({ exhibit, plane: exhibitPlane(exhibit) })), []);
  const hanging = useMemo(() => BANNERS.map((banner) => ({ banner, plane: bannerPlane(banner) })), []);

  const rootRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const elRefs = useRef(new Map<string, { el: HTMLElement; plane: Plane }>());
  const arrowRefs = useRef<{ forward: HTMLButtonElement | null; back: HTMLButtonElement | null }>({ forward: null, back: null });
  const start = STOPS[0];
  const cam = useRef<Cam>({ x: start.x, z: start.z, yaw: start.heading, pitch: -2 });
  const move = useRef<Move | null>(null);
  const turn = useRef<{ from: number; to: number; start: number } | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; moved: number; captured: boolean } | null>(null);
  const dragged = useRef(false);
  const dirty = useRef(true);
  const [stop, setStop] = useState(0);
  const stopRef = useRef(0);
  const [moving, setMoving] = useState(false);
  const [view, setView] = useState({ x: start.x, z: start.z, yaw: start.heading });
  const [persp, setPersp] = useState(700);
  const perspRef = useRef(700);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fit = () => {
      const p = Math.round(Math.max(root.offsetWidth / 2, root.offsetHeight * 0.55));
      perspRef.current = p;
      setPersp(p);
      dirty.current = true;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  /** Camera, culling and floor arrows for the current state. */
  const paint = useCallback(() => {
    const c = cam.current;
    const world = worldRef.current;
    if (world) world.style.transform = `translateZ(${perspRef.current}px) rotateX(${c.pitch}deg) rotateY(${c.yaw}deg) translate3d(${-c.x}px, 0px, ${-c.z}px)`;
    const side = sideAt(c);
    // Out of view: display none, not just hidden, so the GPU layer goes too.
    const half = Math.min(80, (Math.atan2((rootRef.current?.offsetWidth ?? 1440) / 2, perspRef.current) * 180) / Math.PI + 18);
    for (const { el, plane } of elRefs.current.values()) {
      el.style.display = planeVisible(plane, c, c.yaw, side, half) ? "" : "none";
    }
    // Arrows lie on the floor a step ahead, pointing to the next stop and back to the last.
    const here = STOPS[stopRef.current];
    const place = (el: HTMLButtonElement | null, toIndex: number, distance: number) => {
      if (!el) return;
      const to = STOPS[toIndex];
      const dir = { x: to.x - here.x, z: to.z - here.z };
      const length = Math.hypot(dir.x, dir.z) || 1;
      const unit = { x: dir.x / length, z: dir.z / length };
      const rot = (Math.atan2(-unit.x, -unit.z) * 180) / Math.PI;
      const spot = { x: here.x + unit.x * distance, z: here.z + unit.z * distance };
      el.style.transform = `translate3d(${spot.x}px, ${EYE - 2}px, ${spot.z}px) rotateY(${rot}deg) rotateX(90deg)`;
      // Behind the camera a CSS 3D plane would be thrown across the screen: hide it.
      const look = lookVector(c.yaw);
      const ahead = (spot.x - c.x) * look.x + (spot.z - c.z) * look.z;
      el.style.visibility = ahead > 120 ? "" : "hidden";
    };
    place(arrowRefs.current.forward, nextStop(stopRef.current), 430);
    place(arrowRefs.current.back, prevStop(stopRef.current), 430);
  }, []);

  const finishMove = useCallback((index: number) => {
    stopRef.current = index;
    setStop(index);
    setMoving(false);
  }, []);

  const walkTo = useCallback((index: number, face?: number) => {
    if (move.current) return;
    const c = cam.current;
    const target = STOPS[index];
    const near = index === nextStop(stopRef.current) || index === prevStop(stopRef.current) || index === stopRef.current;
    const forward = index === nextStop(stopRef.current);
    // Walking forward you look where you're going; backing up, you keep looking ahead.
    const yaw = face ?? (forward ? target.heading : c.yaw);
    const to = { x: target.x, z: target.z, yaw: c.yaw + angleDiff(c.yaw, yaw), pitch: c.pitch };
    setMoving(true);
    if (near) {
      move.current = { from: { ...c }, to, start: performance.now(), duration: index === stopRef.current ? 500 : 900, stop: index };
      return;
    }
    // Further than one stop: a quick fade, like Street View's jump.
    // The cover only exists while it's in use: even at opacity 0 it would hold a full-window layer.
    const fade = fadeRef.current;
    if (fade) {
      fade.style.display = "block";
      void fade.offsetWidth;
      fade.style.opacity = "1";
    }
    window.setTimeout(() => {
      Object.assign(cam.current, to);
      dirty.current = true;
      finishMove(index);
      if (fade) {
        fade.style.opacity = "0";
        window.setTimeout(() => { fade.style.display = "none"; }, 300);
      }
    }, 260);
  }, [finishMove]);

  // The loop: moves, turns, painting when something changed.
  useEffect(() => {
    paint();
    if (still) return;
    let frame = 0;
    let lastView = 0;
    const tick = (now: number) => {
      const m = move.current;
      if (m) {
        const k = Math.min(1, (now - m.start) / m.duration);
        const e = ease(k);
        const c = cam.current;
        c.x = m.from.x + (m.to.x - m.from.x) * e;
        c.z = m.from.z + (m.to.z - m.from.z) * e;
        c.yaw = m.from.yaw + (m.to.yaw - m.from.yaw) * e;
        dirty.current = true;
        if (k >= 1) {
          move.current = null;
          finishMove(m.stop);
        }
      }
      const tr = turn.current;
      if (tr) {
        const k = Math.min(1, (now - tr.start) / 450);
        cam.current.yaw = tr.from + (tr.to - tr.from) * ease(k);
        dirty.current = true;
        if (k >= 1) turn.current = null;
      }
      if (dirty.current) {
        dirty.current = false;
        paint();
        if (now - lastView > 80) {
          lastView = now;
          setView({ x: cam.current.x, z: cam.current.z, yaw: cam.current.yaw });
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [finishMove, paint, still]);

  useEffect(() => {
    dirty.current = true;
  }, [persp]);

  const turnBy = (degrees: number) => {
    const c = cam.current;
    turn.current = { from: c.yaw, to: (turn.current?.to ?? c.yaw) + degrees, start: performance.now() };
  };

  /** Click on an exhibit: walk up to it, or, standing in front of it, let the link open. */
  const onExhibitClick = (event: MouseEvent<HTMLElement>, exhibit: Exhibit) => {
    if (dragged.current) return;
    const view = viewOf(exhibit);
    const facingIt = Math.abs(angleDiff(cam.current.yaw, view.yaw)) < 40;
    if (stopRef.current === view.stop && facingIt && !move.current) return;
    event.preventDefault();
    skipRouteProgress(event); // no page loads: we walk to it first
    walkTo(view.stop, view.yaw);
  };

  /** Click on the room itself: ahead walks on, behind walks back, to the side turns that way. */
  const onRoomClick = (event: MouseEvent<HTMLDivElement>) => {
    if (dragged.current || move.current) return;
    if ((event.target as HTMLElement).closest("a, button, [data-ui]")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const clickYaw = cam.current.yaw + (Math.atan2(dx, perspRef.current) * 180) / Math.PI;
    const here = STOPS[stopRef.current];
    const towards = (index: number) => yawOf({ x: STOPS[index].x - here.x, z: STOPS[index].z - here.z });
    if (Math.abs(angleDiff(clickYaw, towards(nextStop(stopRef.current)))) < 50) walkTo(nextStop(stopRef.current));
    else if (Math.abs(angleDiff(clickYaw, towards(prevStop(stopRef.current)))) < 50) walkTo(prevStop(stopRef.current));
    else turnBy(angleDiff(cam.current.yaw, clickYaw));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("[data-ui]")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0, captured: false };
    dragged.current = false;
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
      current.captured = true;
      dragged.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!current.captured || move.current) return;
    turn.current = null;
    // Like Street View: drag the picture, so the view turns the other way.
    const degreesPerPixel = (Math.atan2(1, perspRef.current) * 180) / Math.PI;
    cam.current.yaw -= dx * degreesPerPixel;
    if (event.pointerType === "mouse") cam.current.pitch = Math.max(-22, Math.min(22, cam.current.pitch - dy * degreesPerPixel));
    dirty.current = true;
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === event.pointerId) drag.current = null;
  };
  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (dragged.current) {
      event.preventDefault();
      skipRouteProgress(event);
      event.stopPropagation();
      dragged.current = false;
    }
  };
  const keyRef = useRef<(key: string) => boolean>(() => false);
  keyRef.current = (key: string) => {
    if (key === "ArrowUp" || key === "w" || key === "W") walkTo(nextStop(stopRef.current));
    else if (key === "ArrowDown" || key === "s" || key === "S") walkTo(prevStop(stopRef.current));
    else if (key === "ArrowLeft" || key === "a" || key === "A") turnBy(-45);
    else if (key === "ArrowRight" || key === "d" || key === "D") turnBy(45);
    else return false;
    return true;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (keyRef.current(event.key)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  // While the gallery fills the screen, the keys walk without clicking into it first.
  useEffect(() => {
    if (still) return;
    const onWindowKey = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (target && target !== document.body && !rootRef.current?.contains(target)) return;
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect || rect.top > window.innerHeight * 0.4 || rect.bottom < window.innerHeight * 0.6) return;
      if (keyRef.current(event.key)) event.preventDefault();
    };
    window.addEventListener("keydown", onWindowKey);
    return () => window.removeEventListener("keydown", onWindowKey);
  }, [still]);

  const register = (key: string, plane: Plane) => (el: HTMLElement | null) => {
    if (el) elRefs.current.set(key, { el, plane });
    else elRefs.current.delete(key);
  };

  const side = sideAt(view);
  const hall = HALLS[side];
  const mapScale = 120 / (S + HALF);

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${still ? styles.still : ""}`}
      tabIndex={still ? undefined : 0}
      aria-label={tx(
        "The TagWorks gallery. Drag to look around, arrow keys to walk and turn, Tab to the pictures.",
        "TagWorks 전시관. 끌어서 둘러보고, 방향키로 걷고 돌고, Tab으로 그림을 골라요.",
      )}
      onPointerDown={still ? undefined : onPointerDown}
      onPointerMove={still ? undefined : onPointerMove}
      onPointerUp={still ? undefined : onPointerUp}
      onPointerCancel={still ? undefined : onPointerUp}
      onClickCapture={still ? undefined : onClickCapture}
      onClick={still ? undefined : onRoomClick}
      onKeyDown={still ? undefined : onKeyDown}
    >
      <div className={styles.viewport} style={{ perspective: `${persp}px` }}>
        <div ref={worldRef} className={styles.world}>
          {planes.map((plane) => (
            <div
              key={plane.key}
              ref={register(plane.key, plane)}
              className={`${styles.plane} ${styles[plane.kind]} ${plane.inner ? styles.inner : ""}`}
              style={{ ...placed(plane), ["--hall" as string]: HALLS[plane.side].color }}
              aria-hidden="true"
            />
          ))}
          {hanging.map(({ banner, plane }) => (
            <div key={plane.key} ref={register(plane.key, plane)} className={`${styles.plane} ${styles.banner} ${banner.id === "exit" ? styles.exit : ""} ${banner.corner ? styles.cornerSign : ""}`}
              style={{ ...placed(plane), ["--hall" as string]: HALLS[banner.side].color }}>
              {banners[banner.id]}
            </div>
          ))}
          {hung.map(({ exhibit, plane }) => {
            const words = exhibits[exhibit.id];
            const style = { ...placed(plane), ["--accent" as string]: exhibit.color };
            if (exhibit.wide) {
              return (
                <div key={plane.key} ref={register(plane.key, plane)} className={`${styles.plane} ${styles.exhibit} ${styles.wide}`} style={style}>
                  <strong className={styles.wideTitle}>{words.title}</strong>
                  <div className={styles.wideGrid}>
                    {wallItems.map((item) => (
                      <Link key={item.id} href={`/webdesign/${item.id}`} prefetch={false} className={styles.mini}
                        tabIndex={still ? -1 : undefined} onClick={(event) => onExhibitClick(event, exhibit)} draggable={false}>
                        <b>{item.id}</b>
                        <span>{text(locale, item.title[0], item.title[1])}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            }
            const href = exhibit.id === "latest" ? `/webdesign/${latest.id}` : exhibit.href;
            const body = (
              <>
                <span className={styles.art} aria-hidden="true"><span>{exhibit.mark}</span></span>
                <span className={styles.caption}>
                  <strong>{exhibit.id === "latest" ? `${latest.id} · ${text(locale, latest.title[0], latest.title[1])}` : words.title}</strong>
                  <span>{exhibit.id === "latest" ? words.title : words.line}</span>
                </span>
                {href ? <span className={styles.go}>{stop === viewOf(exhibit).stop ? labels.go : labels.walkUp} →</span> : null}
              </>
            );
            return href ? (
              <Link key={plane.key} ref={register(plane.key, plane)} href={href} prefetch={false} className={`${styles.plane} ${styles.exhibit}`} style={style}
                tabIndex={still ? -1 : undefined} onClick={(event) => onExhibitClick(event, exhibit)}
                onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) { const v = viewOf(exhibit); if (v.stop !== stopRef.current) walkTo(v.stop, v.yaw); else turnBy(angleDiff(cam.current.yaw, v.yaw)); } }}
                draggable={false}>
                {body}
              </Link>
            ) : (
              <div key={plane.key} ref={register(plane.key, plane)} className={`${styles.plane} ${styles.exhibit} ${styles.notice}`} style={style}>{body}</div>
            );
          })}
          {still ? null : (
            <>
              <button type="button" ref={(el) => { arrowRefs.current.forward = el; }} className={`${styles.arrow} ${moving ? styles.hidden : ""}`}
                aria-label={labels.forward} onClick={(event) => { event.stopPropagation(); walkTo(nextStop(stopRef.current)); }}>
                <svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 10 L110 70 L82 70 L82 110 L38 110 L38 70 L10 70 Z" /></svg>
              </button>
              <button type="button" ref={(el) => { arrowRefs.current.back = el; }} className={`${styles.arrow} ${styles.back} ${moving ? styles.hidden : ""}`}
                aria-label={labels.back} onClick={(event) => { event.stopPropagation(); walkTo(prevStop(stopRef.current)); }}>
                <svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 10 L110 70 L82 70 L82 110 L38 110 L38 70 L10 70 Z" /></svg>
              </button>
            </>
          )}
        </div>
      </div>
      <div ref={fadeRef} className={styles.fade} aria-hidden="true" />

      {still ? null : (
        <>
          <p className={styles.place} data-ui style={{ ["--hall" as string]: hall.color }}>
            <b>{hallName[hall.id]}</b>
            <span>{labels.stop} {stop + 1}/{STOPS.length}</span>
          </p>
          <p className={styles.hint} data-ui>{labels.hint}</p>
          <svg className={styles.map} data-ui viewBox="-140 -140 280 280" role="group" aria-label={labels.map}>
            <rect x={-(S + HALF) * mapScale} y={-(S + HALF) * mapScale} width={2 * (S + HALF) * mapScale} height={2 * (S + HALF) * mapScale} rx="8" className={styles.mapFloor} />
            <rect x={-(S - HALF) * mapScale} y={-(S - HALF) * mapScale} width={2 * (S - HALF) * mapScale} height={2 * (S - HALF) * mapScale} rx="4" className={styles.mapCore} />
            {HALLS.map((item, i) => {
              const a = STOPS[i * 4];
              const b = STOPS[((i + 1) % 4) * 4];
              return <line key={item.id} x1={a.x * mapScale} y1={a.z * mapScale} x2={b.x * mapScale} y2={b.z * mapScale} stroke={item.color} strokeWidth="6" strokeLinecap="round" opacity="0.55" />;
            })}
            {EXHIBITS.map((exhibit) => {
              const p = exhibitPlane(exhibit);
              return <rect key={exhibit.id} x={p.x * mapScale - 4} y={p.z * mapScale - 4} width="8" height="8" fill={exhibit.color} stroke="#1b1b1f" strokeWidth="1.5" />;
            })}
            {STOPS.map((item) => (
              <circle key={item.index} cx={item.x * mapScale} cy={item.z * mapScale} r={item.index === stop ? 0 : 5} className={styles.mapStop}
                onClick={(event) => { event.stopPropagation(); walkTo(item.index); }}>
                <title>{`${labels.stop} ${item.index + 1}`}</title>
              </circle>
            ))}
            <g transform={`translate(${view.x * mapScale} ${view.z * mapScale}) rotate(${view.yaw})`}>
              <path d="M0 0 L-22 -40 A46 46 0 0 1 22 -40 Z" className={styles.mapCone} />
              <circle r="8" className={styles.mapMe} />
            </g>
            <text x="0" y="5" textAnchor="middle" className={styles.mapLabel}>TagWorks</text>
          </svg>
          <span className={styles.srOnly} aria-live="polite">{`${hallName[hall.id]} · ${labels.stop} ${stop + 1}`}</span>
        </>
      )}
    </div>
  );
}
