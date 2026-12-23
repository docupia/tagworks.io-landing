"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { COMMENT_MAX, COMMENTS_MAX, COMMENTS_STEP, type FeedbackAction, type FeedbackState } from "@/lib/feedback";
import { LOCALE_TAGS, text, type Locale } from "@/lib/i18n";
import styles from "./feedback.module.css";

type Loaded = FeedbackState & { signedIn: boolean };
type Problem = "load" | "save" | "login" | "limit";

class RequestError extends Error {
  constructor(readonly status: number) { super(`Feedback request failed (${status})`); }
}

/**
 * Ratings and comments at the end of a Labs app, blog post or Web Design Lab experiment.
 * `page` is the path without the first slash ("blog/work-alone-beta"). Anyone reads;
 * members rate and comment. Loaded only when the section comes near the screen.
 */
export function Feedback({ locale, page, className }: { locale: Locale; page: string; className?: string }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const section = useRef<HTMLElement>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const limit = useRef(COMMENTS_STEP);
  // One request at a time, in order: the last star pressed is the one that stays.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const request = useCallback((action?: FeedbackAction) => {
    const run = async () => {
      const response = await fetch(`/api/feedback?page=${encodeURIComponent(page)}&limit=${limit.current}`, action ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action),
      } : undefined);
      if (!response.ok) throw new RequestError(response.status);
      setData(await response.json() as Loaded);
      setProblem(null);
    };
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => {});
    return next;
  }, [page]);

  const load = useCallback(() => request().catch(() => setProblem("load")), [request]);

  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      void load();
    }, { rootMargin: "400px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [load]);

  const send = async (action: FeedbackAction) => {
    try {
      await request(action);
      return true;
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 0;
      setProblem(status === 401 ? "login" : status === 429 ? "limit" : "save");
      return false;
    }
  };

  const post = async (event: FormEvent) => {
    event.preventDefault();
    if (posting || !draft.trim()) return;
    setPosting(true);
    if (await send({ action: "comment", body: draft })) setDraft("");
    setPosting(false);
  };

  const number = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "medium", timeStyle: "short" });
  const name = (username: string | null, code: string | null) => username ?? tx("Member {code}", "회원 {code}").replace("{code}", code ?? "");
  const outOfFive = (stars: number) => tx("{n} out of 5 stars", "5점 만점에 {n}점").replace("{n}", number.format(stars));
  const length = [...draft].length;
  const loginHref = `/account/login?next=${encodeURIComponent(`/${page}`)}`;
  const messages: Record<Problem, string> = {
    load: tx("Ratings and comments didn't load.", "평점과 댓글을 불러오지 못했어요."),
    save: tx("That didn't save. Please try again.", "저장하지 못했어요. 다시 시도해 주세요."),
    login: tx("You've been logged out. Log in again to continue.", "로그아웃됐어요. 다시 로그인해 주세요."),
    limit: tx("That's a lot of comments at once. Try again in a few minutes.", "댓글을 너무 많이 썼어요. 몇 분 뒤에 다시 시도해 주세요."),
  };

  return (
    <section ref={section} id="feedback" className={`${styles.feedback} ${className ?? ""}`} aria-labelledby="feedback-title" aria-busy={!data && !problem}>
      <h2 id="feedback-title">{tx("Ratings and comments", "평점과 댓글")}</h2>

      {data ? (
        <>
          <div className={styles.summary}>
            {data.average === null ? <p>{tx("No ratings yet.", "아직 평점이 없어요.")}</p> : (
              <p>
                <strong>{number.format(data.average)}</strong>
                <Stars value={data.average} label={outOfFive(data.average)} />
                <span>{tx("Ratings: {n}", "평가 {n}개").replace("{n}", number.format(data.ratings))}</span>
              </p>
            )}
            {data.signedIn ? (
              <fieldset className={styles.rate}>
                <legend>{data.mine ? tx("Your rating", "내 평점") : tx("Rate it", "평점 주기")}</legend>
                <span className={styles.choices}>
                  {[1, 2, 3, 4, 5].map((stars) => (
                    <label key={stars} data-on={data.mine !== null && stars <= data.mine ? "" : undefined}>
                      <input type="radio" name="feedback-stars" value={stars} checked={data.mine === stars}
                        onChange={() => { setData({ ...data, mine: stars }); void send({ action: "rate", stars }).then((ok) => { if (!ok) setData(data); }); }} />
                      <StarIcon />
                      <span className={styles.hidden}>{outOfFive(stars)}</span>
                    </label>
                  ))}
                </span>
                {data.mine ? <button type="button" className={styles.quiet} onClick={() => void send({ action: "rate", stars: null })}>{tx("Remove rating", "평점 지우기")}</button> : null}
              </fieldset>
            ) : null}
          </div>

          {data.signedIn ? (
            <form className={styles.form} onSubmit={post}>
              <label htmlFor="feedback-body">{tx("Write a comment", "댓글 쓰기")}</label>
              <textarea id="feedback-body" rows={3} value={draft} onChange={(event) => setDraft(event.target.value)}
                aria-describedby="feedback-as" aria-invalid={length > COMMENT_MAX || undefined} />
              <div className={styles.formEnd}>
                <p id="feedback-as">
                  {tx("Shown as {name}", "표시되는 이름: {name}").replace("{name}", name(data.username, data.code))}
                  {length > COMMENT_MAX * 0.8 ? <span className={length > COMMENT_MAX ? styles.over : undefined}> · {number.format(length)}/{number.format(COMMENT_MAX)}</span> : null}
                </p>
                <button type="submit" className={styles.primary} disabled={posting || !draft.trim() || length > COMMENT_MAX}>
                  {posting ? tx("Posting…", "올리는 중…") : tx("Post comment", "댓글 올리기")}
                </button>
              </div>
            </form>
          ) : (
            <p className={styles.signIn}>
              <Link prefetch={false} className={styles.primary} href={loginHref}>{tx("Log in to rate and comment", "로그인하고 평점과 댓글 남기기")}</Link>
            </p>
          )}
        </>
      ) : null}

      <div aria-live="polite">
        {problem ? (
          <p className={styles.problem}>
            {messages[problem]}{" "}
            {problem === "load" ? <button type="button" className={styles.quiet} onClick={() => { setProblem(null); void load(); }}>{tx("Try again", "다시 시도")}</button> : null}
            {problem === "login" ? <Link prefetch={false} href={loginHref}>{tx("Log in", "로그인")}</Link> : null}
          </p>
        ) : null}
      </div>
      {!data && !problem ? <p className={styles.loading}>{tx("Loading…", "불러오는 중…")}</p> : null}

      {data ? (
        data.total === 0 ? <p className={styles.empty}>{tx("No comments yet. Be the first to write one.", "아직 댓글이 없어요. 첫 댓글을 남겨 보세요.")}</p> : (
          <>
            <h3>{tx("Comments", "댓글")} {number.format(data.total)}</h3>
            <ol className={styles.list}>
              {data.comments.map((comment) => (
                <li key={comment.id}>
                  <div className={styles.head}>
                    <strong>{name(comment.username, comment.code)}</strong>
                    {comment.team ? <span className={styles.team}>TagWorks</span> : null}
                    {comment.stars ? <Stars value={comment.stars} label={outOfFive(comment.stars)} /> : null}
                    <time dateTime={comment.createdAt}>{date.format(new Date(comment.createdAt))}</time>
                  </div>
                  <p className={styles.body}>{comment.body}</p>
                  {comment.canDelete ? (
                    confirming === comment.id ? (
                      <p className={styles.confirm}>
                        {tx("Delete this comment?", "이 댓글을 지울까요?")}{" "}
                        <button type="button" className={styles.danger} autoFocus onClick={() => { setConfirming(null); void send({ action: "delete", id: comment.id }); }}>{tx("Delete", "삭제")}</button>
                        <button type="button" className={styles.quiet} onClick={() => setConfirming(null)}>{tx("Cancel", "취소")}</button>
                      </p>
                    ) : <button type="button" className={styles.quiet} onClick={() => setConfirming(comment.id)}>{tx("Delete", "삭제")}</button>
                  ) : null}
                </li>
              ))}
            </ol>
            {data.comments.length < Math.min(data.total, COMMENTS_MAX) ? (
              <button type="button" className={styles.more} onClick={() => { limit.current = Math.min(limit.current + COMMENTS_STEP, COMMENTS_MAX); void load(); }}>{tx("Show more comments", "댓글 더 보기")}</button>
            ) : null}
          </>
        )
      ) : null}
    </section>
  );
}

function StarIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" /></svg>;
}

/** A read-only row of stars, filled to `value` (halves and tenths too). */
function Stars({ value, label }: { value: number; label: string }) {
  const row = [1, 2, 3, 4, 5].map((star) => <StarIcon key={star} />);
  return (
    <span className={styles.stars} role="img" aria-label={label}>
      <span>{row}</span>
      <span className={styles.filled} style={{ width: `${(value / 5) * 100}%` }}>{row}</span>
    </span>
  );
}
