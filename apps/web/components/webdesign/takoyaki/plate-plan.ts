/** 0017's rules: which videos go on the plate, how the plate is laid out, where the big window goes. */

export type Video = { id: string; title: string; by: string };

/** Public videos that allow embedding (checked with YouTube's oEmbed on 2027-01-01). */
export const VIDEOS: Video[] = [
  { id: "aqz-KE-bpKQ", title: "Big Buck Bunny", by: "Blender" },
  { id: "9bZkp7q19f0", title: "Gangnam Style", by: "PSY" },
  { id: "IvUU8joBb1Q", title: "Marble Machine", by: "Wintergatan" },
  { id: "LXb3EKWsInQ", title: "Costa Rica in 4K", by: "Jacob + Katie Schwarz" },
  { id: "hFZFjoX2cGg", title: "Backyard Squirrel Maze", by: "Mark Rober" },
  { id: "lLWEXRAnQd0", title: "Island in the Wilderness", by: "Bob Ross" },
  { id: "HEfHFsfGXjs", title: "The most unexpected answer to a counting puzzle", by: "3Blue1Brown" },
  { id: "P73REgj-3UE", title: "Tiled Roof Hut", by: "Primitive Technology" },
  { id: "WhWc3b3KhnY", title: "Spring", by: "Blender Studio" },
  { id: "3P1CnWI62Ik", title: "Feel the Rhythm of Korea: Seoul", by: "VISITKOREA" },
  { id: "eRsGyueVLvQ", title: "Sintel", by: "Blender" },
  { id: "jNQXAC9IVRw", title: "Me at the zoo", by: "jawed" },
  { id: "qybUFnY7Y8w", title: "This Too Shall Pass", by: "OK Go" },
  { id: "uD4izuDMUQA", title: "Timelapse of the Future", by: "melodysheep" },
  { id: "J---aiyznGQ", title: "Keyboard Cat", by: "Keyboard Cat!" },
  { id: "UF8uR6Z6KLc", title: "Stanford Commencement Address, 2005", by: "Stanford" },
  { id: "SkVqJ1SGeL0", title: "Caminandes 3: Llamigos", by: "Blender" },
  { id: "AgpWX18dby4", title: "Open Ocean: 10 Hours", by: "BBC Earth" },
  { id: "0E00Zuayv9Q", title: "PPAP", by: "PIKOTARO" },
  { id: "linlz7-Pnvw", title: "Switzerland in 8K", by: "8K World" },
  { id: "_cMxraX_5RE", title: "Sprite Fright", by: "Blender Studio" },
  { id: "BxV14h0kFs0", title: "This video's title is its view count", by: "Tom Scott" },
  { id: "dMH0bHeiRNg", title: "Evolution of Dance", by: "Judson Laipply" },
  { id: "OnoNITE-CLc", title: "Space Shuttle Launch Audio", by: "indiegun" },
  { id: "iG9CE55wbtY", title: "Do schools kill creativity?", by: "Sir Ken Robinson, TED" },
  { id: "PVGeM40dABA", title: "Coffee Run", by: "Blender Studio" },
  { id: "dQw4w9WgXcQ", title: "Never Gonna Give You Up", by: "Rick Astley" },
  { id: "WUvTyaaNkzM", title: "The essence of calculus", by: "3Blue1Brown" },
  { id: "R6MlUcmOul8", title: "Tears of Steel", by: "Blender" },
  { id: "UXqq0ZvbOnk", title: "Charge", by: "Blender Studio" },
];

/** Balls on one plate. */
export const PLATE = 10;

/** A ball lies raw side up, flies over to become a window, stays open, or flies back. */
export type Side = "raw" | "up" | "open" | "down";

function shuffle<T>(items: T[], random: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * The next plate. Every video comes up once before any repeats, and a new round
 * never starts with what was on the plate just now.
 */
export function nextPlate(rest: Video[], current: Video[], random: () => number): { plate: Video[]; rest: Video[] } {
  let deck = rest;
  if (deck.length < PLATE) {
    const seen = new Set(current.map((video) => video.id));
    deck = [...shuffle(VIDEOS.filter((video) => !seen.has(video.id)), random), ...shuffle(current, random)];
  }
  return { plate: deck.slice(0, PLATE), rest: deck.slice(PLATE) };
}

/** YouTube asks for a player of at least 200×200. */
export const MIN_PLAYER = 200;
export const FRAME = 6;
export const CAPTION = 34;

export type Grid = { cols: number; rows: number; cellW: number; cellH: number; plays: boolean };

/** 5×2 on a wide plate, 2×5 on a tall one. `plays`: a window is big enough to hold a player. */
export function gridFor(width: number, height: number, gap: number): Grid {
  const cols = width >= height ? 5 : 2;
  const rows = PLATE / cols;
  const cellW = Math.max(0, (width - gap * (cols - 1)) / cols);
  const cellH = Math.max(0, (height - gap * (rows - 1)) / rows);
  return { cols, rows, cellW, cellH, plays: cellW - FRAME * 2 >= MIN_PLAYER && cellH - FRAME * 2 - CAPTION >= MIN_PLAYER };
}

/** The enlarged window: the biggest 16:9 picture plus its caption that fits, centred. */
export function bigRect(width: number, height: number, margin: number) {
  const extraH = FRAME * 2 + CAPTION + 10;
  const picture = Math.max(0, Math.min(width - margin * 2 - FRAME * 2, (height - margin * 2 - extraH) * (16 / 9)));
  const w = picture + FRAME * 2;
  const h = (picture * 9) / 16 + extraH;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}
