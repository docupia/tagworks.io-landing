import { seeded } from "../motion";

/**
 * 0012 — moving type. A title is split into words and letters; each letter gets where it
 * flies to and how it lands, the same every time for the same title.
 */
export type KineticMode = "bubble" | "hand";

export type Letter = { char: string; i: number; dx: number; dy: number; r: number; tilt: number; lift: number };

/** A stable number for a string, so a title always scatters the same way. */
export function hashText(value: string) {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Words of letters. Spaces separate words; letters keep their order index across the title. */
export function splitTitle(title: string, mode: KineticMode): Letter[][] {
  const random = seeded(hashText(`${mode}:${title}`) % 100000);
  const pick = (min: number, max: number) => min + (max - min) * random();
  const sign = () => (random() < 0.5 ? -1 : 1);
  const land = mode === "bubble" ? 9 : 6;
  let i = 0;
  return title.trim().split(/\s+/).filter(Boolean).map((word) => Array.from(word).map((char) => {
    const letter = {
      char,
      i,
      dx: Math.round(sign() * pick(18, 70)),
      dy: Math.round(sign() * pick(12, 46)),
      r: Math.round(sign() * pick(20, 80)),
      tilt: Math.round(sign() * pick(1, land)),
      lift: Math.round(sign() * pick(0, mode === "bubble" ? 4 : 3)),
    };
    i += 1;
    return letter;
  }));
}
