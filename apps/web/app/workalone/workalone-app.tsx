"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { text, type Locale } from "@/lib/i18n";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";
import { useFitScale } from "@/components/webdesign/fit";
import { Scene0004 } from "@/components/webdesign/scene-0004";
import styles from "./workalone.module.css";

/** The 0004 office, filling the app area, always live and saved on this device. */
export function WorkAloneApp({ locale }: { locale: Locale }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const boxRef = useRef<HTMLDivElement>(null);
  const scale = useFitScale(boxRef);
  // On a small screen the stage is too small to type into: the window moves above it, at normal size.
  const [formSpot, setFormSpot] = useState<HTMLDivElement | null>(null);
  const outside = scale > 0 && scale < 0.42;
  return (
    <main id="main" className={styles.app}>
      <header className={styles.head}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{tx("Work Alone", "나홀로 일해")}</h1>
          <span className={styles.beta}>{tx("Beta", "베타")}</span>
        </div>
        <p className={styles.note}>
          {tx(
            "No account needed. Your list is saved in this browser on this device; clearing site data erases it.",
            "계정 없이 써요. 할 일은 이 기기의 브라우저에 저장되고, 사이트 데이터를 지우면 함께 지워져요.",
          )}{" "}
          <Link prefetch={false} href="/labs/workalone">{tx("How it works", "사용법")}</Link>
        </p>
      </header>
      <div ref={setFormSpot} className={styles.formSpot} hidden={!outside} />
      <div ref={boxRef} className={styles.box}>
        <div
          className={styles.stage}
          style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, transform: `translate(-50%, -50%) scale(${scale})`, visibility: scale ? "visible" : "hidden" }}
        >
          <Scene0004 t={0} locale={locale} playing app formTarget={outside ? formSpot : null} />
        </div>
      </div>
    </main>
  );
}
