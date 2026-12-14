"use client";

import { useEffect, useState } from "react";
import styles from "@/app/auth.module.css";

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  showLabel: string;
  hideLabel: string;
  hint?: React.ReactNode;
  hintId?: string;
  // For a confirmation field: the id of the password input it must match, and the message shown
  // under this field when the two differ.
  matchId?: string;
  mismatchMessage?: string;
};

// Password input with a show/hide toggle. The value is hidden by default; the
// button's accessible name always describes what pressing it will do.
export function PasswordField({ id, name, label, showLabel, hideLabel, hint, hintId, matchId, mismatchMessage }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const toggleLabel = visible ? hideLabel : showLabel;
  const mismatchId = `${id}-mismatch`;
  const describedBy = [hintId, mismatch ? mismatchId : null].filter(Boolean).join(" ") || undefined;

  // The mismatch note appears when the visitor leaves this field with both fields filled and
  // different values, and disappears as soon as the two values match again (editing either field).
  function valuesDiffer() {
    const own = document.getElementById(id) as HTMLInputElement | null;
    const other = matchId ? (document.getElementById(matchId) as HTMLInputElement | null) : null;
    if (!own || !other || !own.value || !other.value) return false;
    return own.value !== other.value;
  }

  useEffect(() => {
    if (!matchId) return;
    const other = document.getElementById(matchId);
    if (!other) return;
    const onOtherInput = () => setMismatch((shown) => (shown ? valuesDiffer() : shown));
    other.addEventListener("input", onOtherInput);
    return () => other.removeEventListener("input", onOtherInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, matchId]);

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.passwordWrap}>
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={8}
          required
          aria-describedby={describedBy}
          aria-invalid={mismatch || undefined}
          onBlur={matchId ? () => setMismatch(valuesDiffer()) : undefined}
          onInput={matchId ? () => setMismatch((shown) => (shown ? valuesDiffer() : shown)) : undefined}
        />
        <button
          type="button"
          className={styles.passwordToggle}
          aria-controls={id}
          aria-label={`${toggleLabel}: ${label}`}
          onClick={() => setVisible((current) => !current)}
        >
          {toggleLabel}
        </button>
      </div>
      {hint && hintId ? <span id={hintId} className={styles.hint}>{hint}</span> : null}
      {matchId && mismatchMessage ? (
        <span id={mismatchId} className={styles.fieldError} role="status" aria-live="polite">
          {mismatch ? mismatchMessage : null}
        </span>
      ) : null}
    </div>
  );
}
