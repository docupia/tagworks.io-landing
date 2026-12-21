import "@fontsource/nanum-pen-script/400.css";
import type { CSSProperties } from "react";
import { splitTitle, type KineticMode } from "./kinetic-plan";
import styles from "./kinetic-title.module.css";

/**
 * A title that scatters and gathers again when its card is hovered or focused.
 *
 * Two copies of the letters: the page's own (`base`, which sets the layout) and the
 * changed one (`alt`, laid over it). On hover the base letters fly apart and fade while
 * the alt letters fly in from the other way and land: in a comic speech bubble
 * ("bubble") or in pen handwriting with a highlighter stroke ("hand").
 *
 * Pure CSS: no script, so it works in server-rendered lists. The card (any ancestor)
 * marks itself with `data-kinetic-host`; `active` forces the changed state. Both drawn
 * copies come from `data-c` through ::before, so the title's text is in the page once
 * (the hidden `sr` copy) for screen readers, search and the link's name.
 */
export function KineticTitle({ text, mode, active = false }: { text: string; mode: KineticMode; active?: boolean }) {
  const words = splitTitle(text, mode);
  const layer = () => words.map((word, w) => (
    <span key={w}>
      {w > 0 ? " " : null}
      <span className={styles.word}>
        {word.map((letter) => (
          <span
            key={letter.i}
            className={styles.letter}
            style={{
              "--i": Math.min(letter.i, 28),
              "--dx": `${letter.dx}px`,
              "--dy": `${letter.dy}px`,
              "--r": `${letter.r}deg`,
              "--tilt": `${letter.tilt}deg`,
              "--lift": `${letter.lift}px`,
            } as CSSProperties}
            data-c={letter.char}
          />
        ))}
      </span>
    </span>
  ));
  return (
    <span className={`${styles.kinetic} ${styles[mode]} ${active ? styles.active : ""}`}>
      <span className={styles.sr}>{text}</span>
      <span className={styles.base} aria-hidden="true">{layer()}</span>
      <span className={styles.alt} aria-hidden="true">{layer()}</span>
    </span>
  );
}
