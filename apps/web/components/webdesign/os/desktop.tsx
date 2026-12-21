"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { text, type Locale } from "@/lib/i18n";
import { getWork, type Work } from "@/lib/works";
import { useSkyWeather } from "../toon/use-sky-weather";
import {
  activeWindow, closeWindow, emptyDesk, fitDesk, focusWindow, loadDesk, moveWindow, openWindow, readTodo, resizeWindow,
  taskbarClick, toggleMaximize, toggleMinimize, writeTodo, type Area, type Desk, type Todo, type WindowId,
} from "./os-state";
import { LabBody, ReadmeBody, TodoBody, TrashBody, WeatherBody, WorkBody } from "./windows";
import styles from "./desktop.module.css";

/**
 * 0007 — TagWorks OS. A retro desktop: double-click an icon (tap on touch screens) to open a
 * window; drag windows by the title bar, resize from the corner, minimise to the taskbar.
 * The desk layout and README are kept in this browser; the to-do list is shared with 0004/0005.
 * `still`: a fixed picture for the gallery cards (no boot, no clock, nothing saved).
 */
const DESK_KEY = "tagworks-os-desk";
const README_KEY = "tagworks-os-readme";
const TODO_KEY = "tagworks-webdesign-0004";
const WORK_SLUGS = ["notes", "accountbook", "healthroutine", "hosting", "bambooecho"] as const;

const read = (key: string) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the desktop still works for this visit.
  }
};

type Icon = { id: WindowId; label: string; mark: string; from: string; to: string };

