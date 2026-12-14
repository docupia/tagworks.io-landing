"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type TouchEvent } from "react";
import bar from "@/components/app/app-bar.module.css";
import { deleteBambooPost, loadBambooPosts, nextBambooSequence, writeBambooPost } from "./actions";
import type { BambooCopy } from "./copy";
import { BAMBOO_MAX_LENGTH, BAMBOO_PAGE_SIZE, type BambooPost } from "./rules";
import styles from "./bamboo.module.css";

type Direction = "next" | "prev";

const fill = (template: string, n: number) => template.replace("{n}", String(n));

/**
 * Bamboo Echo: one anonymous post at a time. The reading order is a shuffled list
 * of ids drawn on the server up front; posts are loaded a few at a time just ahead
 * of the reader. Swipe left, press →, or tap › for the next post; a new shuffled
 * order is drawn when this one runs out. + opens the composer (signed-in only).
 */
export function BambooApp({ copy, localeTag, initialOrder, initialPosts, signedIn, isAdmin, initialRemaining, loginHref }: {
  copy: BambooCopy;
  localeTag: string;
  initialOrder: string[] | null;
  initialPosts: BambooPost[];
  signedIn: boolean;
  isAdmin: boolean;
  /** Posts left today; null when there is no limit (super administrator) or unknown. */
  initialRemaining: number | null;
  loginHref: string;
}) {
  const [order, setOrder] = useState<string[]>(initialOrder ?? []);
  const [index, setIndex] = useState(0);
  const [posts, setPosts] = useState<ReadonlyMap<string, BambooPost>>(() => new Map(initialPosts.map((post) => [post.id, post])));
  const [failed, setFailed] = useState(initialOrder === null);
  const [direction, setDirection] = useState<Direction>("next");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [toast, setToast] = useState("");
  const loading = useRef(new Set<string>());
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  const currentId = order[index];
  const current = currentId ? posts.get(currentId) : undefined;

  // Load the current post and a few ahead that are not loaded yet.
  const ensureLoaded = useCallback(async (ids: string[]) => {
    const wanted = ids.filter((id) => !posts.has(id) && !loading.current.has(id));
    if (!wanted.length) return;
    wanted.forEach((id) => loading.current.add(id));
    const found = await loadBambooPosts(wanted);
    wanted.forEach((id) => loading.current.delete(id));
    if (!found) { setFailed(true); return; }
    setPosts((map) => {
      const next = new Map(map);
      for (const post of found) next.set(post.id, post);
      return next;
    });
    // Ids that came back empty were deleted: drop them from the order.
    const missing = new Set(wanted.filter((id) => !found.some((post) => post.id === id)));
    if (missing.size) setOrder((list) => list.filter((id) => !missing.has(id)));
  }, [posts]);

  useEffect(() => {
    if (order.length) void ensureLoaded(order.slice(index, index + BAMBOO_PAGE_SIZE));
  }, [order, index, ensureLoaded]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const goNext = useCallback(async () => {
    setDirection("next");
    if (index + 1 < order.length) { setIndex(index + 1); return; }
    // This order is used up: draw a new shuffled one, not starting with the same post.
    const fresh = await nextBambooSequence();
    if (!fresh) { setFailed(true); return; }
    if (fresh.length > 1 && fresh[0] === currentId) fresh.push(fresh.shift()!);
    setOrder(fresh);
    setIndex(0);
  }, [index, order.length, currentId]);

  const goPrev = useCallback(() => {
    if (index === 0) return;
    setDirection("prev");
    setIndex(index - 1);
  }, [index]);

  async function retry() {
    setFailed(false);
    if (!order.length) {
      const fresh = await nextBambooSequence();
      if (!fresh) { setFailed(true); return; }
      setOrder(fresh);
      setIndex(0);
    } else {
      void ensureLoaded(order.slice(index, index + BAMBOO_PAGE_SIZE));
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") { event.preventDefault(); void goNext(); }
    if (event.key === "ArrowLeft") { event.preventDefault(); goPrev(); }
  }

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function onTouchEnd(event: TouchEvent) {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    // Right to left brings the next story, as when turning a page.
    if (dx < 0) void goNext(); else goPrev();
  }

  function openComposer() {
    setComposerOpen((open) => !open);
    setTimeout(() => textarea.current?.focus(), 0);
  }

  async function submit() {
    const body = draft.trim();
    if (!body || body.length > BAMBOO_MAX_LENGTH) { setToast(copy.invalid); return; }
    setSending(true);
    const result = await writeBambooPost(body);
    setSending(false);
    if (result.status === "ok") {
      // Show the new post next, so the writer sees it land in the forest.
      setPosts((map) => new Map(map).set(result.post.id, result.post));
      setOrder((list) => (list.length ? [...list.slice(0, index + 1), result.post.id, ...list.slice(index + 1)] : [result.post.id]));
      setDirection("next");
      setIndex((value) => (order.length ? value + 1 : 0));
      setRemaining(result.remaining);
      setDraft("");
      setComposerOpen(false);
      setToast(copy.posted);
      return;
    }
    if (result.status === "limit") setRemaining(0);
    setToast(result.status === "limit" ? copy.limit : result.status === "invalid" ? copy.invalid : result.status === "signed-out" ? copy.signedOut : copy.failed);
  }

  async function remove(post: BambooPost) {
    if (!window.confirm(copy.removeConfirm)) return;
    if (!(await deleteBambooPost(post.id))) { setToast(copy.failed); return; }
    setOrder((list) => list.filter((id) => id !== post.id));
    setIndex((value) => Math.max(0, Math.min(value, order.length - 2)));
    setToast(copy.removed);
  }

  const date = new Intl.DateTimeFormat(localeTag, { dateStyle: "medium" });
  const limitReached = remaining === 0;

  return (
    <div className={bar.app} style={{ "--app-width": "720px" } as CSSProperties}>
      <div className={bar.bar}>
        <h1 className={bar.title}><span className={styles.mark} aria-hidden="true">竹</span>Bamboo Echo</h1>
        <button type="button" className={bar.primary} aria-expanded={composerOpen} aria-controls="bamboo-composer" onClick={openComposer}>
          <span aria-hidden="true">+</span><span className={bar.primaryLabel}>{copy.write}</span>
        </button>
      </div>

      <main className={styles.main}>
        {composerOpen ? (
          <section id="bamboo-composer" className={styles.composer} aria-labelledby="bamboo-composer-title">
            <h2 id="bamboo-composer-title">{copy.composerTitle}</h2>
            {!signedIn ? (
              <p className={styles.note}>
                {copy.signedOut} <Link prefetch={false} href={loginHref}>{copy.login} →</Link>
              </p>
            ) : (
              <>
                <textarea ref={textarea} className={styles.textarea} value={draft} maxLength={BAMBOO_MAX_LENGTH} rows={6}
                  placeholder={copy.placeholder} disabled={limitReached || sending}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void submit(); } }} />
                <div className={styles.composerFoot}>
                  <span className={styles.meta}>
                    {draft.length.toLocaleString(localeTag)} / {BAMBOO_MAX_LENGTH.toLocaleString(localeTag)}
                    {isAdmin ? ` · ${copy.unlimited}` : remaining === null ? "" : ` · ${limitReached ? copy.limit : fill(copy.remaining, remaining)}`}
                  </span>
                  <button type="button" className={styles.ghost} onClick={() => { setComposerOpen(false); }}>{copy.cancel}</button>
                  <button type="button" className={styles.send} disabled={!draft.trim() || limitReached || sending} onClick={() => void submit()}>
                    {sending ? copy.posting : copy.post}
                  </button>
                </div>
              </>
            )}
          </section>
        ) : null}

        <p className={styles.lead}>{copy.lead}</p>

        <div className={styles.stage} tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Bamboo Echo"
          onKeyDown={onKeyDown} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} onClick={goPrev} disabled={index === 0 || !current} aria-label={copy.prev}>‹</button>
          <div className={styles.viewport} aria-live="polite">
            {failed ? (
              <div className={styles.status}><p>{copy.error}</p><button type="button" className={styles.ghost} onClick={() => void retry()}>{copy.retry}</button></div>
            ) : !order.length ? (
              <div className={styles.status}><p>{copy.empty}</p><button type="button" className={styles.send} onClick={openComposer}>+ {copy.write}</button></div>
            ) : !current ? (
              <div className={styles.status}><p>{copy.loading}</p></div>
            ) : (
              <article key={current.id} className={styles.card} data-direction={direction}>
                <p className={styles.body}>{current.body}</p>
                <footer className={styles.cardFoot}>
                  <span>{copy.anonymous} · <time dateTime={current.createdAt}>{date.format(new Date(current.createdAt))}</time></span>
                  {isAdmin ? <button type="button" className={styles.remove} onClick={() => void remove(current)}>{copy.remove}</button> : null}
                </footer>
              </article>
            )}
          </div>
          <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} onClick={() => void goNext()} disabled={!order.length || failed} aria-label={copy.next}>›</button>
        </div>
        {order.length ? <p className={styles.hint} aria-hidden="true">{copy.hint}</p> : null}
      </main>

      {toast ? <p className={styles.toast} role="status">{toast}</p> : null}
    </div>
  );
}
