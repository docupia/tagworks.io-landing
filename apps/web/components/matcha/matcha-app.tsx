"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { text, type Locale } from "@/lib/i18n";
import { MatchaBowl, type BowlReport } from "./matcha-bowl";
import { MatchaTitle } from "./matcha-title";
import styles from "./matcha.module.css";

/**
 * TagWorks Matcha: a made-up tea brand for a Web Design Lab page.
 * First the name fills with matcha; then you whisk your own bowl.
 */
export function MatchaApp({ locale, framed = false, still = false }: {
  locale: Locale;
  /** Inside the Web Design Lab (0015): fills its frame instead of the whole window, no home link. */
  framed?: boolean;
  /** The gallery still: the full name, nothing moving. */
  still?: boolean;
}) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const [reduced, setReduced] = useState(false);
  const [report, setReport] = useState<BowlReport>({ progress: 0, foam: 0, done: false, grade: "rough" });
  const [pour, setPour] = useState(0);
  const [burst, setBurst] = useState(0);
  const bowlRef = useRef<HTMLElement>(null);
  // On a narrow screen the name stacks in three lines, so the letters stay big.
  const [narrow, setNarrow] = useState(false);
  const lines = useMemo(() => (narrow ? ["TAG", "WORKS", "MATCHA"] : ["TAGWORKS", "MATCHA"]), [narrow]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(max-width: 600px)");
    const update = () => {
      setReduced(query.matches);
      setNarrow(small.matches);
    };
    update();
    query.addEventListener("change", update);
    small.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
      small.removeEventListener("change", update);
    };
  }, []);

  const verdict = {
    fine: tx("Fine, creamy foam with no big bubbles. A tea master would nod.", "큰 거품 없이 곱고 부드러운 거품이에요. 다도 선생님도 고개를 끄덕일 거예요."),
    good: tx("Good foam, with a few bigger bubbles. Quicker W strokes make it finer.", "좋은 거품이에요. 큰 거품이 조금 있어요. W자를 더 빠르게 저으면 더 고와져요."),
    rough: tx("Plenty of swirl, not much foam. Try quick side-to-side W strokes instead of circles.", "소용돌이는 많은데 거품은 적어요. 원을 그리기보다 좌우로 빠르게 W자를 그려 보세요."),
  }[report.grade];

  const menu: [string, string][] = [
    [tx("Usucha", "우스차"), tx("Thin tea, whisked to a pale, fine foam", "곱게 거품 낸 연한 말차")],
    [tx("Koicha", "코이차"), tx("Thick tea, kneaded slowly, no foam", "거품 없이 천천히 갠 진한 말차")],
    [tx("Matcha latte", "말차 라테"), tx("Usucha poured over steamed milk", "데운 우유 위에 부은 우스차")],
    [tx("Matcha soft serve", "말차 소프트아이스크림"), tx("With a spoon of koicha on top", "코이차 한 스푼을 올려서")],
  ];

  return (
    <div className={`${styles.page} ${framed || still ? styles.framed : ""}`}>
      <header className={styles.bar}>
        <span className={styles.brand}>TagWorks Matcha</span>
        {framed || still ? <span className={styles.back}>{tx("A made-up brand", "가상 브랜드")}</span> : <Link prefetch={false} href="/" className={styles.back}>{tx("TagWorks home", "TagWorks 홈")}</Link>}
      </header>

      <section className={styles.hero} aria-labelledby="matcha-title">
        <h1 id="matcha-title" className={styles.srOnly}>TagWorks Matcha</h1>
        <p className={styles.kicker}>{tx("Stone-ground matcha · whisked to order", "맷돌로 간 말차 · 주문하면 바로 저어서")}</p>
        <div className={styles.titleBox}>
          <MatchaTitle lines={lines} reduced={reduced} still={still} label={tx("The words TagWorks Matcha filling up with green tea", "초록 말차가 차오르는 TagWorks Matcha 글자")} />
        </div>
        <button type="button" className={styles.cta} onClick={() => bowlRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" })}>
          {tx("Whisk your own bowl ↓", "직접 한 잔 저어 보기 ↓")}
        </button>
      </section>

      <section ref={bowlRef} className={styles.whisk} aria-labelledby="whisk-title">
        <div className={styles.copy}>
          <h2 id="whisk-title" className={styles.heading}>{tx("Whisk your own bowl", "직접 한 잔 저어 보세요")}</h2>
          {report.done ? (
            <div className={styles.ready} role="status">
              <p className={styles.readyKicker}>{tx("Your usucha is ready", "우스차 완성")}</p>
              <p className={styles.readyVerdict}>{verdict}</p>
              <ul className={styles.menu}>
                {menu.map(([name, line]) => (
                  <li key={name}><strong>{name}</strong><span>{line}</span></li>
                ))}
              </ul>
              <button type="button" className={styles.again} onClick={() => setPour((value) => value + 1)}>
                {tx("Whisk another bowl", "한 잔 더 젓기")}
              </button>
            </div>
          ) : (
            <>
              <ol className={styles.steps}>
                <li>{tx("Press on the bowl and drag the whisk through the tea.", "다완을 누른 채로 차선을 끌어 말차를 저어요.")}</li>
                <li>{tx("Go quickly from side to side, in a W. Circles only swirl it.", "좌우로 빠르게, W자로 저어요. 원을 그리면 소용돌이만 생겨요.")}</li>
                <li>{tx("Keep going until fine foam covers the top.", "고운 거품이 위를 덮을 때까지 계속해요.")}</li>
              </ol>
              <div className={styles.meter} role="progressbar" aria-label={tx("Foam", "거품")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(report.progress * 100)}>
                <span className={styles.meterLabel}>{tx("Foam", "거품")} {Math.round(report.progress * 100)}%</span>
                <span className={styles.meterTrack}><span className={styles.meterBar} style={{ width: `${report.progress * 100}%` }} /></span>
              </div>
              <button type="button" className={styles.keyWhisk} onClick={() => setBurst((value) => value + 1)}>
                {tx("Whisk with a tap", "눌러서 젓기")}
              </button>
            </>
          )}
          <p className={styles.fine}>{tx("TagWorks Matcha is a made-up brand for a TagWorks Web Design Lab page. The tea is drawn live as a small fluid simulation.", "TagWorks Matcha는 TagWorks 웹디자인 랩 페이지를 위해 만든 가상 브랜드예요. 말차는 작은 유체 시뮬레이션으로 실시간으로 그려요.")}</p>
        </div>
        <div className={styles.bowlBox}>
          <MatchaBowl
            pour={pour}
            burst={burst}
            reduced={reduced}
            still={still}
            onReport={setReport}
            label={tx("A bowl of matcha seen from above. Drag across it to whisk.", "위에서 본 말차 한 잔. 끌어서 저어요.")}
          />
        </div>
      </section>
    </div>
  );
}
