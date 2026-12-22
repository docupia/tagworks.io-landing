"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { text, type Locale } from "@/lib/i18n";
import { CUTS } from "./scenes";
import { cutState, STEP_SHARE } from "./stack-plan";
import styles from "./stacked-toon.module.css";

/**
 * 0014 — a webtoon whose cuts pile up. Scrolling doesn't move the page past the cuts:
 * each new cut rises from below and lands on top of the pile, and the ones under it fade,
 * so the eye stays on the last two or three. An original story, drawn in SVG.
 */
export function StackedToon({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const words = useMemo<Record<string, string>>(() => ({
    c1: tx("A rainy alley. Bok-hee, eight, drew a star on the wall in chalk.", "비 오는 골목. 여덟 살 복희는 담벼락에 분필로 별을 그렸다."),
    s1: tx("One day I'll hang it in the real sky.", "언젠가 진짜 하늘에 걸 거야."),
    c2: tx("Man-su from next door sat beside her, tapping a broken radio.", "옆집 만수는 그 옆에서 고장 난 라디오를 두드렸다."),
    s2: tx("Once I fix this, I'll make your star sing.", "이거 고치면, 네 별도 노래하게 해 줄게."),
    c3: tx("1972. Twelve. A box of crayons cost a month of both their pocket money.", "1972년, 열두 살. 크레파스 한 상자는 두 사람 한 달 용돈이었다."),
    c4: tx("Man-su held out every coin he'd made fixing radios.", "만수는 라디오를 고쳐 번 돈을 전부 내밀었다."),
    s3: tx("I'll pay you back. I promise.", "갚을게. 꼭."),
    s4: tx("Pay me in drawings.", "그림으로 갚아."),
    c5: tx("1976. Sixteen. The notebook full of drawings went into the stove.", "1976년, 열여섯. 그림으로 가득 찬 공책은 아궁이 불 속으로 들어갔다."),
    c6: tx("That night on the roof, Man-su left a new notebook without a word.", "그날 밤 옥상. 만수는 아무 말 없이 새 공책 한 권을 두고 갔다."),
    c7: tx("1980. Twenty. The dawn train to Seoul.", "1980년, 스물. 서울행 새벽 기차."),
    s5: tx("Go on ahead. I'll be right behind you.", "먼저 가 있어. 금방 따라갈게."),
    c8: tx("Man-su never came. His father fell ill, and he stayed to keep the shop.", "만수는 오지 않았다. 아버지가 쓰러졌고, 그는 가게를 지켰다."),
    c9: tx("1985. Twenty-five. She knocked on publishers' doors a hundred times. A hundred doors closed.", "1985년, 스물다섯. 출판사 문을 백 번 두드렸고, 백 번 닫혔다."),
    c10: tx("A pay phone. Courage, one coin's worth.", "공중전화. 동전 하나만큼의 용기."),
    s6: tx("Maybe I should quit.", "그만둘까 봐."),
    s7: tx("Your star hasn't sung yet.", "네 별, 아직 노래 안 했잖아."),
    c11: tx("1989. Twenty-nine. Her first picture book, with a chalk star on the cover.", "1989년, 스물아홉. 첫 그림책. 표지에는 분필 별."),
    c12: tx("The book didn't sell. Only from one shop window back home did a copy vanish every day.", "책은 팔리지 않았다. 고향 라디오 가게 진열장에서만, 매일 한 권씩 사라졌다."),
    c13: tx("1995. Thirty-five. Back home, Bok-hee pushed open the shop door.", "1995년, 서른다섯. 고향에 돌아온 복희가 가게 문을 열었다."),
    c14: tx("In the back of the shop, over a thousand copies of that book stood stacked.", "가게 안쪽, 그 책이 천 권 넘게 쌓여 있었다."),
    s8: tx("You said you'd pay me. In drawings.", "갚으라며. 그림으로."),
    c15: tx("2008. Forty-eight. The alley wall is her mural now, and a song plays from his radio.", "2008년, 마흔여덟. 골목 담벼락은 이제 복희의 벽화고, 만수의 라디오에선 노래가 흐른다."),
    c16: tx("Slowly, then all at once. The star sang at last.", "천천히, 그러나 강렬하게. 별은 결국 노래했다."),
  }), [tx]);
  const copy = {
    title: tx("The Light at the End of the Alley", "골목 끝의 불빛"),
    tagline: tx("Slowly, intensely. Scroll, and the cuts pile up one by one.", "천천히, 강렬하게. 스크롤하면 한 컷씩 쌓여요."),
    scroll: tx("Scroll to read", "스크롤해서 읽기"),
    end: tx("The end", "끝"),
    credit: tx("An original story and drawings · TagWorks Web Design Lab 0014", "오리지널 이야기와 그림 · TagWorks 웹디자인 랩 0014"),
    again: tx("Read again", "처음부터 다시"),
    reader: tx("Webtoon: The Light at the End of the Alley", "웹툰: 골목 끝의 불빛"),
  };

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cutRefs = useRef<(HTMLElement | null)[]>([]);
  const titleRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState({ w: 1200, h: 800 });
  const boxRef = useRef(box);
  const total = CUTS.length;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fit = () => {
      const next = { w: root.clientWidth, h: root.clientHeight };
      boxRef.current = next;
      setBox(next);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  /** Places every cut for a reading position `p` (0 = title, k = k cuts landed). */
  const place = useCallback((p: number) => {
    const { w, h } = boxRef.current;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cutRefs.current.forEach((el, i) => {
      if (!el) return;
      const s = cutState(i, p, w, h, reduced);
      el.style.visibility = s.visible ? "visible" : "hidden";
      el.style.opacity = s.opacity.toFixed(3);
      el.style.transform = `translate(-50%, -50%) translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${s.rotate.toFixed(2)}deg) scale(${s.scale.toFixed(3)})`;
      el.style.setProperty("--dim", s.dim.toFixed(3));
      el.setAttribute("aria-hidden", s.visible && s.opacity > 0.5 ? "false" : "true");
    });
    if (titleRef.current) {
      const t = Math.max(0, 1 - p * 1.6);
      titleRef.current.style.opacity = t.toFixed(3);
      titleRef.current.style.transform = `translate(-50%, -50%) translateY(${(-(1 - t) * 60).toFixed(1)}px)`;
      titleRef.current.style.visibility = t > 0.01 ? "visible" : "hidden";
    }
    if (endRef.current) {
      const e = Math.min(1, Math.max(0, (p - total - 0.2) * 2));
      endRef.current.style.opacity = e.toFixed(3);
      endRef.current.style.visibility = e > 0.01 ? "visible" : "hidden";
    }
    const current = Math.min(total - 1, Math.max(0, Math.round(p) - 1));
    if (yearRef.current) yearRef.current.textContent = p < 0.6 ? "" : String(CUTS[current].year);
    if (barRef.current) barRef.current.style.transform = `scaleY(${Math.min(1, p / (total + 0.6)).toFixed(4)})`;
  }, [total]);

  // Scroll → reading position, a frame at a time.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (still) {
      place(4.55);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const step = boxRef.current.h * STEP_SHARE;
      place(root.scrollTop / step);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      root.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [place, still, box]);

  const restart = () => rootRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  const step = box.h * STEP_SHARE;
  // Wide enough to read, never taller than the stage allows.
  const cutWidth = (cutH: number) => Math.round(Math.min(560, box.w * 0.88, box.w - 84, (box.h * 0.8 * 600) / cutH));

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${still ? styles.still : ""}`}
      tabIndex={still ? undefined : 0}
      role="region"
      aria-label={copy.reader}
    >
      <div className={styles.track} style={{ height: still ? "100%" : box.h + (total + 1.2) * step }}>
        <div ref={stageRef} className={styles.stage} style={{ height: box.h }}>
          <div className={styles.paper} aria-hidden="true" />
          <div ref={titleRef} className={styles.title}>
            <p className={styles.kicker}>LAB 0014</p>
            <h2>{copy.title}</h2>
            <p className={styles.tagline}>{copy.tagline}</p>
            {still ? null : <p className={styles.scroll}>{copy.scroll} ↓</p>}
          </div>

          {CUTS.map((cut, i) => (
            <figure
              key={i}
              ref={(el) => { cutRefs.current[i] = el; }}
              className={styles.cut}
              style={{ width: cutWidth(cut.h), zIndex: i + 2 } as CSSProperties}
            >
              {cut.image ? (
                // A picture the page has the rights to, in place of the drawing, credited under it.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cut.image.src} alt="" className={styles.art} style={{ aspectRatio: `600 / ${cut.h}` }} />
              ) : (
                <svg viewBox={`0 0 600 ${cut.h}`} className={styles.art} aria-hidden="true">{cut.art}</svg>
              )}
              <figcaption className={styles.caption}>
                <span className={styles.year}>{cut.year}</span>
                {words[cut.caption]}
              </figcaption>
              {cut.speech?.map((line) => (
                <p
                  key={line.key}
                  className={`${styles.speech} ${styles[line.who]} ${styles[`tail-${line.tail ?? "down"}`]}`}
                  style={{ left: `${line.x}%`, top: `${line.y}%` }}
                >
                  {words[line.key]}
                </p>
              ))}
              {cut.image ? <small className={styles.credit}>{cut.image.credit}</small> : null}
            </figure>
          ))}

          <div ref={endRef} className={styles.end}>
            <p className={styles.endMark}>{copy.end}</p>
            <p className={styles.endCredit}>{copy.credit}</p>
            {still ? null : <button type="button" onClick={restart}>{copy.again} ↑</button>}
          </div>

          {still ? null : (
            <div className={styles.meter} aria-hidden="true">
              <span ref={yearRef} className={styles.meterYear} />
              <span className={styles.meterTrack}><span ref={barRef} className={styles.meterBar} /></span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
