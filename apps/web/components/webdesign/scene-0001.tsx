import type { CSSProperties } from "react";
import { text, type Locale } from "@/lib/i18n";
import { easeInOutCubic, easeOutBack, easeOutCubic, lerp, progress, seeded } from "./motion";

/**
 * 0001 — Tags gather into a page (13 s loop on a 1920×1080 stage).
 *
 *  0.0–1.6  tags pop up scattered over the stage and drift
 *  1.7–3.4  they line up and the headline rises above them
 *  4.2–5.0  the headline moves to the top, a phone-sized screen appears
 *  4.7–6.5  each tag flies into its card while the phone screen scrolls along
 *  6.6–9.0  the screen widens: 1 column (390px) → 2 (768px) → 3 (1280px)
 *  9.4–11.8 pillar filter: Making, then Enjoying; other cards step back
 * 12.2–13.0 everything fades out, back to the first frame
 */

type Pillar = { en: string; ko: string; color: string; soft: string; art: string };

const PILLARS: Pillar[] = [
  { en: "Making", ko: "만들기", color: "#1d4ed8", soft: "#dbeafe", art: "#60a5fa" },
  { en: "Thinking", ko: "생각하기", color: "#6d28d9", soft: "#ede9fe", art: "#a78bfa" },
  { en: "Enjoying", ko: "즐기기", color: "#c2410c", soft: "#ffedd5", art: "#fb923c" },
  { en: "Working", ko: "일하기", color: "#15803d", soft: "#dcfce7", art: "#4ade80" },
];

const CARD_PILLARS = [0, 1, 2, 3, 0, 2];
const CARD_TECH = ["PWA", "MCP", "CSS", "API", "HTML", "AI"];
const FOCUS = [
  { pillar: 0, start: 9.4, end: 10.6 },
  { pillar: 2, start: 10.6, end: 11.8 },
];

type Layout = { width: number; height: number; cols: number; radius: number; px: number };
const LAYOUTS: Layout[] = [
  { width: 430, height: 740, cols: 1, radius: 44, px: 390 },
  { width: 780, height: 664, cols: 2, radius: 28, px: 768 },
  { width: 1280, height: 470, cols: 3, radius: 18, px: 1280 },
];
const PAD = 24;
const GAP = 20;
const CARD_H = 190;
const CHIP_H = 48;
const CHIP_IN_CARD = 0.82;
const CHIP_Y = 142;
const HEADER_BOTTOM = 284;
const MAX_SCROLL = PAD * 2 + CARD_PILLARS.length * CARD_H + (CARD_PILLARS.length - 1) * GAP - LAYOUTS[0].height;

/** Rough chip width: Hangul is wider than Latin. */
function chipWidth(label: string) {
  return 32 + [...label].reduce((sum, char) => sum + (/[\uac00-\ud7a3]/.test(char) ? 23 : 13.5), 0);
}

function slot(layout: Layout, index: number) {
  const width = (layout.width - PAD * 2 - GAP * (layout.cols - 1)) / layout.cols;
  const col = index % layout.cols;
  const row = Math.floor(index / layout.cols);
  return { x: PAD + col * (width + GAP), y: PAD + row * (CARD_H + GAP), width };
}

/** 0 → 1 → 0 with soft edges. */
function windowed(t: number, start: number, end: number, ramp = 0.3) {
  return Math.min(progress(t, start, start + ramp), 1 - progress(t, end - ramp, end));
}

function chipStyle(kind: "pillar" | "tech", pillar: Pillar, strength = 0): CSSProperties {
  return kind === "pillar"
    ? {
      background: strength > 0 ? `color-mix(in srgb, ${pillar.color} ${Math.round(strength * 100)}%, ${pillar.soft})` : pillar.soft,
      color: strength > 0.5 ? "#fff" : pillar.color,
    }
    : { background: "#f1f5f9", color: "#334155" };
}

