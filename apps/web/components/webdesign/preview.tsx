"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import { useFitScale } from "./fit";
import { SCENES } from "./scenes";
import styles from "./gallery.module.css";

/**
 * A still of one experiment at its poster moment, for the galleries. Drawn only once it
 * scrolls near the screen, and inert: no clock, no input, nothing to focus.
 */
export function WebdesignPreview({ id, poster, locale }: { id: string; poster: number; locale: Locale }) {
  const Scene = SCENES[id];
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const scale = useFitScale(boxRef, [near]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || near) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true);
    }, { rootMargin: "300px" });
    observer.observe(box);
    return () => observer.disconnect();
  }, [near]);

  return (
    <div ref={boxRef} className={styles.preview} inert aria-hidden="true">
      {near && Scene ? (
        <div className={styles.previewStage}
          style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, scale: String(scale), visibility: scale ? "visible" : "hidden" }}>
          <Scene t={poster} locale={locale} playing={false} still />
        </div>
      ) : null}
    </div>
  );
}
