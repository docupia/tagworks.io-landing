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
  /** Plays a demo until the visitor takes over with mouse, touch or keys. */
  interactive?: boolean;
  /** How to play, shown under an interactive stage. */
  controls?: [english: string, korean: string][];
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
  {
    id: "0002",
    title: ["Toon tag: walk, run, jump", "만화 캐릭터 태기: 걷고, 달리고, 뛰고"],
    summary: [
      "A comic-book playground. A tag-shaped character follows your mouse, walking when it's close and running when it's far, jumps on a click and falls with gravity. Walls, hard landings, # blocks and the spring set off comic effects.",
      "만화책 같은 놀이터. 태그 모양 캐릭터 태기가 마우스를 따라 가까우면 걷고 멀면 달리며, 클릭하면 점프하고 중력으로 떨어져요. 벽, 세게 떨어지기, # 블록, 스프링에 부딪히면 만화 효과가 터져요.",
    ],
    made: "2026-12-18",
    duration: 16,
    poster: 10.2,
    interactive: true,
    controls: [
      ["Point the mouse: the character walks toward it, and runs when it's far away", "마우스를 가리키면 그쪽으로 걷고, 멀리 있으면 달려요"],
      ["Point at the left or right edge to run into the wall", "왼쪽이나 오른쪽 끝을 가리키면 벽까지 달려가요"],
      ["Click to jump. Hold for a higher jump, click again in the air for a double jump", "클릭하면 점프. 길게 누르면 더 높이, 공중에서 한 번 더 누르면 2단 점프"],
      ["Keyboard: arrow keys to move, Shift to run, Space to jump", "키보드: 방향키로 이동, Shift로 달리기, 스페이스로 점프"],
      ["Run into a wall, drop from high up, hit a # block from below or land on the spring", "벽에 부딪히기, 높은 데서 떨어지기, # 블록 아래에서 머리 박기, 스프링 밟기"],
    ],
  },
];

export function isWebdesignId(value: string) {
  return /^\d{4}$/.test(value);
}

export function getWebdesign(id: string) {
  return WEBDESIGNS.find((item) => item.id === id);
}

/** The experiments before and after this one, by number. */
export function webdesignNeighbors(id: string) {
  const ordered = [...WEBDESIGNS].sort((a, b) => a.id.localeCompare(b.id));
  const index = ordered.findIndex((item) => item.id === id);
  return { previous: index > 0 ? ordered[index - 1] : undefined, next: index >= 0 ? ordered[index + 1] : undefined };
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
