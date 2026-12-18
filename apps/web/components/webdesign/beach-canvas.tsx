"use client";

import { useEffect, useMemo, useRef } from "react";
import { text, type Locale } from "@/lib/i18n";
import { beachMood, coverView, drawBeach, type BeachMood, type BeachWords } from "./toon/beach";
import { useSkyWeather } from "./toon/use-sky-weather";
import styles from "./beach-canvas.module.css";

/**
 * 0006 — the whole window is the canvas, header included: a beach under the visitor's real
 * sky (weather API, refreshed about hourly), with two characters who react to the weather.
 * The canvas sits fixed behind the page; the text floats over it. Also says, in words, what
 * is going on (for everyone, and for screen readers).
 */
export function useBeachWords(locale: Locale): BeachWords {
  return useMemo(() => {
    const tx = (english: string, korean: string) => text(locale, english, korean);
    return {
      sunscreen: tx("Ahh, cool!", "시원해~"),
      rain: tx("Splash!", "첨벙!"),
      stroll: tx("What a breeze!", "바람 좋다!"),
      snow: tx("Pow!", "퍽!"),
      storm: tx("Eek!", "꺄악!"),
      fog: tx("Found you!", "찾았다!"),
      stars: tx("Make a wish!", "소원 빌자!"),
      sandcastle: tx("Ta-da!", "완성!"),
    };
  }, [locale]);
}

export function BeachCanvas({ locale }: { locale: Locale }) {
  const sky = useSkyWeather(locale);
  const words = useBeachWords(locale);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef(sky);
  useEffect(() => { skyRef.current = sky; }, [sky]);

  // The site header turns see-through on this page, so the sky runs under it.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.webdesignCanvas = "1";
    return () => { delete root.dataset.webdesignCanvas; };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const paint = (now: number) => {
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      // Wide windows keep the couple right of the text column; narrow ones centre on them.
      const view = coverView(width, height, width >= 900 ? 1300 : 1430);
      ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, -view.x0 * view.scale * dpr, -view.y0 * view.scale * dpr);
      const current = skyRef.current;
      drawBeach(ctx, current.weather, still ? 2.4 : (now - start) / 1000, words, view, current.line);
    };
    const tick = (now: number) => {
      paint(now);
      frame = requestAnimationFrame(tick);
    };
    if (still) {
      paint(start);
      const onResize = () => paint(start);
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [words, sky]);

  const tx = (english: string, korean: string) => text(locale, english, korean);
  const doing: Record<BeachMood, string> = {
    sunscreen: tx("Sunny, so they're putting sun cream on each other.", "맑아서 서로 선크림을 발라 주고 있어요."),
    rain: tx("Rain, so they walk under umbrellas, with the odd puddle jump.", "비가 와서 우산을 쓰고 걷다가, 가끔 물웅덩이에 첨벙."),
    stroll: tx("Windy, so they're walking along the shore, hand in hand.", "바람이 불어서 손잡고 백사장을 산책해요."),
    snow: tx("Snow, so it's a snowball fight around their snowman.", "눈이 와서 눈사람을 사이에 두고 눈싸움 중이에요."),
    storm: tx("A thunderstorm, so they huddle under one big umbrella and jump at every flash.", "천둥번개라 큰 우산 하나 아래 꼭 붙어서, 번쩍일 때마다 깜짝 놀라요."),
    fog: tx("Fog, so one brings a lantern to find the other.", "안개가 껴서 등불을 들고 서로를 찾아요."),
    stars: tx("A clear night, so they sit by the fire looking for shooting stars.", "맑은 밤이라 모닥불 옆에서 별똥별을 찾아요."),
    sandcastle: tx("Cloudy, so they're building a sandcastle together.", "흐려서 둘이 모래성을 쌓고 있어요."),
  };

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <p className={styles.now} aria-live="polite">
        <strong>{sky.line}</strong>
        <span>{sky.ready ? doing[beachMood(sky.weather)] : tx("Looking up the weather where you are…", "지금 있는 곳의 날씨를 알아보는 중…")}</span>
      </p>
    </>
  );
}
