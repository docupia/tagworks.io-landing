/**
 * 0014 — the two friends, drawn in SVG at any age: Bok-hee, who draws, and Man-su, who
 * fixes radios. Original characters in flat webtoon style: ink outlines, flat colour.
 * `y` is where the feet stand, `h` the full height in panel pixels.
 */
export const INK = "#1b1b1f";
const SKIN = "#f6d2b4";
const SKIN_SHADE = "#e9b894";

export type Who = "bok" | "man";
export type Mood = "smile" | "grin" | "calm" | "sad" | "cry" | "open";
export type Arms = "down" | "up" | "hold" | "wave" | "hug";

type Look = { shirt: string; legs: string; hair: string; skirt?: boolean; ribbon?: boolean; gray?: boolean; glasses?: boolean; cap?: boolean };

/** What each of them wears, era by era. */
function lookOf(who: Who, age: number): Look {
  if (who === "bok") {
    if (age < 14) return { shirt: "#e85d4a", legs: "#e85d4a", hair: "#2b1d16", skirt: true, ribbon: true };
    if (age < 20) return { shirt: "#f4f1e8", legs: "#33415c", hair: "#2b1d16", skirt: true };
    if (age < 30) return { shirt: "#f2c14e", legs: "#5b4636", hair: "#2b1d16" };
    if (age < 40) return { shirt: "#7aa37a", legs: "#3d3a4b", hair: "#2b1d16" };
    return { shirt: "#d98c5f", legs: "#3d3a4b", hair: "#3a2c24", gray: true };
  }
  if (age < 14) return { shirt: "#3b6ea8", legs: "#2e3440", hair: "#1e1a18" };
  if (age < 20) return { shirt: "#f4f1e8", legs: "#2e3440", hair: "#1e1a18" };
  if (age < 30) return { shirt: "#4b5d67", legs: "#4b5d67", hair: "#1e1a18", cap: age < 24 };
  if (age < 40) return { shirt: "#4b5d67", legs: "#4b5d67", hair: "#1e1a18" };
  return { shirt: "#5e6b74", legs: "#3b4248", hair: "#6f6a66", gray: true, glasses: true };
}

