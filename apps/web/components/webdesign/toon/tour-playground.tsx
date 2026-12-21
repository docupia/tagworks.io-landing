"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { text } from "@/lib/i18n";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import type { SceneProps } from "../scene-types";
import { STEP, step, type Input } from "./physics";
import { drawTour, type TourText } from "./tour-draw";
import { advanceTour, createTour, openStation, STATIONS, type Station, type StationId, type TourWorld } from "./tour";
import styles from "./tour.module.css";
import { useSkyWeather } from "./use-sky-weather";

const JUMP_KEYS = new Set([" ", "ArrowUp", "w", "W"]);
const LEFT_KEYS = new Set(["ArrowLeft", "a", "A"]);
const RIGHT_KEYS = new Set(["ArrowRight", "d", "D"]);

type Card = { title: string; line: string };

/**
 * 0008 — walk around TagWorks. The demo walks the whole site; point, click or press a key
 * and the character is yours. Bump a signpost's # block and its card opens over the
 * world with a real link.
 */
export function TourPlayground({ t, locale, playing = true, seekCount = 0, onLive }: SceneProps) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const sky = useSkyWeather(locale);
  const words = useMemo(() => ({
    thud: tx("THUD!", "쿵!"), bam: tx("BAM!", "쾅!"), tok: tx("TOK!", "통!"), boing: tx("BOING!", "뿅!"), bonk: tx("BONK!", "퍽!"),
  }), [tx]);
  const cards = useMemo<Record<StationId, Card>>(() => ({
    hosting: { title: tx("Hosting", "호스팅"), line: tx("Put an HTML page online and get a link to share.", "HTML 페이지를 올리면 바로 공유할 링크가 생겨요.") },
    apps: { title: tx("Everyday Apps", "생활 앱"), line: tx("Notes, Account Book, Health Routine: small tools for every day.", "노트, 가계부, 건강루틴처럼 매일 쓰는 작은 도구들이에요.") },
    labs: { title: tx("Labs", "랩스"), line: tx("Apps and experiments still being tried out.", "아직 시험 중인 앱과 실험들이에요.") },
    webdesign: { title: tx("Web Design Lab", "웹디자인 랩"), line: tx("Web pages that move and play, one experiment at a time. This walk is one of them.", "움직이고 놀 수 있는 웹 페이지 실험이에요. 지금 걷는 이 길도 그중 하나예요.") },
    blog: { title: tx("Blog", "블로그"), line: tx("How things get made, and how to use them", "만드는 이야기와 쓰는 방법") },
    request: { title: tx("Request a Website", "웹사이트 개발 의뢰"), line: tx("Tell us what you need, and we'll build the site.", "필요한 사이트를 알려 주시면 만들어 드려요.") },
  }), [tx]);
  const goLabel = tx("Go to page", "페이지로 가기");
  const words2 = useMemo(() => ({
    start: tx("This way →", "이쪽으로 →"),
    end: tx("Thanks for walking!", "걸어 줘서 고마워요!"),
    hint: tx("Point ahead to walk · far: run · click: jump", "가고 싶은 쪽을 가리키기 · 멀리: 달리기 · 클릭: 점프"),
    demo: tx("DEMO · point here to play", "데모 · 마우스를 올려 조종"),
    live: tx("Playing live", "직접 조종 중"),
  }), [tx]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<TourWorld | null>(null);
  const liveRef = useRef(false);
  const seenSeek = useRef(seekCount);
  const [live, setLive] = useState(false);
  const [card, setCard] = useState<Station | null>(null);
  // The card's x moves every frame with the camera: set on the element, not through state.
  const cardRef = useRef<HTMLElement>(null);
  const cardLeft = useRef(0);
  const pointer = useRef({ x: null as number | null, y: 540, pressed: false, held: false });
  const keys = useRef(new Set<string>());
  const skyRef = useRef(sky);
  useEffect(() => { skyRef.current = sky; }, [sky]);

  const paint = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    const world = worldRef.current;
    if (!ctx || !world) return;
    const labels = Object.fromEntries(STATIONS.map((station) => [station.id, cards[station.id].title])) as Record<StationId, string>;
    const hud: TourText = {
      labels, start: words2.start, end: words2.end, hint: words2.hint,
      badge: liveRef.current ? words2.live : words2.demo, live: liveRef.current, city: skyRef.current.line,
    };
    drawTour(ctx, world, skyRef.current.weather, hud);
    // The card follows its signpost, kept on screen.
    const station = openStation(world);
    if (station) {
      cardLeft.current = Math.min(STAGE_WIDTH - 700, Math.max(60, station.x - world.view - 320));
      if (cardRef.current) cardRef.current.style.left = `${cardLeft.current}px`;
    }
    setCard((current) => (current?.id === station?.id ? current : station));
  }, [cards, words2]);

  useEffect(() => { paint(); }, [paint, sky.weather, sky.line]);

  // Demo: a replay of the autopilot up to `t`.
  useEffect(() => {
    if (seenSeek.current !== seekCount) {
      seenSeek.current = seekCount;
      liveRef.current = false;
      setLive(false);
      worldRef.current = null;
    }
    if (liveRef.current) return;
    let world = worldRef.current;
    if (!world || world.frame > Math.round(t / STEP)) world = createTour(words, []);
    worldRef.current = world;
    advanceTour(world, t);
    paint();
  }, [paint, seekCount, t, words]);

  useEffect(() => {
    if (!worldRef.current) return;
    worldRef.current.words = words;
    paint();
  }, [paint, words]);

  // Live: fixed 60 Hz steps with the visitor's input.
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
    if (!(JUMP_KEYS.has(key) || LEFT_KEYS.has(key) || RIGHT_KEYS.has(key) || key === "Shift")) return;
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

  const shown = card ? cards[card.id] : null;
  return (
    <>
      <canvas
        ref={canvasRef}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        tabIndex={0}
        aria-label={tx(
          "A walk through TagWorks. Point where to go, click or press Space to jump, arrow keys to move. Bump the # block under a signpost to open that section.",
          "TagWorks를 걸어서 둘러보는 길. 가고 싶은 쪽을 가리키고, 클릭이나 스페이스로 점프, 방향키로 이동해요. 표지판 아래 # 블록을 치면 그 메뉴가 열려요.",
        )}
        className={styles.canvas}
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
      {card && shown ? (
        <aside
          key={card.id}
          ref={cardRef}
          className={styles.card}
          style={{ left: cardLeft.current, ["--accent" as string]: card.color }}
          aria-live="polite"
        >
          <span className={styles.mark} aria-hidden="true">{card.mark}</span>
          <div className={styles.body}>
            <strong className={styles.title}>{shown.title}</strong>
            <p className={styles.line}>{shown.line}</p>
          </div>
          <Link className={styles.go} href={card.href}>{goLabel} →</Link>
        </aside>
      ) : null}
    </>
  );
}