export function TagworksDesktop({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const sky = useSkyWeather(locale);
  const rootRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState<Area>({ w: 0, h: 0 }); // measured before anything is placed
  const [desk, setDesk] = useState<Desk>(emptyDesk);
  const [ready, setReady] = useState(false);
  const [booting, setBooting] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [selected, setSelected] = useState<WindowId | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const defaultReadme = [
    tx("Welcome to TagWorks OS!", "TagWorks OS에 오신 걸 환영해요!"),
    tx(
      "Double-click an icon on the left to open it (tap on a phone). Drag a window by its title bar, resize it from the bottom-right corner, and use the buttons to minimise, maximise or close it.",
      "왼쪽 아이콘을 두 번 누르면 열려요(휴대폰은 한 번 탭). 창은 제목 표시줄을 끌어서 옮기고, 오른쪽 아래 모서리로 크기를 바꾸고, 위쪽 버튼으로 최소화·최대화·닫기를 할 수 있어요.",
    ),
    tx(
      "The to-do window is the same list as the office in 0004 and 0005. This note is yours: write anything, it stays in this browser.",
      "할 일 창은 0004·0005 사무실과 같은 목록이에요. 이 메모는 마음대로 적어도 돼요. 이 브라우저에 남아요.",
    ),
  ].join("\n\n");
  const [readme, setReadme] = useState(defaultReadme);
  const [todo, setTodo] = useState<Todo>({ tasks: [], doneCount: 0 });
  const lastPointer = useRef("mouse");
  const drag = useRef<{ id: WindowId; mode: "move" | "resize"; px: number; py: number; x: number; y: number; w: number; h: number } | null>(null);

  const icons = useMemo<Icon[]>(() => {
    const work = (slug: (typeof WORK_SLUGS)[number]): Icon => {
      const item = getWork(slug) as Work;
      return { id: `work:${slug}`, label: item.name.replace(/^TagWorks /, ""), mark: item.art.mark, from: item.art.from, to: item.art.to };
    };
    return [
      { id: "readme", label: "README.txt", mark: "≡", from: "#f8fafc", to: "#cbd5e1" },
      { id: "todo", label: tx("To-do", "할 일"), mark: "✓", from: "#f59e0b", to: "#ef4444" },
      { id: "weather", label: tx("Weather", "날씨"), mark: "☁", from: "#38bdf8", to: "#2563eb" },
      { id: "lab", label: "Web Design Lab", mark: "✦", from: "#f59e0b", to: "#ec4899" },
      ...WORK_SLUGS.map(work),
      { id: "trash", label: tx("Trash", "휴지통"), mark: "▦", from: "#94a3b8", to: "#475569" },
    ];
  }, [tx]);
  const iconOf = (id: WindowId) => icons.find((icon) => icon.id === id) as Icon;

  // Desktop size
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => setArea({ w: root.clientWidth, h: root.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // First open: the saved desk (or README + weather + to-do), the README, the shared list.
  useEffect(() => {
    if (ready || area.w < 10) return;
    // First visit: README in front, the to-do list beside it, the weather at the bottom right,
    // all clear of the icon columns.
    let start = emptyDesk();
    for (const id of ["weather", "todo", "readme"] as const) start = openWindow(start, id, area);
    start = moveWindow(start, "readme", 250, 36, area);
    start = moveWindow(start, "todo", Math.max(260, Math.min(760, area.w - 860)), 90, area);
    start = moveWindow(start, "weather", area.w - 470, area.h - 420, area);
    if (still) {
      start = openWindow(start, "work:notes", area);
      start = moveWindow(start, "work:notes", area.w - 560, 60, area);
      start = moveWindow(start, "weather", area.w - 980, area.h - 470, area);
      start = focusWindow(start, "readme");
      setTodo({ tasks: [
        { text: tx("Reply to emails", "메일 답장하기"), done: true },
        { text: tx("Send the quote", "견적서 보내기"), done: false },
        { text: tx("Prepare the meeting", "회의 준비하기"), done: false },
      ], doneCount: 3 });
    } else {
      start = loadDesk(read(DESK_KEY), area) ?? start;
      const savedReadme = read(README_KEY);
      if (typeof savedReadme === "string") setReadme(savedReadme);
      setTodo(readTodo(read(TODO_KEY)));
      setBooting(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setNow(new Date());
    }
    setDesk(start);
    setReady(true);
  }, [area, ready, still, tx]);

  useEffect(() => { if (ready) setDesk((current) => fitDesk(current, area)); }, [area, ready]);
  useEffect(() => { if (ready && !still) write(DESK_KEY, { windows: desk.windows }); }, [desk, ready, still]);
  useEffect(() => {
    if (!booting) return;
    const timer = window.setTimeout(() => setBooting(false), 1600);
    return () => window.clearTimeout(timer);
  }, [booting]);
  useEffect(() => {
    if (still) return;
    const timer = window.setInterval(() => setNow(new Date()), 10_000);
    // Another tab (0004, 0005) changed the list.
    const onStorage = (event: StorageEvent) => { if (event.key === TODO_KEY) setTodo(readTodo(read(TODO_KEY))); };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", onStorage);
    };
  }, [still]);

  const changeTodo = (next: Todo) => {
    setTodo(next);
    if (!still) write(TODO_KEY, writeTodo(next));
  };
  const changeReadme = (value: string) => {
    setReadme(value);
    if (!still) write(README_KEY, value);
  };
  const open = (id: WindowId) => {
    setStartOpen(false);
    setDesk((current) => openWindow(current, id, area));
  };

  // Dragging and resizing by pointer
  const begin = (event: ReactPointerEvent<HTMLElement>, id: WindowId, mode: "move" | "resize") => {
    if (event.button !== 0 || compact) return;
    const win = desk.windows.find((item) => item.id === id);
    if (!win || win.maximized) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, mode, px: event.clientX, py: event.clientY, x: win.x, y: win.y, w: win.w, h: win.h };
    setDesk((current) => focusWindow(current, id));
  };
  const follow = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (!state) return;
    const rect = rootRef.current?.getBoundingClientRect();
    // The desktop may be scaled (gallery still); convert screen pixels to desktop pixels.
    const scale = rect && rect.width ? rect.width / area.w : 1;
    const dx = (event.clientX - state.px) / scale;
    const dy = (event.clientY - state.py) / scale;
    setDesk((current) => (state.mode === "move"
      ? moveWindow(current, state.id, state.x + dx, state.y + dy, area)
      : resizeWindow(current, state.id, state.w + dx, state.h + dy, area)));
  };
  const end = () => { drag.current = null; };

  const compact = area.w < 700;
  const active = activeWindow(desk);
  const title = (id: WindowId) => iconOf(id).label;
  const body = (id: WindowId) => {
    const visible = !desk.windows.find((win) => win.id === id)?.minimized;
    if (id === "readme") return <ReadmeBody value={readme} onChange={changeReadme} tx={tx} />;
    if (id === "todo") return <TodoBody todo={todo} onChange={changeTodo} tx={tx} />;
    if (id === "weather") return <WeatherBody sky={sky} running={visible && !still} tx={tx} />;
    if (id === "lab") return <LabBody locale={locale} />;
    if (id === "trash") return <TrashBody doneCount={todo.doneCount} tx={tx} />;
    const work = getWork(id.slice(5));
    return work ? <WorkBody work={work} locale={locale} /> : null;
  };
  const clock = now ? now.toLocaleTimeString(locale === "ko" ? "ko-KR" : undefined, { hour: "2-digit", minute: "2-digit" }) : "9:41";

  return (
    <div ref={rootRef} className={`${styles.desktop}${compact ? ` ${styles.compact}` : ""}`} aria-label={tx("TagWorks OS desktop", "TagWorks OS 바탕화면")}
      onPointerDown={(event) => { if (event.target === event.currentTarget) { setSelected(null); setStartOpen(false); } }}>
      <ul className={styles.icons}>
        {icons.map((icon) => (
          <li key={icon.id}>
            <button type="button" className={`${styles.icon}${selected === icon.id ? ` ${styles.iconSelected}` : ""}`}
              onPointerDown={(event) => { lastPointer.current = event.pointerType; }}
              onClick={(event) => {
                setSelected(icon.id);
                // Touch or pen: one tap opens. Mouse: double-click (below). Keyboard (no pointer): Enter opens.
                if (lastPointer.current !== "mouse" || event.detail === 0) open(icon.id);
                lastPointer.current = "mouse";
              }}
              onDoubleClick={() => open(icon.id)}>
              <span className={styles.iconTile} style={{ "--from": icon.from, "--to": icon.to } as CSSProperties} aria-hidden="true">{icon.mark}</span>
              <span className={styles.iconLabel}>{icon.label}</span>
            </button>
          </li>
        ))}
      </ul>

      {desk.windows.map((win) => (
        <section key={win.id} aria-label={title(win.id)}
          className={`${styles.window}${win.id === active ? ` ${styles.windowActive}` : ""}${win.maximized || compact ? ` ${styles.windowMax}` : ""}`}
          style={{ left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z, display: win.minimized ? "none" : undefined }}
          onPointerDown={() => { if (win.id !== active) setDesk((current) => focusWindow(current, win.id)); }}>
          <header className={styles.titlebar} onPointerDown={(event) => begin(event, win.id, "move")} onPointerMove={follow} onPointerUp={end}
            onDoubleClick={() => setDesk((current) => toggleMaximize(current, win.id))}>
            <span className={styles.titleIcon} style={{ "--from": iconOf(win.id).from, "--to": iconOf(win.id).to } as CSSProperties} aria-hidden="true">{iconOf(win.id).mark}</span>
            <h2 className={styles.title}>{title(win.id)}</h2>
            <div className={styles.titleButtons} onPointerDown={(event) => event.stopPropagation()}>
              <button type="button" onClick={() => setDesk((current) => toggleMinimize(current, win.id))} aria-label={tx("Minimize", "최소화")} title={tx("Minimize", "최소화")}>_</button>
              {compact ? null : (
                <button type="button" onClick={() => setDesk((current) => toggleMaximize(current, win.id))}
                  aria-label={win.maximized ? tx("Restore", "이전 크기") : tx("Maximize", "최대화")} title={win.maximized ? tx("Restore", "이전 크기") : tx("Maximize", "최대화")}>
                  {win.maximized ? "❐" : "□"}
                </button>
              )}
              <button type="button" onClick={() => setDesk((current) => closeWindow(current, win.id))} aria-label={tx("Close", "닫기")} title={tx("Close", "닫기")}>×</button>
            </div>
          </header>
          <div className={styles.windowBody}>{body(win.id)}</div>
          {win.maximized || compact ? null : (
            <span className={styles.resize} onPointerDown={(event) => begin(event, win.id, "resize")} onPointerMove={follow} onPointerUp={end} aria-hidden="true" />
          )}
        </section>
      ))}

      {startOpen ? (
        <nav className={styles.startMenu} aria-label={tx("Start menu", "시작 메뉴")}>
          <p className={styles.startBrand}>TagWorks OS</p>
          <ul>
            {icons.map((icon) => (
              <li key={icon.id}>
                <button type="button" onClick={() => open(icon.id)}>
                  <span className={styles.titleIcon} style={{ "--from": icon.from, "--to": icon.to } as CSSProperties} aria-hidden="true">{icon.mark}</span>
                  {icon.label}
                </button>
              </li>
            ))}
            <li className={styles.startDivider} aria-hidden="true" />
            <li><Link prefetch={false} href="/webdesign">{tx("All experiments", "모든 실험")}</Link></li>
            <li><Link prefetch={false} href="/">{tx("TagWorks home", "TagWorks 홈")}</Link></li>
            <li><button type="button" onClick={() => { setStartOpen(false); setBooting(true); }}>{tx("Restart", "다시 시작")}</button></li>
          </ul>
        </nav>
      ) : null}

      <footer className={styles.taskbar}>
        <button type="button" className={`${styles.start}${startOpen ? ` ${styles.pressed}` : ""}`} aria-expanded={startOpen}
          onClick={() => setStartOpen((value) => !value)}>
          <span className={styles.startMark} aria-hidden="true" />
          {tx("Start", "시작")}
        </button>
        <div className={styles.tasks}>
          {desk.windows.map((win) => (
            <button key={win.id} type="button" className={`${styles.task}${win.id === active ? ` ${styles.pressed}` : ""}`}
              onClick={() => setDesk((current) => taskbarClick(current, win.id))}>
              <span className={styles.titleIcon} style={{ "--from": iconOf(win.id).from, "--to": iconOf(win.id).to } as CSSProperties} aria-hidden="true">{iconOf(win.id).mark}</span>
              <span className={styles.taskLabel}>{title(win.id)}</span>
            </button>
          ))}
        </div>
        <span className={styles.tray}>
          <span aria-hidden="true">☁</span>
          <time>{clock}</time>
        </span>
      </footer>

      {booting ? (
        <button type="button" className={styles.boot} onClick={() => setBooting(false)} aria-label={tx("Starting up… click to skip", "부팅 중… 누르면 건너뛰어요")}>
          <span className={styles.bootLogo} aria-hidden="true" />
          <strong>TagWorks OS</strong>
          <span className={styles.bootBar} aria-hidden="true"><span /></span>
          <span className={styles.bootHint}>{tx("Starting up… click to skip", "부팅 중… 누르면 건너뛰어요")}</span>
        </button>
      ) : null}
    </div>
  );
}
