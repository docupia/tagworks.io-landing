"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { text } from "@/lib/i18n";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import type { SceneProps } from "./scene-types";
import {
  addTask, advanceOfficeDemo, buildDemo, createOffice, demoPointer, demoTyping, loadOffice, MAX_TASK_LENGTH, OFFICE_STEP,
  onBoard, onDesk, overBin, paperAt, rubSpots, saveOffice, selectTask, stepOffice, throwTask, wipeBoard, type Office,
} from "./toon/office";
import { drawOffice, drawOfficeBackground } from "./toon/office-draw";
import { useSkyWeather } from "./toon/use-sky-weather";
import styles from "./scene-0004.module.css";

/**
 * 0004 — Work alone (나홀로 일해): a to-do list as an office mini-game. The demo plays on the
 * timeline; the moment the visitor types at the window or clicks, the office is theirs, with
 * their own list kept in this browser.
 */
const STORAGE_KEY = "tagworks-webdesign-0004";
/** The Everyday Apps beta (/workalone) keeps its own list; it starts from the lab's list once. */
export const APP_STORAGE_KEY = "tagworks-workalone";

function readSaved(key: string) {
  try {
    const raw = window.localStorage.getItem(key) ?? (key === APP_STORAGE_KEY ? window.localStorage.getItem(STORAGE_KEY) : null);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * `app`: the Everyday Apps beta. No demo: the desk is the visitor's from the first frame,
 * kept on this device under its own key.
 */
export function Scene0004({ t, locale, playing = true, seekCount = 0, onLive, still = false, app = false, formTarget = null }: SceneProps & {
  app?: boolean;
  /** Where to put the reception window instead of the stage (the app on a small screen, where the stage is tiny). */
  formTarget?: HTMLElement | null;
}) {
  const storageKey = app ? APP_STORAGE_KEY : STORAGE_KEY;
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const words = useMemo(() => ({ done: tx("DONE!", "끝!"), dunk: tx("IN!", "골인!") }), [tx]);
  const demoTexts = useMemo(() => [
    tx("Reply to emails", "메일 답장하기"),
    tx("Send the quote", "견적서 보내기"),
    tx("Prepare the meeting", "회의 준비하기"),
    tx("Fix the login bug", "로그인 버그 고치기"),
    tx("Pay the bills", "공과금 내기"),
  ], [tx]);
  const actions = useMemo(() => buildDemo(demoTexts), [demoTexts]);
  const labels = useMemo(() => ({
    inbox: tx("Inbox", "접수"),
    hint: tx("Type a task at the window · click a paper · rub the board · bin it", "창구에 할 일 적기 · 서류 클릭 · 보드 문질러 지우기 · 쓰레기통에 쏙"),
    demo: tx("DEMO · type or click to start", "데모 · 입력하거나 클릭하면 시작"),
    live: tx("Your desk", "내 책상"),
    doneLabel: tx("Done", "끝낸 일"),
    leftLabel: tx("To do", "남은 일"),
    empty: tx("All clear!", "할 일 없음!"),
  }), [tx]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backgroundRef = useRef<{ canvas: HTMLCanvasElement; inbox: string } | null>(null);
  const officeRef = useRef<Office | null>(null);
  const liveRef = useRef(false);
  const seenSeek = useRef(seekCount);
  const timeRef = useRef(t);
  const [live, setLive] = useState(false);
  const [draft, setDraft] = useState("");
  const [, setVersion] = useState(0);
  const savedLog = useRef(0);
  // The weather outside the window (like 0003) and the visitor's clock on the wall.
  const sky = useSkyWeather(locale);
  const skyRef = useRef(sky);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const office = officeRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !office) return;
    if (backgroundRef.current?.inbox !== labels.inbox) {
      const background = document.createElement("canvas");
      background.width = STAGE_WIDTH;
      background.height = STAGE_HEIGHT;
      const backgroundCtx = background.getContext("2d");
      if (backgroundCtx) drawOfficeBackground(backgroundCtx, labels.inbox);
      backgroundRef.current = { canvas: background, inbox: labels.inbox };
    }
    const isLive = liveRef.current;
    drawOffice(ctx, office, backgroundRef.current.canvas, {
      inbox: labels.inbox, hint: labels.hint, badge: isLive ? labels.live : labels.demo, live: isLive,
      doneLabel: labels.doneLabel, leftLabel: labels.leftLabel, empty: labels.empty,
    }, isLive ? null : demoPointer(office, actions, timeRef.current), {
      now: new Date(),
      sky: skyRef.current,
      // Clouds and rain move on their own clock, so the window lives even while the demo is paused.
      seconds: performance.now() / 1000,
    });
  }, [actions, labels]);

  // New weather: draw it now. Paused or not, the clock and the window keep moving.
  useEffect(() => {
    skyRef.current = sky;
    paint();
  }, [paint, sky]);
  useEffect(() => {
    // While playing, the demo replay or the live loop paints every frame; a gallery still never repaints.
    if (playing || still) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 50) {
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paint, playing, still]);

  const save = useCallback(() => {
    const office = officeRef.current;
    if (!office || !liveRef.current) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(saveOffice(office)));
    } catch {
      // Private mode or storage full: the desk still works for this visit.
    }
    savedLog.current = office.log.length;
    setVersion((value) => value + 1);
  }, [storageKey]);

  // Demo: a replay of the script up to `t`.
  useEffect(() => {
    timeRef.current = t;
    if (seenSeek.current !== seekCount) {
      seenSeek.current = seekCount;
      liveRef.current = false;
      setLive(false);
      officeRef.current = null;
    }
    if (liveRef.current) return;
    let office = officeRef.current;
    if (!office || office.frame > Math.round(t / OFFICE_STEP)) office = createOffice(words);
    officeRef.current = office;
    advanceOfficeDemo(office, actions, t);
    paint();
  }, [actions, paint, seekCount, t, words]);

  // Live: real-time steps; saves whenever something happened (a delivery, a dunk…).
  useEffect(() => {
    if (!live || !playing) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      carry = Math.min(carry + (now - last) / 1000, OFFICE_STEP * 5);
      last = now;
      const office = officeRef.current;
      while (office && carry >= OFFICE_STEP) {
        stepOffice(office);
        carry -= OFFICE_STEP;
      }
      if (office && office.log.length !== savedLog.current) save();
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, paint, playing, save]);

  const takeOver = useCallback(() => {
    if (liveRef.current) return;
    liveRef.current = true;
    officeRef.current = loadOffice(words, readSaved(storageKey));
    savedLog.current = officeRef.current.log.length;
    setLive(true);
    onLive?.();
    paint();
  }, [onLive, paint, storageKey, words]);

  // The app opens straight onto the visitor's own desk.
  useEffect(() => {
    if (app) takeOver();
  }, [app, takeOver]);

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!liveRef.current) {
      takeOver();
      return;
    }
    const office = officeRef.current;
    if (!office) return;
    const { x, y } = point(event);
    const paper = paperAt(office, x, y);
    if (paper?.task.status === "done") {
      office.held = { id: paper.task.id, x, y };
      event.currentTarget.setPointerCapture(event.pointerId);
    } else if (paper) {
      selectTask(office, paper.task.id);
    } else if (onBoard(office, x, y)) {
      wipeBoard(office, x, y);
    }
    save();
    paint();
  };

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const office = officeRef.current;
    if (!office || !liveRef.current) return;
    const { x, y } = point(event);
    if (office.held) {
      office.held = { ...office.held, x, y };
    }
    const paper = paperAt(office, x, y);
    const boardTask = office.board.taskId !== null && onBoard(office, x, y);
    event.currentTarget.style.cursor = office.held ? "grabbing" : paper?.task.status === "done" ? "grab" : paper || boardTask ? "pointer" : "default";
  };

  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const office = officeRef.current;
    if (!office?.held) return;
    const { x, y } = point(event);
    if (overBin(office, x, y)) throwTask(office, office.held.id, { x, y });
    office.held = null;
    save();
    paint();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!liveRef.current) takeOver();
    const office = officeRef.current;
    if (!office || !addTask(office, draft)) return;
    setDraft("");
    save();
  };

  const office = officeRef.current;
  const desk = live && office ? onDesk(office) : [];

  return (
    <div className={styles.scene}>
      <canvas
        ref={canvasRef}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        className={styles.canvas}
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { if (officeRef.current) officeRef.current.held = null; }}
      />
      {(() => {
        const form = (
      <form className={formTarget ? styles.windowOut : styles.window} onSubmit={submit}>
        <input
          className={styles.input}
          value={live || app ? draft : demoTyping(actions, t)}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onFocus={takeOver}
          maxLength={MAX_TASK_LENGTH}
          placeholder={tx("What needs doing?", "무슨 일이에요?")}
          aria-label={tx("New task", "새 할 일")}
          enterKeyHint="send"
        />
        <button type="submit" className={styles.submit}>{tx("Hand it in", "접수하기")}</button>
      </form>
        );
        return formTarget ? createPortal(form, formTarget) : form;
      })()}
      {/* The same desk for keyboards and screen readers. */}
      {live && desk.length ? (
        <ul className={styles.access} aria-label={tx("Papers on the desk", "책상 위 서류")}>
          {desk.map((task) => (
            <li key={task.id}>
              <span>{task.text}</span>
              {task.status === "done" ? (
                <button type="button" onClick={() => { if (officeRef.current) throwTask(officeRef.current, task.id); save(); }}>
                  {tx("Throw away", "버리기")}
                </button>
              ) : task.status === "active" ? (
                <button type="button" onClick={() => {
                  const current = officeRef.current;
                  if (!current) return;
                  const spot = rubSpots(task.needed)[task.wipes.length] ?? rubSpots(1)[0];
                  wipeBoard(current, spot.x, spot.y);
                  save();
                }}>
                  {tx("Rub the board", "보드 문지르기")}
                </button>
              ) : (
                <button type="button" onClick={() => { if (officeRef.current) selectTask(officeRef.current, task.id); save(); }}>
                  {tx("Work on it", "이 일 하기")}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
