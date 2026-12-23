import styles from "./survival-kit.module.css";

export type Bay = "grain" | "greens" | "meat" | "water" | "cloth" | "shelter" | "link" | "ai";
export const BAYS: readonly Bay[] = ["grain", "greens", "meat", "water", "cloth", "shelter", "link", "ai"];

const INK = "#16221d";

function Grain() {
  return (
    <>
      <rect width="300" height="220" fill="#f4e6bd" />
      {[0, 1, 2].map((row) => {
        const floor = 70 + row * 70;
        return (
          <g key={row}>
            <rect x="0" y={floor - 68} width="300" height="5" fill="#fffbe8" />
            <path d={`M0 ${floor - 63}H300L286 ${floor}H14Z`} fill="#fff8d8" opacity=".65" />
            <g className={styles.sway} style={{ animationDelay: `${row * -1.3}s` }}>
              {Array.from({ length: 21 }, (_, k) => {
                const x = 17 + k * 13.3;
                const top = floor - 38 - ((k * 7 + row * 5) % 11);
                const lean = ((k * 5 + row) % 7) - 3;
                const ripe = row === 0 ? "#d79a2b" : row === 1 ? "#b9a53a" : "#7f9b45";
                return (
                  <g key={k}>
                    <path d={`M${x} ${floor - 4}Q${x} ${top + 14} ${x + lean} ${top}`} stroke={ripe} strokeWidth="1.8" fill="none" />
                    <ellipse cx={x + lean * 1.2} cy={top - 3} rx="3.1" ry="8.5" fill={ripe} transform={`rotate(${lean * 5} ${x + lean} ${top})`} />
                  </g>
                );
              })}
            </g>
            <rect x="0" y={floor - 6} width="300" height="9" fill="#5a4630" />
          </g>
        );
      })}
    </>
  );
}

function Greens() {
  const leaf = ["#3f7d3a", "#5b9a45", "#86b84f", "#2f6a4a"];
  return (
    <>
      <rect width="300" height="220" fill="#e2efd6" />
      <rect y="0" width="300" height="6" fill="#fff" />
      {[42, 114, 186, 258].map((x, col) => (
        <g key={x}>
          <rect x={x - 11} y="6" width="22" height="214" rx="4" fill="#fbfdf8" stroke="#b9cbb1" strokeWidth="1.5" />
          {[34, 76, 118, 160, 202].map((y, k) => {
            const side = (k + col) % 2 ? 1 : -1;
            const cx = x + side * 21;
            if ((k * 3 + col) % 5 === 2) {
              return (
                <g key={y}>
                  <path d={`M${x + side * 10} ${y}q${side * 12} -8 ${side * 16} 6`} stroke="#4d7a37" strokeWidth="2.4" fill="none" />
                  <circle cx={cx} cy={y + 6} r="7.5" fill="#d8412f" />
                  <circle cx={cx + side * 9} cy={y + 15} r="6" fill="#e8743c" />
                  <circle cx={cx - 2.5} cy={y + 3.5} r="1.8" fill="#fff" opacity=".7" />
                </g>
              );
            }
            const fill = leaf[(k + col * 2) % 4];
            return (
              <g key={y} transform={`translate(${cx} ${y})`}>
                {[-60, -25, 10, 45].map((a) => <ellipse key={a} cx={side * 5} cy="-2" rx="15" ry="6" fill={fill} opacity=".88" transform={`rotate(${a * side})`} />)}
                <circle r="4" fill="#cfe39a" />
              </g>
            );
          })}
        </g>
      ))}
    </>
  );
}