function Face({ cx, cy, r, mood }: { cx: number; cy: number; r: number; mood: Mood }) {
  const ex = r * 0.36;
  const ey = cy + r * 0.08;
  const eye = (x: number) =>
    mood === "smile" || mood === "grin"
      ? <path d={`M${x - r * 0.12} ${ey} q${r * 0.12} ${-r * 0.14} ${r * 0.24} 0`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      : <ellipse cx={x} cy={ey} rx={r * 0.07} ry={r * 0.1} fill={INK} />;
  const my = cy + r * 0.46;
  const mouth = {
    smile: `M${cx - r * 0.18} ${my - 2} q${r * 0.18} ${r * 0.16} ${r * 0.36} 0`,
    grin: `M${cx - r * 0.22} ${my - 4} q${r * 0.22} ${r * 0.3} ${r * 0.44} 0 z`,
    calm: `M${cx - r * 0.12} ${my} h${r * 0.24}`,
    sad: `M${cx - r * 0.16} ${my + 4} q${r * 0.16} ${-r * 0.14} ${r * 0.32} 0`,
    cry: `M${cx - r * 0.16} ${my + 4} q${r * 0.16} ${-r * 0.14} ${r * 0.32} 0`,
    open: `M${cx - r * 0.1} ${my - 4} a${r * 0.1} ${r * 0.12} 0 1 0 ${r * 0.2} 0 a${r * 0.1} ${r * 0.12} 0 1 0 ${-r * 0.2} 0`,
  }[mood];
  return (
    <g>
      {eye(cx - ex)}
      {eye(cx + ex)}
      <path d={mouth} fill={mood === "grin" || mood === "open" ? "#8a2f2f" : "none"} stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={cx - r * 0.55} cy={cy + r * 0.32} rx={r * 0.14} ry={r * 0.08} fill="#f08a7a" opacity={0.55} />
      <ellipse cx={cx + r * 0.55} cy={cy + r * 0.32} rx={r * 0.14} ry={r * 0.08} fill="#f08a7a" opacity={0.55} />
      {mood === "cry" ? <path d={`M${cx - ex} ${ey + r * 0.14} q-4 ${r * 0.3} 0 ${r * 0.36} q4 -6 0 ${-r * 0.36}`} fill="#7cc4f0" stroke={INK} strokeWidth={2} /> : null}
    </g>
  );
}

/** Bok-hee's hair behind her head (a bob, a ponytail, or shoulder length), drawn before the head so it never covers her face. */
function BackHair({ who, cx, cy, r, look, age }: { who: Who; cx: number; cy: number; r: number; look: Look; age: number }) {
  if (who !== "bok") return null;
  const s = { fill: look.hair, stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const };
  if (age >= 16 && age < 30) {
    return <path d={`M${cx + r * 0.7} ${cy - r * 0.2} q${r * 0.9} ${r * 0.2} ${r * 0.6} ${r * 1.6} q${-r * 0.2} ${-r * 0.9} ${-r * 0.7} ${-r * 1.1} z`} {...s} />;
  }
  const drop = age >= 30 ? 1.3 : 0.9;
  return <path d={`M${cx - r * 1.12} ${cy} q0 ${r * drop} ${r * 0.3} ${r * (drop - 0.05)} h${r * 1.64} q${r * 0.3} 0 ${r * 0.3} ${-r * (drop - 0.05)} z`} {...s} />;
}

function Hair({ who, cx, cy, r, look, age }: { who: Who; cx: number; cy: number; r: number; look: Look; age: number }) {
  const s = { fill: look.hair, stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const };
  if (who === "bok") {
    return (
      <g>
        <path d={`M${cx - r * 1.05} ${cy + r * 0.1} a${r * 1.05} ${r * 1.1} 0 0 1 ${r * 2.1} 0 q${-r * 0.5} ${-r * 0.55} ${-r * 1.2} ${-r * 0.35} q${-r * 0.3} ${r * 0.3} ${-r * 0.9} ${r * 0.35} z`} {...s} />
        {look.gray ? <path d={`M${cx - r * 0.3} ${cy - r * 0.95} q${r * 0.2} ${r * 0.3} ${r * 0.1} ${r * 0.6}`} stroke="#d8d2cc" strokeWidth={3} fill="none" /> : null}
        {look.ribbon ? <path d={`M${cx + r * 0.55} ${cy - r * 0.85} l${r * 0.45} ${-r * 0.3} l0 ${r * 0.55} z M${cx + r * 0.55} ${cy - r * 0.85} l${r * 0.45} ${r * 0.25} l${r * 0.1} ${-r * 0.5} z`} fill="#ff4d4d" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" /> : null}
      </g>
    );
  }
  if (look.cap) {
    return (
      <g>
        <path d={`M${cx - r * 1.02} ${cy - r * 0.05} a${r * 1.02} ${r * 1.02} 0 0 1 ${r * 2.04} 0 z`} fill="#c0392b" stroke={INK} strokeWidth={3} />
        <path d={`M${cx - r * 0.2} ${cy - r * 0.1} h${r * 1.6} q${r * 0.2} ${r * 0.18} 0 ${r * 0.22} h${-r * 1.6} z`} fill="#a93226" stroke={INK} strokeWidth={3} />
      </g>
    );
  }
  const messy = age >= 16;
  return (
    <g>
      <path
        d={messy
          ? `M${cx - r * 1.02} ${cy + r * 0.05} q${-r * 0.1} ${-r * 1.0} ${r * 0.5} ${-r * 1.15} l${r * 0.2} ${-r * 0.2} l${r * 0.15} ${r * 0.18} l${r * 0.3} ${-r * 0.22} l${r * 0.1} ${r * 0.25} q${r * 0.9} ${r * 0.1} ${r * 0.85} ${r * 1.15} q${-r * 0.4} ${-r * 0.55} ${-r * 0.95} ${-r * 0.5} q${-r * 0.5} ${r * 0.1} ${-r * 1.15} ${r * 0.5} z`
          : `M${cx - r * 1.0} ${cy - r * 0.05} a${r * 1.0} ${r * 1.0} 0 0 1 ${r * 2.0} 0 q${-r * 0.5} ${-r * 0.35} ${-r * 1.0} ${-r * 0.3} q${-r * 0.5} 0 ${-r * 1.0} ${r * 0.3} z`}
        {...s}
      />
      {look.glasses ? (
        <g fill="none" stroke={INK} strokeWidth={3}>
          <circle cx={cx - r * 0.36} cy={cy + r * 0.1} r={r * 0.24} />
          <circle cx={cx + r * 0.36} cy={cy + r * 0.1} r={r * 0.24} />
          <path d={`M${cx - r * 0.12} ${cy + r * 0.1} h${r * 0.24}`} />
        </g>
      ) : null}
    </g>
  );
}

export function Person({ x, y, h, who, age, mood = "smile", arms = "down", flip = false }: {
  x: number; y: number; h: number; who: Who; age: number; mood?: Mood; arms?: Arms; flip?: boolean;
}) {
  const look = lookOf(who, age);
  const kid = age < 14;
  const r = h * (kid ? 0.15 : 0.115);
  const cy = y - h + r;
  const neck = cy + r * 0.95;
  const torsoH = h * (kid ? 0.3 : 0.34);
  const torsoW = r * (kid ? 2.1 : 2.2);
  const hip = neck + torsoH;
  const legW = torsoW * 0.32;
  const sx = x - torsoW / 2;
  const shoulderY = neck + r * 0.2;
  const armLen = torsoH * 0.95;
  const stroke = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const arm = (side: -1 | 1) => {
    const ax = x + side * (torsoW / 2 - 2);
    let d: string;
    if (arms === "up" && side === 1) d = `M${ax} ${shoulderY} l${armLen * 0.35} ${-armLen * 0.9}`;
    else if (arms === "wave" && side === 1) d = `M${ax} ${shoulderY} l${armLen * 0.55} ${-armLen * 0.55} l${armLen * 0.1} ${-armLen * 0.35}`;
    else if (arms === "hold") d = `M${ax} ${shoulderY} l${side * armLen * 0.15} ${armLen * 0.5} l${-side * armLen * 0.45} ${armLen * 0.08}`;
    else if (arms === "hug") d = `M${ax} ${shoulderY} l${side * armLen * 0.5} ${armLen * 0.35} l${side * armLen * 0.25} ${-armLen * 0.15}`;
    else d = `M${ax} ${shoulderY} l${side * armLen * 0.2} ${armLen * 0.9}`;
    return <path d={d} fill="none" stroke={look.shirt} strokeWidth={legW * 0.85} strokeLinecap="round" strokeLinejoin="round" />;
  };
  const armOutline = (side: -1 | 1) => {
    const el = arm(side);
    return <path d={el.props.d} fill="none" stroke={INK} strokeWidth={legW * 0.85 + 6} strokeLinecap="round" strokeLinejoin="round" />;
  };
  return (
    <g transform={flip ? `translate(${2 * x} 0) scale(-1 1)` : undefined}>
      {/* Legs. */}
      <rect x={x - legW - 3} y={hip - 6} width={legW} height={y - hip + 6} rx={legW / 2} fill={look.skirt ? SKIN : look.legs} {...stroke} />
      <rect x={x + 3} y={hip - 6} width={legW} height={y - hip + 6} rx={legW / 2} fill={look.skirt ? SKIN : look.legs} {...stroke} />
      <ellipse cx={x - legW / 2 - 3} cy={y} rx={legW * 0.75} ry={legW * 0.35} fill={INK} />
      <ellipse cx={x + legW / 2 + 3} cy={y} rx={legW * 0.75} ry={legW * 0.35} fill={INK} />
      {armOutline(-1)}
      {armOutline(1)}
      {arm(-1)}
      {arm(1)}
      {/* Torso, with a skirt for Bok-hee when young. */}
      <path d={`M${sx} ${neck + 6} q0 -6 6 -6 h${torsoW - 12} q6 0 6 6 v${torsoH - 6} h${-torsoW} z`} fill={look.shirt} {...stroke} />
      {look.skirt ? <path d={`M${sx - 2} ${hip - 10} h${torsoW + 4} l${torsoW * 0.18} ${torsoH * 0.38} h${-torsoW * 1.36} z`} fill={look.legs === "#e85d4a" ? "#c94a3a" : look.legs} {...stroke} /> : null}
      {who === "man" && age >= 20 ? <path d={`M${x - torsoW * 0.22} ${neck + 4} v${torsoH * 0.55} M${x + torsoW * 0.22} ${neck + 4} v${torsoH * 0.55}`} stroke={INK} strokeWidth={3} /> : null}
      {/* Head. */}
      <BackHair who={who} cx={x} cy={cy} r={r} look={look} age={age} />
      <circle cx={x} cy={cy} r={r} fill={SKIN} {...stroke} />
      <path d={`M${x - r * 0.95} ${cy + r * 0.25} a${r} ${r} 0 0 0 ${r * 1.9} 0`} fill={SKIN_SHADE} opacity={0.35} />
      <Hair who={who} cx={x} cy={cy} r={r} look={look} age={age} />
      <Face cx={x} cy={cy} r={r} mood={mood} />
    </g>
  );
}
