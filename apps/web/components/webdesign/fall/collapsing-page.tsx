"use client";

import type MatterNS from "matter-js";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { text, type Locale } from "@/lib/i18n";
import { seeded } from "../motion";
import styles from "./collapsing-page.module.css";
import { hasSpaces, splitWords } from "./split-words";

/**
 * 0009 — the page that falls down. Every word, button and card is an ordinary element
 * laid out by the browser. Press the red button and each one becomes a Matter.js body
 * of the same size: the page shakes, then pours onto the floor. Pieces can be dragged,
 * thrown and stacked; "Put it back" flies everything home and the page is a page again.
 *
 * Elements are never taken out of the layout: a body only moves its element with a
 * CSS transform from where the browser put it, so nothing else shifts.
 */
type Matter = typeof MatterNS;
type Phase = "standing" | "shaking" | "fallen" | "rebuilding";
type Piece = { el: HTMLElement; body: MatterNS.Body; cx: number; cy: number };
type World = { M: Matter; engine: MatterNS.Engine; pieces: Piece[]; walls: MatterNS.Body[]; width: number; height: number };

const STEP_MS = 1000 / 60;
const SHAKE_MS = 480;
const BEST_KEY = "tagworks-webdesign-0009-best";

const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

export function CollapsingPage({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const copy = useMemo(() => ({
    nav: [tx("Hosting", "호스팅"), tx("Everyday Apps", "생활 앱"), tx("Labs", "랩스"), tx("Blog", "블로그")],
    headline: tx("This page is held up by nothing.", "이 페이지는 아무것도 받치고 있지 않아요."),
    lead: tx(
      "Every word, button and card here is a real element on the page. Press the red button and gravity takes over, then drag the pieces around and stack them back up.",
      "여기 있는 글자, 버튼, 카드는 모두 진짜 페이지 요소예요. 빨간 버튼을 누르면 중력이 켜지고, 떨어진 조각은 끌어서 다시 쌓을 수 있어요.",
    ),
    collapse: tx("Collapse the page", "페이지 무너뜨리기"),
    read: tx("How it's built", "만든 방법"),
    cards: [
      { mark: "✓", color: "#2563eb", title: tx("Notes", "노트"), line: tx("To-dos and plans in one line.", "할 일과 일정을 한 줄로.") },
      { mark: "₩", color: "#16a34a", title: tx("Account Book", "가계부"), line: tx("Sort what you spend with tags.", "쓴 돈을 태그로 정리해요.") },
      { mark: "♥", color: "#db2777", title: tx("Health Routine", "건강루틴"), line: tx("Tick off today's workout.", "오늘 운동을 체크해요.") },
    ],
  }), [tx]);
  const labels = {
    shake: tx("Shake", "흔들기"),
    rebuild: tx("Put it back", "다시 세우기"),
    hint: tx("Drag the pieces and stack them up", "조각을 끌어서 쌓아 보세요"),
    height: tx("Stack", "높이"),
    best: tx("Best", "최고"),
  };

  const rootRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<World | null>(null);
  const dragRef = useRef<{ constraint: MatterNS.Constraint; pointer: number } | null>(null);
  const frameRef = useRef(0);
  const [phase, setPhase] = useState<Phase>("standing");
  const phaseRef = useRef<Phase>("standing");
  const [stack, setStack] = useState(0);
  const [best, setBest] = useState(0);
  const [floor, setFloor] = useState(0);

  const goTo = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  useEffect(() => {
    if (still) return;
    try {
      const saved = Number(window.localStorage.getItem(BEST_KEY));
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
    } catch {
      // Storage can be off; the record just isn't kept.
    }
  }, [still]);

  /** Layout box of the root and how much it's scaled (the gallery shrinks the stage). */
  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root) return null;
    const rect = root.getBoundingClientRect();
    const scale = rect.width / root.offsetWidth || 1;
    return { root, rect, scale, width: root.offsetWidth, height: root.offsetHeight };
  }, []);

  const writeTransforms = useCallback((world: World, all = false) => {
    for (const piece of world.pieces) {
      if (!all && piece.body.isSleeping) continue;
      const { x, y } = piece.body.position;
      piece.el.style.transform = `translate(${x - piece.cx}px, ${y - piece.cy}px) rotate(${piece.body.angle}rad)`;
    }
  }, []);

  const placeWalls = useCallback((world: World, width: number, height: number) => {
    const [floorWall, left, right] = world.walls;
    world.M.Body.setPosition(floorWall, { x: width / 2, y: height + 200 });
    world.M.Body.setPosition(left, { x: -200, y: height - 2000 });
    world.M.Body.setPosition(right, { x: width + 200, y: height - 2000 });
    world.width = width;
    world.height = height;
  }, []);

  /** How tall the settled pile is, from the floor to the highest resting piece. */
  const pileHeight = useCallback((world: World) => {
    let top = world.height;
    for (const piece of world.pieces) {
      const body = piece.body;
      if (dragRef.current?.constraint.bodyB === body) continue;
      // Only pieces that have come to rest: a throw at the top of its arc doesn't count.
      if (!body.isSleeping) continue;
      top = Math.min(top, body.bounds.min.y);
    }
    return Math.max(0, Math.round(world.height - top));
  }, []);

  const build = useCallback(async (): Promise<World | null> => {
    const box = measure();
    if (!box) return null;
    const M = (await import("matter-js")).default as Matter;
    const random = seeded(9009);
    const engine = M.Engine.create({ enableSleeping: true });
    engine.gravity.y = 1;
    const wallOptions = { isStatic: true, friction: 0.8 };
    const walls = [
      M.Bodies.rectangle(box.width / 2, box.height + 200, 20000, 400, wallOptions),
      M.Bodies.rectangle(-200, box.height - 2000, 400, 4000 + box.height, wallOptions),
      M.Bodies.rectangle(box.width + 200, box.height - 2000, 400, 4000 + box.height, wallOptions),
    ];
    const pieces: Piece[] = [];
    for (const el of box.root.querySelectorAll<HTMLElement>("[data-piece]")) {
      el.style.transform = "";
      const rect = el.getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (!w || !h) continue;
      const cx = (rect.left + rect.width / 2 - box.rect.left) / box.scale;
      const cy = (rect.top + rect.height / 2 - box.rect.top) / box.scale;
      const card = el.dataset.piece === "card";
      const body = M.Bodies.rectangle(cx, cy, w, h, {
        chamfer: { radius: Math.min(card ? 18 : 10, h / 3) },
        friction: 0.6,
        frictionStatic: 0.9,
        restitution: card ? 0.08 : 0.18,
        density: card ? 0.0012 : 0.0018,
        slop: 0.03,
      });
      // A small push each, so the page crumbles instead of dropping like one sheet.
      M.Body.setVelocity(body, { x: (random() - 0.5) * 3, y: -random() * 2 });
      M.Body.setAngularVelocity(body, (random() - 0.5) * 0.08);
      pieces.push({ el, body, cx, cy });
    }
    M.Composite.add(engine.world, [...walls, ...pieces.map((piece) => piece.body)]);
    return { M, engine, pieces, walls, width: box.width, height: box.height };
  }, [measure]);

  const run = useCallback((world: World) => {
    let last = performance.now();
    let carry = 0;
    let count = 0;
    const tick = (now: number) => {
      carry = Math.min(carry + (now - last), STEP_MS * 4);
      last = now;
      while (carry >= STEP_MS) {
        world.M.Engine.update(world.engine, STEP_MS);
        carry -= STEP_MS;
      }
      writeTransforms(world);
      count += 1;
      if (count % 12 === 0) {
        const height = pileHeight(world);
        setStack(height);
        setBest((current) => {
          if (height <= current) return current;
          try {
            window.localStorage.setItem(BEST_KEY, String(height));
          } catch {
            // Not kept; fine.
          }
          return height;
        });
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [pileHeight, writeTransforms]);

  const collapse = useCallback(async () => {
    if (phaseRef.current !== "standing") return;
    // Measure while everything is still where the browser put it, then shake.
    phaseRef.current = "shaking";
    const world = await build();
    if (!world) {
      phaseRef.current = "standing";
      return;
    }
    goTo("shaking");
    worldRef.current = world;
    setFloor(world.height);
    window.setTimeout(() => {
      if (worldRef.current !== world) return;
      goTo("fallen");
      run(world);
    }, SHAKE_MS);
  }, [build, goTo, run]);

  const shake = useCallback(() => {
    const world = worldRef.current;
    if (!world || phaseRef.current !== "fallen") return;
    const random = seeded(Math.round(performance.now()));
    for (const piece of world.pieces) {
      world.M.Sleeping.set(piece.body, false);
      world.M.Body.setVelocity(piece.body, { x: (random() - 0.5) * 14, y: -(6 + random() * 12) });
      world.M.Body.setAngularVelocity(piece.body, (random() - 0.5) * 0.25);
    }
  }, []);

  const rebuild = useCallback(() => {
    const world = worldRef.current;
    if (!world || phaseRef.current !== "fallen") return;
    cancelAnimationFrame(frameRef.current);
    dragRef.current = null;
    goTo("rebuilding");
    const from = world.pieces.map((piece) => ({ x: piece.body.position.x - piece.cx, y: piece.body.position.y - piece.cy, a: piece.body.angle }));
    const start = performance.now();
    const duration = 900;
    const stagger = Math.min(14, 500 / Math.max(1, world.pieces.length));
    const tick = (now: number) => {
      let done = true;
      world.pieces.forEach((piece, i) => {
        const raw = (now - start - i * stagger) / duration;
        if (raw < 1) done = false;
        const k = 1 - easeInOut(Math.min(1, Math.max(0, raw)));
        const f = from[i];
        piece.el.style.transform = k ? `translate(${f.x * k}px, ${f.y * k}px) rotate(${f.a * k}rad)` : "";
      });
      if (!done) {
        frameRef.current = requestAnimationFrame(tick);
        return;
      }
      world.M.Engine.clear(world.engine);
      worldRef.current = null;
      setStack(0);
      goTo("standing");
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [goTo]);

  // Gallery still: fall for a moment, then freeze — nothing keeps running.
  useEffect(() => {
    if (!still) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const world = await build();
      if (!world || cancelled) return;
      for (let i = 0; i < 70; i += 1) world.M.Engine.update(world.engine, STEP_MS);
      writeTransforms(world, true);
      world.M.Engine.clear(world.engine);
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [build, still, writeTransforms]);

  // Window resized while fallen: move the floor and walls, keep pieces inside.
  useEffect(() => {
    if (still) return;
    const onResize = () => {
      const world = worldRef.current;
      const box = measure();
      if (!world || !box) return;
      placeWalls(world, box.width, box.height);
      setFloor(box.height);
      for (const piece of world.pieces) {
        const { x, y } = piece.body.position;
        const inside = { x: Math.min(box.width - 20, Math.max(20, x)), y: Math.min(box.height - 20, y) };
        if (inside.x !== x || inside.y !== y) world.M.Body.setPosition(piece.body, inside);
        world.M.Sleeping.set(piece.body, false);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure, placeWalls, still]);

  useEffect(() => () => {
    cancelAnimationFrame(frameRef.current);
    worldRef.current?.M.Engine.clear(worldRef.current.engine);
    worldRef.current = null;
  }, []);

  // Dragging: a spring from the pointer to the point that was grabbed.
  const pointFor = (event: PointerEvent) => {
    const box = measure();
    if (!box) return null;
    return { x: (event.clientX - box.rect.left) / box.scale, y: (event.clientY - box.rect.top) / box.scale };
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const world = worldRef.current;
    if (!world || phaseRef.current !== "fallen" || dragRef.current) return;
    const el = (event.target as HTMLElement).closest<HTMLElement>("[data-piece]");
    const piece = el && world.pieces.find((item) => item.el === el);
    const point = pointFor(event);
    if (!piece || !point) return;
    event.preventDefault();
    const { M } = world;
    M.Sleeping.set(piece.body, false);
    const offset = { x: point.x - piece.body.position.x, y: point.y - piece.body.position.y };
    // pointB is in the body's own frame: undo its current turn.
    const cos = Math.cos(-piece.body.angle);
    const sin = Math.sin(-piece.body.angle);
    const constraint = M.Constraint.create({
      pointA: point,
      bodyB: piece.body,
      pointB: { x: offset.x * cos - offset.y * sin, y: offset.x * sin + offset.y * cos },
      stiffness: 0.18,
      damping: 0.08,
      length: 0,
    });
    M.Composite.add(world.engine.world, constraint);
    dragRef.current = { constraint, pointer: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    piece.el.dataset.held = "true";
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    const point = pointFor(event);
    if (point) drag.constraint.pointA = point;
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const world = worldRef.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (world) {
      world.M.Composite.remove(world.engine.world, drag.constraint);
      const held = world.pieces.find((piece) => piece.body === drag.constraint.bodyB);
      if (held) delete held.el.dataset.held;
    }
    dragRef.current = null;
  };
  // Fallen pieces are things, not links or buttons.
  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (phaseRef.current === "standing") return;
    if ((event.target as HTMLElement).closest("[data-piece]")) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  // Each piece starts its shake a little apart from its neighbours.
  const jitter = (n: number) => ({ "--d": `${(n * 53) % 170}ms` }) as CSSProperties;
  const live = phase !== "standing";

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${styles[phase]} ${still ? styles.still : ""}`}
      onPointerDown={still ? undefined : onPointerDown}
      onPointerMove={still ? undefined : onPointerMove}
      onPointerUp={still ? undefined : release}
      onPointerCancel={still ? undefined : release}
      onClickCapture={still ? undefined : onClickCapture}
    >
      <div className={styles.page}>
        <nav className={styles.nav} aria-label={tx("Sample page menu", "예시 페이지 메뉴")}>
          <span className={styles.logo} data-piece="word" style={jitter(0)}>
            <span className={styles.logoMark} aria-hidden="true">#</span>TagWorks
          </span>
          <span className={styles.navItems}>
            {copy.nav.map((item, i) => (
              <span key={item} className={styles.pill} data-piece="word" style={jitter(1 + i)}>{item}</span>
            ))}
          </span>
        </nav>
        <h2 className={`${styles.headline} ${hasSpaces(copy.headline) ? "" : styles.tight}`}>
          {splitWords(copy.headline).map((word, i) => (
            <span key={`${word}-${i}`} className={styles.word} data-piece="word" style={jitter(10 + i)}>{word}</span>
          ))}
        </h2>
        <p className={`${styles.lead} ${hasSpaces(copy.lead) ? "" : styles.tight}`}>
          {splitWords(copy.lead).map((word, i) => (
            <span key={`${word}-${i}`} className={styles.leadWord} data-piece="word" style={jitter(30 + i)}>{word}</span>
          ))}
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.collapse} data-piece="word" style={jitter(6)} onClick={collapse} disabled={still}>
            {copy.collapse}
          </button>
          <a className={styles.read} href="#webdesign-article" data-piece="word" style={jitter(7)}>{copy.read} ↓</a>
          <span className={styles.sticker} data-piece="word" style={jitter(5)}>LAB 0009</span>
        </div>
        <div className={styles.cards}>
          {copy.cards.map((card, i) => (
            <div key={card.title} className={styles.card} data-piece="card" style={{ ...jitter(8 + i * 3), ["--accent" as string]: card.color }}>
              <span className={styles.cardMark} aria-hidden="true">{card.mark}</span>
              <strong className={styles.cardTitle}>{card.title}</strong>
              <span className={styles.cardLine}>{card.line}</span>
            </div>
          ))}
        </div>
      </div>

      {live && best > 0 && floor > 0 ? (
        <div className={styles.bestLine} style={{ top: Math.max(8, floor - best) }} aria-hidden="true">
          <span>{labels.best} {best}px</span>
        </div>
      ) : null}

      {/* Once the page is down, the controls sit at the top, out of the pile's way. */}
      {still || phase === "standing" ? null : (
        <div className={styles.controls} aria-live="polite">
          <span className={styles.meter}>
            {labels.height} <b>{stack}px</b>
            {best > 0 ? <> · {labels.best} <b>{best}px</b></> : null}
          </span>
          <button type="button" onClick={shake} disabled={phase !== "fallen"}>{labels.shake}</button>
          <button type="button" className={styles.controlMain} onClick={rebuild} disabled={phase !== "fallen"}>{labels.rebuild}</button>
          {phase === "fallen" ? <span className={styles.hint}>{labels.hint}</span> : null}
        </div>
      )}
    </div>
  );
}
