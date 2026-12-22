import type { ReactNode } from "react";
import { INK, Person } from "./people";

/**
 * 0014 — the sixteen cuts of "The Light at the End of the Alley", an original story.
 * Each cut is one SVG, 600 wide and `h` tall. Words (captions, speech) are laid over it as
 * real text by the page, at the positions given here in percent of the cut.
 */
export type Speech = { who: "bok" | "man" | "radio"; key: string; x: number; y: number; tail?: "left" | "right" | "down" };
export type Cut = { year: number; h: number; caption: string; speech?: Speech[]; art: ReactNode; image?: { src: string; credit: string } };

const W = 600;
const ink = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

const Rain = ({ h, n = 40, seed = 1 }: { h: number; n?: number; seed?: number }) => (
  <g stroke="#cfe3f2" strokeWidth={2} opacity={0.75}>
    {Array.from({ length: n }, (_, i) => {
      const x = (i * 97 + seed * 31) % W;
      const y = (i * 53 + seed * 17) % h;
      return <path key={i} d={`M${x} ${y} l-8 22`} />;
    })}
  </g>
);

const Stars = ({ h, n = 30 }: { h: number; n?: number }) => (
  <g fill="#fff6c2">
    {Array.from({ length: n }, (_, i) => <circle key={i} cx={(i * 131) % W} cy={(i * 71) % (h * 0.45)} r={i % 4 === 0 ? 2.6 : 1.4} />)}
  </g>
);

/** A chalk star like the one Bok-hee draws on the wall. */
const ChalkStar = ({ x, y, r, color = "#fdfaf0", width = 5 }: { x: number; y: number; r: number; color?: string; width?: number }) => {
  const p = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  return <polygon points={p} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />;
};

const Radio = ({ x, y, s = 1, open = false }: { x: number; y: number; s?: number; open?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-60} y={-40} width={120} height={80} rx={12} fill="#b07a4f" {...ink} />
    <circle cx={-26} cy={0} r={22} fill="#e8d8b8" {...ink} />
    {[-8, 0, 8].map((d) => <path key={d} d={`M-40 ${d} h28`} stroke={INK} strokeWidth={2} />)}
    <rect x={8} y={-22} width={40} height={16} rx={3} fill="#fff6c2" {...ink} />
    <circle cx={18} cy={18} r={7} fill={INK} />
    <circle cx={40} cy={18} r={7} fill={INK} />
    <path d="M40 -40 l20 -36" {...ink} />
    {open ? <path d="M-60 -40 l-16 -22 M-50 -44 l-6 -26" stroke="#ffd23f" strokeWidth={4} /> : null}
  </g>
);

