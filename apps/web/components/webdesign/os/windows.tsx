"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { workKindLabel, workStatusLabel } from "@/components/site/work-card";
import { text, type Locale } from "@/lib/i18n";
import { fill } from "@/lib/plans";
import { webdesignsNewestFirst } from "@/lib/webdesign";
import type { SkyWeather } from "@/lib/webdesign-weather";
import type { Work } from "@/lib/works";
import { drawSky, drawWeatherFront } from "../toon/sky";
import { addTodo, throwTodo, toggleTodo, type Todo } from "./os-state";
import styles from "./desktop.module.css";

/** What goes inside each TagWorks OS window. */
type Tx = (english: string, korean: string) => string;

export function ReadmeBody({ value, onChange, tx }: { value: string; onChange: (value: string) => void; tx: Tx }) {
  return (
    <textarea className={styles.notepad} value={value} onChange={(event) => onChange(event.currentTarget.value)}
      aria-label={tx("Notes in README.txt", "README.txt 메모")} spellCheck={false} />
  );
}

export function TodoBody({ todo, onChange, tx }: { todo: Todo; onChange: (todo: Todo) => void; tx: Tx }) {
  const [draft, setDraft] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onChange(addTodo(todo, draft));
    setDraft("");
  };
  return (
    <div className={styles.todo}>
      <form className={styles.todoForm} onSubmit={submit}>
        <input className={styles.field} value={draft} maxLength={60} onChange={(event) => setDraft(event.currentTarget.value)}
          placeholder={tx("What needs doing?", "무슨 일이에요?")} aria-label={tx("New task", "새 할 일")} />
        <button type="submit" className={styles.button}>{tx("Add", "추가")}</button>
      </form>
      {todo.tasks.length ? (
        <ul className={styles.todoList}>
          {todo.tasks.map((task, index) => (
            <li key={`${index}-${task.text}`} className={task.done ? styles.todoDone : undefined}>
              <label>
                <input type="checkbox" checked={task.done} onChange={() => onChange(toggleTodo(todo, index))} />
                <span>{task.text}</span>
              </label>
              {task.done ? (
                <button type="button" className={styles.buttonSmall} onClick={() => onChange(throwTodo(todo, index))}>
                  {tx("Throw away", "버리기")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : <p className={styles.muted}>{tx("Nothing to do. Nice!", "할 일이 없어요. 좋아요!")}</p>}
      <p className={styles.footnote}>
        {tx("The same list as 0004 and 0005, kept in this browser.", "0004·0005와 같은 목록이에요. 이 브라우저에 저장돼요.")}{" "}
        <Link prefetch={false} href="/webdesign/0004">{tx("See it in the office (0004)", "사무실에서 보기 (0004)")}</Link>
      </p>
    </div>
  );
}

export function WeatherBody({ sky, running, tx }: { sky: { weather: SkyWeather; line: string; ready: boolean }; running: boolean; tx: Tx }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef(sky);
  useEffect(() => { skyRef.current = sky; }, [sky]);
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const start = performance.now();
    let frame = 0;
    const paint = (now: number) => {
      // The 1920×1080 sky of 0003, shrunk into the window.
      ctx.setTransform(800 / 1920, 0, 0, 800 / 1920, 0, 0);
      const seconds = (now - start) / 1000;
      drawSky(ctx, skyRef.current.weather, seconds, { x: 1500, y: 260 });
      drawWeatherFront(ctx, skyRef.current.weather, seconds);
      if (running) frame = requestAnimationFrame(paint);
    };
    paint(start);
    return () => cancelAnimationFrame(frame);
  }, [running, sky]);
  return (
    <div className={styles.weather}>
      <canvas ref={canvasRef} width={800} height={450} className={styles.weatherCanvas} aria-hidden="true" />
      <p className={styles.weatherLine}><strong>{sky.line}</strong></p>
      <p className={styles.footnote}>{tx("The weather where you are, updated about once an hour.", "지금 있는 곳의 날씨예요. 한 시간에 한 번쯤 새로 받아요.")}</p>
    </div>
  );
}

export function LabBody({ locale }: { locale: Locale }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <ul className={styles.fileList}>
      {webdesignsNewestFirst().map((item) => (
        <li key={item.id}>
          <Link prefetch={false} href={`/webdesign/${item.id}`}>
            <span className={styles.fileIcon} aria-hidden="true">✦</span>
            <span className={styles.fileNumber}>{item.id}</span>
            <span>{tx(...item.title)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TrashBody({ doneCount, tx }: { doneCount: number; tx: Tx }) {
  return (
    <div className={styles.trash}>
      <span className={styles.trashCan} aria-hidden="true">{doneCount ? "▦" : "▢"}</span>
      <p>{doneCount
        ? fill(tx("Finished tasks thrown away: {n}", "버린 끝낸 일: {n}개"), { n: doneCount })
        : tx("The bin is empty.", "휴지통이 비어 있어요.")}</p>
      <p className={styles.footnote}>{tx("Throw done tasks away in the to-do window, or in the office (0004).", "할 일 창이나 사무실(0004)에서 끝낸 일을 버리면 여기에 쌓여요.")}</p>
    </div>
  );
}

export function WorkBody({ work, locale }: { work: Work; locale: Locale }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <div className={styles.work}>
      <div className={styles.workArt} style={{ "--art-from": work.art.from, "--art-to": work.art.to } as CSSProperties} aria-hidden="true">
        <span>{work.art.mark}</span>
      </div>
      <p className={styles.workMeta}>{workStatusLabel(locale, work.status)} · {workKindLabel(locale, work.kind)}</p>
      <p>{tx(...work.summary)}</p>
      <ul className={styles.workFeatures}>
        {work.features.slice(0, 3).map((feature) => <li key={feature[0]}>{tx(...feature)}</li>)}
      </ul>
      <div className={styles.workActions}>
        <Link prefetch={false} className={styles.button} href={work.href}>{tx(...work.open)}</Link>
        <Link prefetch={false} className={styles.buttonPlain} href={`/labs/${work.slug}`}>{tx("Read more", "자세히 보기")}</Link>
      </div>
    </div>
  );
}
