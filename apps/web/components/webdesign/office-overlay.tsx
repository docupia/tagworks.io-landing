"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { text, type Locale } from "@/lib/i18n";
import { dockLayout, drawDockPanel, type DockLayout } from "./toon/dock";
import { drawBoardFrame, drawOfficeScene } from "./toon/office-draw";
import {
  addTask, loadOffice, MAX_TASK_LENGTH, OFFICE_STEP, onBoard, onDesk, overBin, paperAt, rubSpots, saveOffice, selectTask,
  setGeometry, stepOffice, throwTask, wipeBoard, type Office,
} from "./toon/office";
import styles from "./office-overlay.module.css";

/**
 * 0005 — "Work alone" as a layer over the whole page. A transparent canvas covers the window
 * (clicks pass through it); only the reception form (bottom left) and the worker's dock
 * (bottom right) take clicks. The list is shared with 0004 (same browser storage).
 */
export const OFFICE_STORAGE_KEY = "tagworks-webdesign-0004";
const FORM_RIGHT = 16 + 320;
const WIDE = 900;

function readSaved() {
  try {
    const raw = window.localStorage.getItem(OFFICE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** The visible window, without the scrollbar. */
const viewport = () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight });

function measure(): DockLayout {
  const header = document.querySelector("body > header, header")?.getBoundingClientRect().bottom ?? 60;
  const { width, height } = viewport();
  return dockLayout(width, height, Math.max(0, header) + 8, FORM_RIGHT + 60);
}

export function OfficeOverlay({ locale }: { locale: Locale }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const words = useMemo(() => ({ done: tx("DONE!", "끝!"), dunk: tx("IN!", "골인!") }), [tx]);
  const empty = tx("All clear!", "할 일 없음!");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const officeRef = useRef<Office | null>(null);
  const layoutRef = useRef<DockLayout | null>(null);
  const savedLog = useRef(0);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [layout, setLayout] = useState<DockLayout | null>(null);
  const [draft, setDraft] = useState("");
  const [, setVersion] = useState(0);

  const save = useCallback(() => {
    const office = officeRef.current;
    if (!office) return;
    try {
      window.localStorage.setItem(OFFICE_STORAGE_KEY, JSON.stringify(saveOffice(office)));
    } catch {
      // Private mode or full storage: still works for this visit.
    }
    savedLog.current = office.log.length;
    setVersion((value) => value + 1);
  }, []);

  // Start: the saved desk, laid out for this window. Small screens start folded away.
  useEffect(() => {
    const first = measure();
    layoutRef.current = first;
    setLayout(first);
    officeRef.current = loadOffice(words, readSaved(), first.geo);
    savedLog.current = officeRef.current.log.length;
    setOpen(window.innerWidth >= WIDE);
    setReady(true);
  }, [words]);

  // Follow the window size; tell the page how much room the dock takes (it pads its text).
  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    const apply = () => {
      const next = measure();
      layoutRef.current = next;
      setLayout(next);
      if (officeRef.current) setGeometry(officeRef.current, next.geo);
      root.style.setProperty("--webdesign-dock", open && window.innerWidth >= WIDE ? `${Math.ceil(next.w + 40)}px` : "0px");
    };
    apply();
    window.addEventListener("resize", apply);
    return () => {
      window.removeEventListener("resize", apply);
      root.style.removeProperty("--webdesign-dock");
    };
  }, [open, ready]);

  // Draw and step while open.
  useEffect(() => {
    if (!open || !ready) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      carry = Math.min(carry + (now - last) / 1000, OFFICE_STEP * 5);
      last = now;
      const office = officeRef.current;
      const place = layoutRef.current;
      while (office && carry >= OFFICE_STEP) {
        stepOffice(office);
        carry -= OFFICE_STEP;
      }
      if (office && place) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const view = viewport();
        const width = Math.round(view.width * dpr);
        const height = Math.round(view.height * dpr);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.setTransform(dpr * place.scale, 0, 0, dpr * place.scale, dpr * place.x, dpr * place.y);
        drawDockPanel(ctx);
        drawBoardFrame(ctx, office.geo.board);
        drawOfficeScene(ctx, office, empty);
        if (office.log.length !== savedLog.current) save();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [empty, open, ready, save]);

  /** Screen point → dock units. */
  const toDock = (event: PointerEvent<HTMLDivElement>) => {
    const place = layoutRef.current;
    if (!place) return { x: 0, y: 0 };
    return { x: (event.clientX - place.x) / place.scale, y: (event.clientY - place.y) / place.scale };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const office = officeRef.current;
    if (!office) return;
    const { x, y } = toDock(event);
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
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const office = officeRef.current;
    if (!office) return;
    const { x, y } = toDock(event);
    if (office.held) office.held = { ...office.held, x, y };
    const paper = paperAt(office, x, y);
    const boardTask = office.board.taskId !== null && onBoard(office, x, y);
    event.currentTarget.style.cursor = office.held ? "grabbing" : paper?.task.status === "done" ? "grab" : paper || boardTask ? "pointer" : "default";
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const office = officeRef.current;
    if (!office?.held) return;
    const { x, y } = toDock(event);
    if (overBin(office, x, y)) throwTask(office, office.held.id, { x, y });
    office.held = null;
    save();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const office = officeRef.current;
    if (!office || !addTask(office, draft)) return;
    setDraft("");
    save();
  };

  if (!ready || !layout) return null;
  const office = officeRef.current;
  const desk = office ? onDesk(office) : [];
  const left = office
    ? desk.filter((task) => task.status !== "done").length + office.tasks.filter((task) => task.status === "queued" || task.status === "carrying").length
    : 0;
  const done = office?.doneCount ?? 0;

  if (!open) {
    return (
      <button type="button" className={styles.opener} onClick={() => setOpen(true)}>
        <span className={styles.openerMark} aria-hidden="true">✦</span>
        {tx("Open the office", "사무실 열기")}
        <span className={styles.openerCount}>{tx("To do", "남은 일")} {left}</span>
      </button>
    );
  }

  return (
    <>
      <canvas ref={canvasRef} className={styles.layer} aria-hidden="true" />
      <div
        className={styles.dockHit}
        style={{ left: layout.x, top: layout.y, width: layout.w, height: layout.h }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { if (officeRef.current) officeRef.current.held = null; }}
        aria-hidden="true"
      />
      <button type="button" className={styles.close} style={{ left: layout.x + layout.w - 46, top: layout.y - 22 }}
        onClick={() => setOpen(false)} aria-label={tx("Fold the office away", "사무실 접기")}>
        ✕
      </button>
      <section className={styles.reception} aria-label={tx("Reception", "접수 창구")}>
        <p className={styles.sign}>{tx("Inbox", "접수")}</p>
        <form className={styles.form} onSubmit={submit}>
          <input
            className={styles.input}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            maxLength={MAX_TASK_LENGTH}
            placeholder={tx("What needs doing?", "무슨 일이에요?")}
            aria-label={tx("New task", "새 할 일")}
            enterKeyHint="send"
          />
          <button type="submit" className={styles.submit}>{tx("Hand it in", "접수하기")}</button>
        </form>
        <p className={styles.counts} aria-live="polite">{tx("To do", "남은 일")} {left} · {tx("Done", "끝낸 일")} {done}</p>
        {desk.length ? (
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
                    const spot = rubSpots(task.needed, current.geo.board)[task.wipes.length] ?? rubSpots(1, current.geo.board)[0];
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
      </section>
    </>
  );
}