export function Scene0001({ t, locale }: { t: number; locale: Locale }) {
  const label = (pillar: Pillar) => `#${text(locale, pillar.en, pillar.ko)}`;

  // Layout morph (each card follows a little later than the one before it).
  const m1 = easeInOutCubic(progress(t, 6.6, 7.4));
  const m2 = easeInOutCubic(progress(t, 8.2, 9.0));
  const mix = (key: "width" | "height" | "radius" | "px", a = m1, b = m2) =>
    lerp(lerp(LAYOUTS[0][key], LAYOUTS[1][key], a), LAYOUTS[2][key], b);
  const frameW = mix("width");
  const frameH = mix("height");
  const frameLeft = 960 - frameW / 2;
  const frameTop = HEADER_BOTTOM + (1040 - HEADER_BOTTOM - frameH) / 2;
  const frameIn = easeOutCubic(progress(t, 4.3, 4.9));
  // The phone screen scrolls so the card a tag is flying to stays in view, then returns.
  const scroll = MAX_SCROLL * easeInOutCubic(progress(t, 5.2, 6.3)) * (1 - easeInOutCubic(progress(t, 6.5, 7.0)));

  const cards = CARD_PILLARS.map((pillarIndex, index) => {
    const a = easeInOutCubic(progress(t, 6.6 + index * 0.03, 7.4 + index * 0.03));
    const b = easeInOutCubic(progress(t, 8.2 + index * 0.03, 9.0 + index * 0.03));
    const s0 = slot(LAYOUTS[0], index);
    const s1 = slot(LAYOUTS[1], index);
    const s2 = slot(LAYOUTS[2], index);
    const x = lerp(lerp(s0.x, s1.x, a), s2.x, b);
    const y = lerp(lerp(s0.y, s1.y, a), s2.y, b) - scroll;
    const width = lerp(lerp(s0.width, s1.width, a), s2.width, b);
    const appear = easeOutCubic(progress(t, 4.5 + index * 0.08, 5.0 + index * 0.08));
    const focused = FOCUS.reduce((sum, focus) => sum + (focus.pillar === pillarIndex ? windowed(t, focus.start, focus.end) : 0), 0);
    const other = FOCUS.reduce((sum, focus) => sum + (focus.pillar !== pillarIndex ? windowed(t, focus.start, focus.end) : 0), 0);
    return { index, pillar: PILLARS[pillarIndex], x, y, width, appear, focused, other };
  });

  // Twelve tags: each card gets its pillar tag and one tech tag.
  const random = seeded(7);
  const chips = cards.flatMap((card) => [
    { kind: "pillar" as const, card, label: label(card.pillar) },
    { kind: "tech" as const, card, label: `#${CARD_TECH[card.index]}` },
  ]).map((chip, index) => ({
    ...chip,
    index,
    width: chipWidth(chip.label),
    startX: 160 + random() * 1560,
    startY: 140 + random() * 780,
    rotate: -28 + random() * 56,
    phase: random() * Math.PI * 2,
  }));
  const lineGap = 14;
  const lineWidth = chips.reduce((sum, chip) => sum + chip.width, 0) + lineGap * (chips.length - 1);
  let lineX = 960 - lineWidth / 2;
  const lineY = 590;

  const words = [text(locale, "Tags gather.", "태그가 모이면"), text(locale, "A page appears.", "페이지가 됩니다")]
    .map((line) => line.split(" "));
  const headMove = easeInOutCubic(progress(t, 4.2, 5.0));
  const headSize = lerp(112, 56, headMove);
  const headTop = lerp(250, 56, headMove);
  const filterIn = easeOutCubic(progress(t, 9.0, 9.4));
  const fade = 1 - progress(t, 12.2, 12.9);

  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade }}>
      {/* Headline */}
      <div style={{ position: "absolute", left: 0, right: 0, top: headTop, textAlign: "center", fontSize: headSize, fontWeight: 800, lineHeight: 1.2, letterSpacing: "-0.03em" }}>
        {words.map((line, lineIndex) => (
          <div key={lineIndex} style={{ color: lineIndex ? "#2563eb" : "#0f172a" }}>
            {line.map((word, wordIndex) => {
              const order = words.slice(0, lineIndex).reduce((sum, previous) => sum + previous.length, 0) + wordIndex;
              const reveal = easeOutCubic(progress(t, 2.4 + order * 0.14, 3.0 + order * 0.14));
              return (
                <span key={wordIndex} style={{ display: "inline-block", margin: "0 0.14em", opacity: reveal, translate: `0 ${(1 - reveal) * 0.5}em` }}>
                  {word}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {/* Pillar filter above the screen */}
      <div style={{ position: "absolute", left: 0, right: 0, top: frameTop - 66, display: "flex", justifyContent: "center", gap: 12, opacity: filterIn, translate: `0 ${(1 - filterIn) * 16}px` }}>
        {PILLARS.map((pillar, pillarIndex) => {
          const strength = FOCUS.reduce((sum, focus) => sum + (focus.pillar === pillarIndex ? windowed(t, focus.start, focus.end) : 0), 0);
          return (
            <span key={pillar.en} style={{ ...chipStyle("pillar", pillar, strength), height: CHIP_H - 6, padding: "0 18px", borderRadius: 999, display: "inline-flex", alignItems: "center", fontSize: 21, fontWeight: 700 }}>
              {label(pillar)}
            </span>
          );
        })}
      </div>

      {/* The screen: phone → tablet → desktop */}
      <div style={{
        position: "absolute", left: frameLeft, top: frameTop, width: frameW, height: frameH,
        borderRadius: mix("radius"), background: "#fff", overflow: "hidden",
        border: "2px solid #cbd5e1", boxShadow: "0 30px 80px rgba(15, 23, 42, 0.12)",
        opacity: frameIn, scale: String(lerp(0.94, 1, frameIn)),
      }}>
        {cards.map((card) => (
          <div key={card.index} style={{
            position: "absolute", left: card.x, top: card.y - card.focused * 10, width: card.width, height: CARD_H,
            borderRadius: 16, background: "#fff", border: `2px solid ${card.focused > 0.5 ? card.pillar.color : "#e2e8f0"}`,
            boxShadow: card.focused > 0 ? `0 ${16 * card.focused}px ${40 * card.focused}px rgba(15, 23, 42, ${0.12 * card.focused})` : "none",
            opacity: card.appear * (1 - 0.7 * card.other), scale: String(lerp(0.9, 1, card.appear) * (1 - 0.03 * card.other)),
          }}>
            <div style={{ position: "absolute", left: 14, right: 14, top: 14, height: 78, borderRadius: 12, background: `linear-gradient(120deg, ${card.pillar.soft}, ${card.pillar.art})` }} />
            <div style={{ position: "absolute", left: 20, top: 102, fontSize: 24, fontWeight: 800, color: "#0f172a" }}>
              {text(locale, card.pillar.en, card.pillar.ko)}
            </div>
            {chips.filter((chip) => chip.card.index === card.index).map((chip) => {
              const arrived = progress(t, 4.7 + chip.index * 0.11 + 0.7, 4.7 + chip.index * 0.11 + 0.72);
              const offset = chip.kind === "tech" ? (chips[chip.index - 1].width + 10) * CHIP_IN_CARD : 0;
              return (
                <span key={chip.index} style={{
                  ...chipStyle(chip.kind, chip.card.pillar, chip.kind === "pillar" ? card.focused : 0),
                  position: "absolute", left: 20 + offset, top: CHIP_Y, height: CHIP_H, width: chip.width, borderRadius: 999,
                  display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700,
                  transformOrigin: "0 0", scale: String(CHIP_IN_CARD), opacity: arrived,
                }}>
                  {chip.label}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {/* Screen width under the frame */}
      <div style={{ position: "absolute", left: 0, right: 0, top: frameTop + frameH + 14, textAlign: "center", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 22, color: "#64748b", opacity: frameIn * (1 - filterIn * 0.4) }}>
        {Math.round(mix("px"))}px
      </div>

      {/* Flying tags: scattered → one line → into their cards */}
      {chips.map((chip) => {
        const pop = progress(t, 0.15 + chip.index * 0.07, 0.65 + chip.index * 0.07);
        const gather = easeInOutCubic(progress(t, 1.7 + chip.index * 0.04, 2.6 + chip.index * 0.04));
        const leave = 4.7 + chip.index * 0.11;
        const fly = easeInOutCubic(progress(t, leave, leave + 0.7));
        const arrived = progress(t, leave + 0.7, leave + 0.72);
        const drift = 1 - gather;
        const scatterX = chip.startX + Math.sin(t * 1.3 + chip.phase) * 14 * drift;
        const scatterY = chip.startY + Math.cos(t * 1.1 + chip.phase) * 10 * drift;
        const inLineX = lineX;
        lineX += chip.width + lineGap;
        const card = chip.card;
        const offset = chip.kind === "tech" ? (chips[chip.index - 1].width + 10) * CHIP_IN_CARD : 0;
        const targetX = frameLeft + card.x + 20 + offset;
        const targetY = frameTop + card.y + CHIP_Y;
        const x = lerp(lerp(scatterX, inLineX, gather), targetX, fly);
        const y = lerp(lerp(scatterY, lineY, gather), targetY, fly) - Math.sin(fly * Math.PI) * 120;
        if (arrived >= 1) return null;
        return (
          <span key={chip.index} style={{
            ...chipStyle(chip.kind, card.pillar),
            position: "absolute", left: x, top: y, width: chip.width, height: CHIP_H, borderRadius: 999,
            display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700,
            boxShadow: `0 10px 24px rgba(15, 23, 42, ${0.1 * (1 - fly)})`,
            transformOrigin: "0 0", rotate: `${lerp(chip.rotate, 0, gather)}deg`,
            scale: String(easeOutBack(pop) * lerp(1, CHIP_IN_CARD, fly)), opacity: Math.min(1, pop * 3) * (1 - arrived),
          }}>
            {chip.label}
          </span>
        );
      })}
    </div>
  );
}
