"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BLOG_POSTS, newestFirst, postLang } from "@/lib/blog-posts";
import { text, type Locale } from "@/lib/i18n";
import type { KineticMode } from "./kinetic-plan";
import styles from "./kinetic-showcase.module.css";
import { KineticTitle } from "./kinetic-title";

/**
 * 0012 — moving type on a real list. The blog's newest posts, each title ready to scatter
 * into a speech bubble or into handwriting. Until the visitor touches the list, one title
 * after another plays by itself; a box at the end tries the effect on any line.
 */
export function KineticShowcase({ locale, still = false }: { locale: Locale; still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const posts = useMemo(() => {
    const all = newestFirst(BLOG_POSTS);
    const mine = locale === "ko" ? "ko" : "en";
    return [...all.filter((post) => postLang(post) === mine), ...all.filter((post) => postLang(post) !== mine)].slice(0, 5);
  }, [locale]);
  const [mode, setMode] = useState<KineticMode>("bubble");
  const [demo, setDemo] = useState(still ? 0 : -1);
  const [own, setOwn] = useState(tx("Type any title here", "여기에 아무 제목이나 써 보세요"));
  const touched = useRef(still);

  // Self-playing until the visitor takes over: each title in turn, then the other style.
  useEffect(() => {
    if (still) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let step = 0;
    const timer = window.setInterval(() => {
      if (touched.current) {
        setDemo(-1);
        window.clearInterval(timer);
        return;
      }
      const slot = step % (posts.length * 2 + 2);
      if (slot < posts.length * 2 && slot % 2 === 0) setDemo(slot / 2);
      else setDemo(-1);
      if (slot === posts.length * 2 + 1) setMode((current) => (current === "bubble" ? "hand" : "bubble"));
      step += 1;
    }, 900);
    return () => window.clearInterval(timer);
  }, [posts.length, still]);

  const takeOver = () => {
    touched.current = true;
    setDemo(-1);
  };

  return (
    <div className={`${styles.root} ${still ? styles.still : ""}`} onPointerEnter={still ? undefined : takeOver} onFocusCapture={still ? undefined : takeOver}>
      <div className={styles.page}>
        <header className={styles.head}>
          <p className={styles.kicker}>LAB 0012</p>
          <h2 className={styles.heading}>{tx("Hover a title.", "제목에 마우스를 올려 보세요.")}</h2>
          <p className={styles.lead}>{tx(
            "Its letters fly apart and land again, as comic lettering in a speech bubble or as handwriting with a highlighter. These are the blog's real posts: click one to read it.",
            "글자가 흩어졌다가 다시 모여요. 말풍선 속 만화 글씨로, 또는 형광펜 그은 손글씨로요. 진짜 블로그 글이라 누르면 바로 읽을 수 있어요.",
          )}</p>
          <div className={styles.modes} role="radiogroup" aria-label={tx("Style", "스타일")}>
            {(["bubble", "hand"] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={mode === item}
                className={`${styles.mode} ${mode === item ? styles.on : ""}`}
                onClick={() => { takeOver(); setMode(item); }}
                tabIndex={still ? -1 : undefined}
              >
                {item === "bubble" ? tx("💬 Speech bubble", "💬 말풍선") : tx("✍️ Handwriting", "✍️ 손글씨")}
              </button>
            ))}
          </div>
        </header>

        <ol className={styles.list}>
          {posts.map((post, index) => (
            <li key={post.slug}>
              <Link prefetch={false} href={`/blog/${post.slug}`} className={styles.post} data-kinetic-host tabIndex={still ? -1 : undefined}>
                <span className={styles.date}>{post.published} · {post.tag}</span>
                <span className={styles.title} lang={postLang(post)}>
                  <KineticTitle text={post.title} mode={mode} active={demo === index || (still && index === 1)} />
                </span>
                <span className={styles.arrow} aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ol>

        {still ? null : (
          <label className={styles.try} data-kinetic-host>
            <span className={styles.tryLabel}>{tx("Try your own line", "직접 써 보기")}</span>
            <input className={styles.input} value={own} maxLength={60} onChange={(event) => setOwn(event.target.value)} />
            <span className={styles.preview}>
              <KineticTitle text={own.trim() || "TagWorks"} mode={mode} />
            </span>
          </label>
        )}
      </div>
    </div>
  );
}