function Meat() {
  return (
    <>
      <rect width="300" height="220" fill="#f3dcd6" />
      <rect y="186" width="300" height="34" fill="#c9a59c" />
      <rect x="34" y="20" width="150" height="16" rx="4" fill="#8a9690" />
      <rect x="42" y="36" width="134" height="140" fill="#fff" opacity=".75" />
      <rect x="42" y="52" width="134" height="124" fill="#eea79b" />
      <rect x="42" y="52" width="134" height="4" fill="#f8d2ca" />
      {[74, 106, 138].map((y, k) => (
        <g key={y}>
          <path d={`M58 ${y}q12 -12 32 -7t38 0t32 3q6 12 -6 16t-34 2t-36 3t-26 -17z`} fill={["#b93c35", "#c94f43", "#ad332f"][k]} />
          <path d={`M66 ${y + 2}q20 -7 42 -1t44 0M72 ${y + 9}q22 -5 40 0t34 -2`} stroke="#f6c9bd" strokeWidth="1.8" fill="none" />
        </g>
      ))}
      <g className={styles.bubbles} fill="#fff" opacity=".8">
        {[54, 80, 101, 127, 150, 166].map((x, k) => <circle key={x} cx={x} cy={170 - k * 7} r={2 + (k % 3)} />)}
      </g>
      <path d="M50 44v124" stroke="#fff" strokeWidth="5" opacity=".7" />
      <rect x="34" y="176" width="150" height="14" rx="4" fill="#6d7a74" />
      <path d="M184 28h32v36" stroke="#6d7a74" strokeWidth="6" fill="none" />
      <rect x="204" y="64" width="72" height="92" rx="6" fill="#fbf4ef" stroke="#8a9690" strokeWidth="2" />
      <circle cx="240" cy="94" r="19" fill="#fff" stroke={INK} strokeWidth="2.5" />
      <path d="M240 94l9 -11" stroke="#d8412f" strokeWidth="3" strokeLinecap="round" />
      <path d="M216 128h48M216 140h31" stroke="#b58d83" strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

function Water() {
  return (
    <>
      <rect width="300" height="220" fill="#d5e7ee" />
      <rect x="22" y="18" width="92" height="92" rx="8" fill="#f6fbfc" stroke="#7fa3b2" strokeWidth="2" />
      <g className={styles.fan}>
        {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M68 64q-4 -30 14 -35q9 14 -6 34z" fill="#5a8ba0" transform={`rotate(${a} 68 64)`} />)}
      </g>
      <circle cx="68" cy="64" r="7" fill={INK} />
      <path d="M114 40h22M114 60h22M114 80h22" stroke="#9cc0cd" strokeWidth="4" strokeLinecap="round" />
      <path d="M146 24h114v16h-114v16h114v16h-114v16h114" stroke="#b7763c" strokeWidth="6" fill="none" strokeLinejoin="round" />
      <g className={styles.drops} fill="#2f7596">
        {[162, 188, 214, 240].map((x, k) => <path key={x} d={`M${x} ${98 + (k % 2) * 9}q-6 9 0 12q6 -3 0 -12z`} />)}
      </g>
      <rect x="22" y="130" width="256" height="76" rx="8" fill="#f6fbfc" stroke="#7fa3b2" strokeWidth="2" />
      <path className={styles.wave} d="M24 156q16 -8 32 0t32 0t32 0t32 0t32 0t32 0t32 0t28 0V198q0 6 -6 6H30q-6 0 -6 -6z" fill="#3d87a8" />
      <path d="M262 142v52M254 150h8M254 164h8M254 178h8" stroke="#fff" strokeWidth="2" opacity=".85" />
    </>
  );
}

function Cloth() {
  return (
    <>
      <rect width="300" height="220" fill="#e9e1ee" />
      <rect x="18" y="14" width="196" height="8" rx="3" fill="#6b6079" />
      <path d="M26 22v176M206 22v176" stroke="#8b7f9b" strokeWidth="6" />
      <rect x="14" y="198" width="204" height="10" rx="3" fill="#6b6079" />
      {/* The jumper, finished to just under the arms; the rest is still an outline. */}
      <path d="M90 46q26 16 52 0l34 18l-14 40l-14 -6v88H84v-88l-14 6l-14 -40z" fill="none" stroke="#a99bb8" strokeWidth="2" strokeDasharray="4 5" />
      <path d="M90 46q26 16 52 0l34 18l-14 40l-14 -6v26H84v-26l-14 6l-14 -40z" fill="#c25a3c" />
      <path d="M84 104h64M84 112h64M84 120h64M66 70l12 6M166 70l-12 6" stroke="#e8a387" strokeWidth="2" />
      <g className={styles.head}>
        <rect x="100" y="126" width="28" height="13" rx="3" fill={INK} />
        <path d="M110 126l4 -4l4 4z" fill="#d8412f" />
      </g>
      {[["#c25a3c", 44], ["#33566b", 104], ["#e0b04a", 164]].map(([fill, y]) => (
        <g key={fill}>
          <rect x="236" y={Number(y) - 20} width="44" height="6" rx="2" fill="#6b6079" />
          <rect x="241" y={Number(y) - 14} width="34" height="30" fill={String(fill)} />
          <path d={`M241 ${Number(y) - 6}h34M241 ${Number(y) + 2}h34M241 ${Number(y) + 10}h34`} stroke="#fff" opacity=".35" strokeWidth="1.5" />
          <rect x="236" y={Number(y) + 16} width="44" height="6" rx="2" fill="#6b6079" />
        </g>
      ))}
    </>
  );
}

function Shelter() {
  return (
    <>
      <rect width="300" height="220" fill="#f7e3cb" />
      <rect x="28" y="22" width="86" height="62" rx="4" fill="#4d6f86" stroke="#fff" strokeWidth="6" />
      <path d="M31 72l22 -20l16 12l18 -18l24 22v13H31z" fill="#e8eef0" />
      {[40, 58, 76, 95].map((x, k) => <circle key={x} cx={x} cy={32 + (k % 3) * 8} r="1.9" fill="#fff" />)}
      <path d="M232 0v36" stroke={INK} strokeWidth="2.5" />
      <path d="M212 54q20 -36 40 0z" fill="#d8412f" />
      <path d="M212 56h40l40 92h-120z" fill="#fff3c9" opacity=".6" />
      <rect x="22" y="130" width="200" height="20" rx="6" fill="#fdf8ef" />
      <path d="M78 130q60 -22 144 0v18H78z" fill="#33566b" />
      <path d="M100 126v22M132 121v27M164 121v27M196 125v23" stroke="#5a8ba0" strokeWidth="3" />
      <rect x="32" y="116" width="44" height="17" rx="8" fill="#fff" stroke="#d9c7ae" strokeWidth="1.5" />
      <rect x="16" y="150" width="212" height="9" fill="#8b6844" />
      {[22, 74, 126, 178].map((x, k) => (
        <g key={x}>
          <rect x={x} y="168" width="44" height="40" rx="3" fill="#3b4a43" />
          <rect x={x + 7} y="176" width="30" height="24" fill="#1d2823" />
          <rect x={x + 7} y={176 + k * 4} width="30" height={24 - k * 4} fill="#8fbf5a" />
        </g>
      ))}
      <path d="M262 178q-24 -14 -18 -40q20 10 18 40q-6 -32 10 -48q14 22 -10 48q4 -20 22 -22q0 18 -22 22z" fill="#5b9a45" />
      <path d="M243 176h38l-6 32h-26z" fill="#c98a5a" />
    </>
  );
}

function Link() {
  return (
    <>
      <rect width="300" height="220" fill="#dcdff0" />
      <g fill="none" stroke="#4a5796" strokeWidth="4" strokeLinecap="round">
        {[22, 40, 58].map((r, k) => (
          <g key={r} className={styles.signal} style={{ animationDelay: `${k * 0.35}s` }}>
            <path d={`M${84 - r * 0.8} ${50 - r * 0.6}a${r} ${r} 0 0 0 0 ${r * 1.2}`} />
            <path d={`M${84 + r * 0.8} ${50 - r * 0.6}a${r} ${r} 0 0 1 0 ${r * 1.2}`} />
          </g>
        ))}
      </g>
      <path d="M84 50L60 208M84 50l24 158M70 142h28M75 108h18M65 176h38M70 142l33 34M98 142l-33 34" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <circle cx="84" cy="50" r="7" fill="#d8412f" />
      <rect x="164" y="82" width="114" height="126" rx="8" fill="#33405f" />
      <rect x="176" y="94" width="90" height="42" rx="3" fill="#d9f0c7" />
      <path d="M184 118h10l5 -14l8 24l7 -18l5 8h38" stroke="#33566b" strokeWidth="2.5" fill="none" />
      {[190, 221, 252].map((x) => <circle key={x} cx={x} cy="158" r="10" fill="#8d9ac4" stroke="#1f2942" strokeWidth="2" />)}
      <path d="M190 158v-8M221 158l6 -6M252 158l-7 -4" stroke="#1f2942" strokeWidth="2.5" />
      {[182, 190, 198].map((y) => <path key={y} d={`M182 ${y}h78`} stroke="#1f2942" strokeWidth="3" />)}
    </>
  );
}

function Ai() {
  const lines: [string, string][] = [["#d79a2b", "M46 78q24 -20 48 -8t50 -10t54 6t56 -14"], ["#3d87a8", "M46 104q26 8 50 -6t52 8t50 -10t56 4"], ["#d8412f", "M46 124q30 -6 60 0t60 -4t88 2"]];
  return (
    <>
      <rect width="300" height="220" fill="#ece3cd" />
      <rect x="28" y="20" width="244" height="134" rx="8" fill={INK} />
      <path d="M46 134h208M46 108h208M46 82h208M46 56h208" stroke="#33443c" strokeWidth="1.5" />
      {lines.map(([stroke, d]) => <path key={stroke} d={d} stroke={stroke} strokeWidth="3.5" fill="none" strokeLinecap="round" />)}
      <g fill="#e8efe9">
        <circle cx="50" cy="38" r="5" fill="#8fbf5a" className={styles.blink} />
        <rect x="62" y="35" width="66" height="6" rx="3" opacity=".8" />
        <rect x="214" y="35" width="40" height="6" rx="3" opacity=".4" />
      </g>
      <path d="M126 154h48l8 20h-64z" fill="#8a9690" />
      <rect x="28" y="174" width="244" height="32" rx="6" fill="#f7faf8" stroke="#8a9690" strokeWidth="2" />
      {[46, 68, 90, 112, 134, 156].map((x) => <rect key={x} x={x} y="184" width="15" height="12" rx="2" fill="#b9c4be" />)}
      <circle cx="246" cy="190" r="10" fill="#d8412f" />
    </>
  );
}

const ART = { grain: Grain, greens: Greens, meat: Meat, water: Water, cloth: Cloth, shelter: Shelter, link: Link, ai: Ai };

/** One compartment of the kit, drawn straight on. Decorative: the name is always next to it in text. */
export function BayArt({ bay }: { bay: Bay }) {
  const Art = ART[bay];
  return <svg viewBox="0 0 300 220" className={styles.art} aria-hidden="true"><Art /></svg>;
}
