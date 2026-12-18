"use client";

import { useEffect, useRef } from "react";
import { text } from "@/lib/i18n";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import type { SceneProps } from "./scene-types";
import { dockLayout, drawDockPanel } from "./toon/dock";
import { inked, INK, roundRect } from "./toon/draw";
import { addTask, loadOffice, rubSpots, selectTask, wipeBoard } from "./toon/office";
import { drawBoardFrame, drawOfficeScene } from "./toon/office-draw";

/**
 * 0005's still for the galleries: a page with the office layered over it (the real thing
 * runs on the experiment's own page, not on a stage). The courier strolls across with `t`.
 */
export function Scene0005({ t, locale }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const tx = (english: string, korean: string) => text(locale, english, korean);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // The page: header, title and lines of text.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, STAGE_WIDTH, 90);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 88, STAGE_WIDTH, 3);
    roundRect(ctx, 60, 30, 170, 30, 8);
    ctx.fillStyle = "#2563eb";
    ctx.fill();
    roundRect(ctx, 200, 160, 760, 64, 12);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    for (let i = 0; i < 13; i += 1) {
      const width = [880, 840, 900, 620, 870, 860, 700, 890, 850, 560, 880, 820, 640][i];
      roundRect(ctx, 200, 270 + i * 46 + (i > 4 ? 30 : 0) + (i > 9 ? 30 : 0), width, 20, 10);
      ctx.fillStyle = "#cbd5e1";
      ctx.fill();
    }

    // The reception window, bottom left.
    ctx.save();
    ctx.translate(8, 8);
    roundRect(ctx, 24, 806, 420, 250, 24);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
    roundRect(ctx, 24, 806, 420, 250, 24);
    inked(ctx, "#2ec4b6", 7);
    roundRect(ctx, 44, 780, 130, 46, 12);
    inked(ctx, "#ff4d4d", 5);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 26px system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tx("Inbox", "접수"), 109, 804);
    roundRect(ctx, 46, 846, 376, 62, 12);
    inked(ctx, "#fff8e6", 5);
    roundRect(ctx, 46, 924, 376, 58, 12);
    inked(ctx, "#ffd23f", 5);
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.font = "700 24px system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
    ctx.fillText(tx("Pay the bills", "공과금 내기"), 66, 878);
    ctx.textAlign = "center";
    ctx.font = "900 24px system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
    ctx.fillText(tx("Hand it in", "접수하기"), 234, 954);

    // The office layer: dock at the bottom right, the courier halfway across.
    const layout = dockLayout(STAGE_WIDTH, STAGE_HEIGHT, 110, 520);
    const office = loadOffice({ done: "", dunk: "" }, {
      v: 1,
      tasks: [
        { text: tx("Reply to emails", "메일 답장하기"), done: false },
        { text: tx("Send the quote", "견적서 보내기"), done: true },
        { text: tx("Prepare the meeting", "회의 준비하기"), done: false },
        { text: tx("Fix the login bug", "로그인 버그 고치기"), done: false },
      ],
      doneCount: 3,
    }, layout.geo);
    const first = office.tasks[0];
    selectTask(office, first.id);
    office.board.appear = 1;
    for (const spot of rubSpots(2, layout.geo.board)) wipeBoard(office, spot.x, spot.y);
    office.bursts = [];
    office.crumbs = [];
    const worker = office.worker;
    worker.stand = 1;
    worker.y = layout.geo.workerFeet - layout.geo.standRise - worker.h;
    const id = addTask(office, tx("Pay the bills", "공과금 내기"));
    const carried = office.tasks.find((task) => task.id === id);
    if (carried) carried.status = "carrying";
    const courier = office.courier;
    courier.load = id ? [id] : [];
    courier.job = "toDesk";
    courier.mode = "walk";
    courier.phase = t * 1.4;
    courier.x = (980 - layout.x) / layout.scale - courier.w / 2;

    ctx.setTransform(layout.scale, 0, 0, layout.scale, layout.x, layout.y);
    drawDockPanel(ctx);
    drawBoardFrame(ctx, layout.geo.board);
    drawOfficeScene(ctx, office, "");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [locale, t]);

  return <canvas ref={canvasRef} width={STAGE_WIDTH} height={STAGE_HEIGHT} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}
