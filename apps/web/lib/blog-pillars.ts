// The four pillars of the site (brand decision, 2026-12-10), as blog tags.
// Every post carries at least one pillar tag (tests/blog.test.ts checks this).
// Flow of the site: enjoying and thinking (why people stay) → making (showing the work) → working (working together).
//
//   making    #만들기  #제작기 #API #AI와일하기         → also /works
//   thinking  #생각    #법과철학 #미래 #회고
//   enjoying  #취향    #야구 #덤벨 #음악 #드라마 #예능  → recorded with TagWorks Notes
//   working   #효율화  #사례                           → also /consulting

import type { BlogPost } from "./blog-posts";
import { classifyTag, tagQueryToken } from "./tags";

export type PillarId = "making" | "thinking" | "enjoying" | "working";

export interface Pillar {
  id: PillarId;
  /** The pillar's own tag, as written on posts. */
  tag: string;
  name: [english: string, korean: string];
  /** Tags that belong under this pillar (the pillar tag first). */
  tags: string[];
}

export const PILLARS: Pillar[] = [
  { id: "making", tag: "만들기", name: ["Making", "만들기"], tags: ["만들기", "제작기", "API", "AI와일하기"] },
  { id: "thinking", tag: "생각", name: ["Thinking", "생각하기"], tags: ["생각", "법과철학", "미래", "회고"] },
  { id: "enjoying", tag: "취향", name: ["Enjoying", "즐기기"], tags: ["취향", "야구", "덤벨", "음악", "드라마", "예능"] },
  { id: "working", tag: "효율화", name: ["Working", "일하기"], tags: ["효율화", "사례"] },
];

/** The tag engine's key for a label (plain tags are matched by key, not spelling). */
export function tagKey(label: string): string {
  // The leading "#" keeps the label literal, so the date is irrelevant.
  const tag = classifyTag(`#${label}`, { today: "2026-01-01" });
  return tag?.kind === "plain" ? tag.key : label.toLowerCase();
}

/** Query token that filters /blog to one pillar. */
export function pillarToken(pillar: Pillar): string {
  return tagQueryToken(tagKey(pillar.tag));
}

/** Pillars a post belongs to (by its pillar tags), in pillar order. */
export function postPillars(post: BlogPost): Pillar[] {
  const keys = new Set(post.tags.map(tagKey));
  return PILLARS.filter((pillar) => keys.has(tagKey(pillar.tag)));
}

/** Keys of the four pillar tags (shown in their own row on /blog, not among topics). */
export const PILLAR_TAG_KEYS = new Set(PILLARS.map((pillar) => tagKey(pillar.tag)));
