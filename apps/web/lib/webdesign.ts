/**
 * Web design experiments (/webdesign/0001, /webdesign/0002 …).
 *
 * Each experiment is a moving page drawn as a pure function of time: the scene gets
 * `t` (seconds) and returns the same picture for the same `t`. The browser plays it
 * on a clock, and a recorder (Remotion, Playwright…) can step it frame by frame with
 * `?t=` or `window.webdesign.seek(seconds)`, so the page doubles as video material.
 *
 * Scenes are drawn on a fixed 1920×1080 stage and scaled to fit.
 */
export type Webdesign = {
  /** Four digits, also the address: /webdesign/0001 */
  id: string;
  /** English and Korean, like works and posts. */
  title: [english: string, korean: string];
  summary: [english: string, korean: string];
  /** Day it was made, YYYY-MM-DD. */
  made: string;
  /** Length of one loop in seconds. */
  duration: number;
  /** Moment shown still when the visitor prefers reduced motion. */
  poster: number;
};

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

export const WEBDESIGNS: Webdesign[] = [
  {
    id: "0001",
    title: ["Tags gather into a page", "태그가 모여 페이지가 된다"],
    summary: [
      "Scattered tags fly together into a headline, then settle into cards on a screen that grows from one column to three.",
      "흩어진 태그가 모여 제목이 되고, 카드로 들어가 1열에서 3열로 넓어지는 화면에 자리 잡습니다.",
    ],
    made: "2026-12-17",
    duration: 13,
    poster: 10,
  },
];

export function isWebdesignId(value: string) {
  return /^\d{4}$/.test(value);
}

export function getWebdesign(id: string) {
  return WEBDESIGNS.find((item) => item.id === id);
}

/** Newest first for the list page. */
export function webdesignsNewestFirst() {
  return [...WEBDESIGNS].sort((a, b) => b.id.localeCompare(a.id));
}

/** `?t=3.5` → 3.5 within the loop; anything else → null. */
export function parseStageTime(value: string | null | undefined, duration: number) {
  if (value == null || value.trim() === "") return null;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds, duration);
}