const Book = ({ x, y, s = 1, tilt = 0 }: { x: number; y: number; s?: number; tilt?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
    <rect x={-46} y={-60} width={92} height={120} rx={4} fill="#1f2a57" {...ink} />
    <rect x={-46} y={-60} width={10} height={120} fill="#141a3a" {...ink} />
    <ChalkStar x={6} y={-14} r={24} width={4} />
    <path d="M-22 30 h56 M-14 42 h40" stroke="#fdfaf0" strokeWidth={4} strokeLinecap="round" />
  </g>
);

const Ground = ({ h, color = "#6b5a4e", top = 0.82 }: { h: number; color?: string; top?: number }) => (
  <rect x={0} y={h * top} width={W} height={h * (1 - top)} fill={color} stroke={INK} strokeWidth={3} />
);

/** An old shop front: awning, window, sign. */
const ShopFront = ({ h, sign, awning = "#c0392b", windowFill = "#ffe8a8" }: { h: number; sign: string; awning?: string; windowFill?: string }) => (
  <g>
    <rect x={40} y={h * 0.12} width={520} height={h * 0.7} fill="#e9dcc4" {...ink} />
    <rect x={70} y={h * 0.16} width={460} height={56} fill="#2b3a67" {...ink} />
    <text x={300} y={h * 0.16 + 38} textAnchor="middle" fill="#fff6c2" fontSize={30} fontWeight={900} fontFamily="system-ui, sans-serif">{sign}</text>
    <path d={`M40 ${h * 0.16 + 70} h520 l-20 46 h-480 z`} fill={awning} {...ink} />
    {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${70 + i * 60} ${h * 0.16 + 70} l-6 46`} stroke="#fff" strokeWidth={10} opacity={0.6} />)}
    <rect x={80} y={h * 0.16 + 136} width={300} height={h * 0.3} fill={windowFill} {...ink} />
    <rect x={400} y={h * 0.16 + 136} width={120} height={h * 0.5} fill="#7a5a3c" {...ink} />
  </g>
);

export const CUTS: Cut[] = [
  // 1. 1968, a rainy alley: Bok-hee draws a chalk star.
  {
    year: 1968, h: 720, caption: "c1",
    speech: [{ who: "bok", key: "s1", x: 58, y: 26, tail: "down" }],
    art: (
      <g>
        <rect width={W} height={720} fill="#3c4a63" />
        <rect x={0} y={60} width={W} height={520} fill="#8c8476" {...ink} />
        {Array.from({ length: 6 }, (_, r) => Array.from({ length: 5 }, (_, c) => (
          <rect key={`${r}-${c}`} x={(r % 2) * 60 + c * 120 - 30} y={70 + r * 80} width={116} height={76} fill="#9a9183" stroke="#6f685d" strokeWidth={3} />
        )))}
        <ChalkStar x={330} y={260} r={70} />
        <ChalkStar x={460} y={190} r={26} width={4} />
        <Ground h={720} color="#4a4038" />
        <Rain h={720} n={46} seed={2} />
        <Person x={210} y={640} h={240} who="bok" age={8} arms="up" mood="smile" />
      </g>
    ),
  },
  // 2. Man-su beside her with a broken radio.
  {
    year: 1968, h: 560, caption: "c2",
    speech: [{ who: "man", key: "s2", x: 40, y: 18, tail: "down" }],
    art: (
      <g>
        <rect width={W} height={560} fill="#3c4a63" />
        <rect x={0} y={40} width={W} height={400} fill="#8c8476" {...ink} />
        <ChalkStar x={470} y={150} r={54} />
        <Ground h={560} color="#4a4038" top={0.78} />
        <Rain h={560} n={30} seed={5} />
        <Person x={300} y={520} h={230} who="man" age={8} arms="hold" mood="grin" />
        <Radio x={300} y={410} s={0.75} />
        <Person x={470} y={530} h={200} who="bok" age={8} mood="open" flip />
      </g>
    ),
  },
  // 3. 1972, the stationery shop window: crayons.
  {
    year: 1972, h: 640, caption: "c3",
    art: (
      <g>
        <rect width={W} height={640} fill="#f5e6c8" />
        <ShopFront h={640} sign="문방구" awning="#2f8f5b" />
        <g transform="translate(150 330)">
          <rect x={0} y={0} width={180} height={110} rx={6} fill="#ffd23f" {...ink} />
          {["#e74c3c", "#e67e22", "#f1c40f", "#2ecc71", "#3498db", "#9b59b6", "#1b1b1f"].map((c, i) => (
            <rect key={c} x={16 + i * 22} y={-34} width={16} height={60} rx={4} fill={c} {...ink} />
          ))}
          <text x={90} y={82} textAnchor="middle" fontSize={22} fontWeight={900} fill={INK} fontFamily="system-ui, sans-serif">₩300</text>
        </g>
        <Ground h={640} color="#b59b7c" top={0.86} />
        <Person x={210} y={610} h={250} who="bok" age={12} mood="calm" />
        <Person x={330} y={612} h={262} who="man" age={12} mood="calm" />
      </g>
    ),
  },
  // 4. He holds out every coin.
  {
    year: 1972, h: 600, caption: "c4",
    speech: [{ who: "bok", key: "s3", x: 8, y: 14, tail: "down" }, { who: "man", key: "s4", x: 58, y: 8, tail: "down" }],
    art: (
      <g>
        <rect width={W} height={600} fill="#ffcf8a" />
        <circle cx={300} cy={300} r={240} fill="#ffdfa8" />
        {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M300 300 L${300 + Math.cos(i / 16 * Math.PI * 2) * 420} ${300 + Math.sin(i / 16 * Math.PI * 2) * 420}`} stroke="#ffe8c2" strokeWidth={14} />)}
        <Person x={170} y={590} h={320} who="bok" age={12} mood="cry" />
        <Person x={420} y={590} h={336} who="man" age={12} arms="hold" mood="smile" flip />
        {[[300, 410], [322, 402], [312, 388]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={12} fill="#d9a441" {...ink} />)}
      </g>
    ),
  },
  // 5. 1976, the notebook goes into the stove.
  {
    year: 1976, h: 620, caption: "c5",
    art: (
      <g>
        <rect width={W} height={620} fill="#2a1a14" />
        <rect x={120} y={260} width={360} height={260} rx={20} fill="#5a3a2a" {...ink} />
        <path d="M200 520 v-120 a100 100 0 0 1 200 0 v120 z" fill="#140c08" {...ink} />
        <path d="M230 520 q20 -120 60 -150 q-10 60 30 80 q10 -50 40 -70 q20 80 -10 140 z" fill="#ff8a2b" {...ink} />
        <path d="M262 520 q10 -60 34 -80 q0 40 24 50 q6 -24 18 -36 q8 40 -10 66 z" fill="#ffd23f" />
        <g transform="translate(300 420) rotate(-14)">
          <rect x={-60} y={-40} width={120} height={80} fill="#f4f1e8" {...ink} />
          <ChalkStar x={-18} y={-6} r={18} color="#1b1b1f" width={3} />
          <path d="M14 -16 h30 M14 -2 h26 M14 12 h30" stroke={INK} strokeWidth={3} />
        </g>
        {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={240 + i * 18} cy={250 - (i % 3) * 40} r={3} fill="#ffb347" />)}
        <rect x={0} y={520} width={W} height={100} fill="#3a2a22" {...ink} />
      </g>
    ),
  },
  // 6. That night on the roof: a new notebook, left without a word.
  {
    year: 1976, h: 700, caption: "c6",
    art: (
      <g>
        <rect width={W} height={700} fill="#16204a" />
        <Stars h={700} n={36} />
        <circle cx={480} cy={110} r={44} fill="#fff6c2" stroke={INK} strokeWidth={3} />
        {[[0, 380, 110], [100, 330, 90], [200, 400, 120], [330, 350, 80], [420, 420, 180]].map(([x, y, w], i) => (
          <rect key={i} x={x} y={y} width={w} height={700 - y} fill="#232d5c" stroke={INK} strokeWidth={3} />
        ))}
        <rect x={0} y={520} width={W} height={180} fill="#3b3f5c" {...ink} />
        <Person x={200} y={640} h={300} who="bok" age={16} mood="sad" />
        <Person x={500} y={640} h={316} who="man" age={16} mood="calm" flip />
        <g transform="translate(330 610) rotate(-6)">
          <rect x={-44} y={-30} width={88} height={60} fill="#fdfaf0" {...ink} />
          <path d="M-44 -30 l88 0" stroke="#ff4d4d" strokeWidth={6} />
        </g>
      </g>
    ),
  },
  // 7. 1980, the dawn train to Seoul.
  {
    year: 1980, h: 560, caption: "c7",
    speech: [{ who: "man", key: "s5", x: 54, y: 12, tail: "down" }],
    art: (
      <g>
        <rect width={W} height={560} fill="#f4a76f" />
        <rect y={0} width={W} height={220} fill="#f7c59f" />
        <circle cx={120} cy={210} r={60} fill="#ffe3a0" />
        <rect x={-10} y={170} width={360} height={260} rx={30} fill="#2f6f5b" {...ink} />
        {[20, 120, 220].map((x) => <rect key={x} x={x} y={200} width={80} height={90} rx={10} fill="#ffe8a8" {...ink} />)}
        <Person x={160} y={300} h={140} who="bok" age={20} mood="sad" arms="wave" />
        <rect x={0} y={430} width={W} height={130} fill="#8a7d70" {...ink} />
        <path d="M0 470 h600" stroke={INK} strokeWidth={6} />
        <Person x={470} y={545} h={330} who="man" age={20} mood="smile" arms="wave" flip />
      </g>
    ),
  },
  // 8. He never came: the shop, his father's chair.
  {
    year: 1980, h: 620, caption: "c8",
    art: (
      <g>
        <rect width={W} height={620} fill="#d8cfc0" />
        <ShopFront h={620} sign="만수 라디오" awning="#c0392b" windowFill="#cfd8e2" />
        <Radio x={170} y={360} s={0.7} />
        <Radio x={290} y={380} s={0.6} />
        <Ground h={620} color="#9b8f82" top={0.85} />
        <Person x={470} y={600} h={300} who="man" age={21} mood="calm" />
        <Rain h={620} n={24} seed={8} />
      </g>
    ),
  },
  // 9. 1985, a hundred doors.
  {
    year: 1985, h: 760, caption: "c9",
    art: (
      <g>
        <rect width={W} height={760} fill="#e9e4da" />
        {Array.from({ length: 4 }, (_, r) => Array.from({ length: 3 }, (_, c) => (
          <g key={`${r}${c}`} transform={`translate(${60 + c * 170} ${40 + r * 150})`}>
            <rect width={130} height={130} fill={["#7a5a3c", "#5b6b7a", "#8a4b3c"][(r + c) % 3]} {...ink} />
            <circle cx={104} cy={70} r={6} fill="#ffd23f" {...ink} />
            <rect x={30} y={18} width={70} height={22} fill="#fdfaf0" {...ink} />
          </g>
        )))}
        <rect x={0} y={640} width={W} height={120} fill="#bfb6a8" {...ink} />
        <Person x={300} y={740} h={300} who="bok" age={25} mood="calm" arms="hold" />
        <g transform="translate(300 640)"><rect x={-44} y={-30} width={88} height={60} fill="#f4f1e8" {...ink} /></g>
      </g>
    ),
  },
  // 10. The pay phone, and a radio playing down the line.
  {
    year: 1985, h: 700, caption: "c10",
    speech: [{ who: "bok", key: "s6", x: 6, y: 16, tail: "right" }, { who: "radio", key: "s7", x: 46, y: 60, tail: "left" }],
    art: (
      <g>
        <rect width={W} height={700} fill="#101a3a" />
        <Rain h={700} n={50} seed={11} />
        <rect x={40} y={60} width={300} height={600} rx={16} fill="#c0392b" {...ink} />
        <rect x={64} y={90} width={252} height={540} fill="#ffe8a8" opacity={0.92} {...ink} />
        <rect x={210} y={200} width={80} height={130} rx={8} fill="#5a5f6b" {...ink} />
        <path d="M232 220 q-30 20 -60 80" stroke={INK} strokeWidth={6} fill="none" />
        <Person x={170} y={620} h={330} who="bok" age={25} mood="cry" arms="hold" />
        <g transform="translate(470 520)">
          <path d="M-130 -40 q60 -60 120 0" fill="none" stroke="#ffd23f" strokeWidth={4} strokeDasharray="10 10" />
          <Radio x={0} y={40} s={0.8} open />
        </g>
      </g>
    ),
  },
  // 11. 1989, the first book.
  {
    year: 1989, h: 640, caption: "c11",
    art: (
      <g>
        <rect width={W} height={640} fill="#fdf3dc" />
        {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={(i * 113) % W} cy={(i * 59) % 640} r={8} fill="#ffd23f" opacity={0.6} />)}
        <Book x={300} y={300} s={2.1} tilt={-4} />
        <Person x={130} y={630} h={250} who="bok" age={29} mood="grin" arms="up" />
      </g>
    ),
  },
  // 12. Unsold, except in one shop window back home.
  {
    year: 1989, h: 600, caption: "c12",
    art: (
      <g>
        <rect width={W} height={600} fill="#1f2a44" />
        <rect x={60} y={60} width={480} height={420} fill="#ffe8a8" {...ink} />
        <path d="M60 60 h480 v40 h-480 z" fill="#2b3a67" {...ink} />
        <text x={300} y={88} textAnchor="middle" fill="#fff6c2" fontSize={22} fontWeight={900} fontFamily="system-ui, sans-serif">만수 라디오</text>
        <Radio x={170} y={380} s={0.8} />
        <Book x={390} y={340} s={1.1} tilt={6} />
        <Book x={460} y={350} s={1.0} tilt={-8} />
        <path d="M60 480 h480" stroke={INK} strokeWidth={6} />
        <text x={300} y={560} textAnchor="middle" fill="#8fa2c8" fontSize={20} fontWeight={800} fontFamily="system-ui, sans-serif">1989 · 1990 · 1991 · 1992 · 1993 · 1994</text>
      </g>
    ),
  },
  // 13. 1995, she pushes the shop door open.
  {
    year: 1995, h: 680, caption: "c13",
    art: (
      <g>
        <rect width={W} height={680} fill="#e7d7bd" />
        <rect x={150} y={80} width={300} height={520} fill="#7a5a3c" {...ink} />
        <path d="M150 80 l120 40 v520 l-120 -40 z" fill="#5e4430" {...ink} />
        <rect x={290} y={120} width={150} height={480} fill="#ffe8a8" {...ink} />
        <circle cx={256} cy={360} r={8} fill="#ffd23f" {...ink} />
        <Ground h={680} color="#a8977f" top={0.88} />
        <Person x={370} y={650} h={340} who="bok" age={35} mood="open" />
      </g>
    ),
  },
  // 14. Over a thousand copies, stacked in the back.
  {
    year: 1995, h: 760, caption: "c14",
    speech: [{ who: "man", key: "s8", x: 50, y: 6, tail: "down" }],
    art: (
      <g>
        <rect width={W} height={760} fill="#3a2f28" />
        {Array.from({ length: 6 }, (_, c) => Array.from({ length: 11 }, (_, r) => (
          <rect key={`${c}${r}`} x={30 + c * 92} y={700 - (r + 1) * 52} width={84} height={50} fill="#1f2a57" stroke={INK} strokeWidth={3} />
        )))}
        {Array.from({ length: 6 }, (_, c) => <ChalkStar key={c} x={72 + c * 92} y={700 - 11 * 52 + 24} r={12} width={3} />)}
        <rect x={0} y={700} width={W} height={60} fill="#5a4a3c" {...ink} />
        <Person x={150} y={750} h={350} who="bok" age={35} mood="cry" />
        <Person x={430} y={750} h={366} who="man" age={35} mood="smile" flip />
      </g>
    ),
  },
  // 15. 2008, the alley wall is her mural; his radio plays.
  {
    year: 2008, h: 720, caption: "c15",
    art: (
      <g>
        <rect width={W} height={720} fill="#8fc6e8" />
        <rect x={0} y={60} width={W} height={520} fill="#f4ead6" {...ink} />
        <circle cx={150} cy={200} r={90} fill="#ffd23f" opacity={0.85} />
        <path d="M0 470 q150 -120 300 -40 t300 -30 v180 h-600 z" fill="#7ac29a" />
        {[[120, 180, 50], [300, 150, 34], [460, 230, 60], [380, 360, 26], [220, 320, 30]].map(([x, y, r], i) => (
          <ChalkStar key={i} x={x} y={y} r={r} color={["#ff4d4d", "#2563eb", "#ea580c", "#7c3aed", "#16a34a"][i]} width={6} />
        ))}
        <Ground h={720} color="#6b5a4e" />
        <Person x={180} y={680} h={330} who="bok" age={48} mood="smile" arms="up" />
        <Person x={430} y={684} h={344} who="man" age={48} mood="grin" arms="hold" flip />
        <Radio x={430} y={560} s={0.6} open />
        {[0, 1, 2].map((i) => <text key={i} x={470 + i * 30} y={470 - i * 34} fontSize={34} fill={INK}>♪</text>)}
      </g>
    ),
  },
  // 16. The star, singing.
  {
    year: 2008, h: 640, caption: "c16",
    art: (
      <g>
        <rect width={W} height={640} fill="#0f1236" />
        <Stars h={640} n={50} />
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={`M300 300 L${300 + Math.cos((i / 14) * Math.PI * 2) * 420} ${300 + Math.sin((i / 14) * Math.PI * 2) * 420}`} stroke="#ffd23f" strokeWidth={6} opacity={0.35} />
        ))}
        <ChalkStar x={300} y={300} r={150} color="#fff6c2" width={10} />
        {[0, 1, 2, 3].map((i) => <text key={i} x={140 + i * 100} y={540 - (i % 2) * 30} fontSize={44} fill="#fff6c2">♪</text>)}
      </g>
    ),
  },
];
