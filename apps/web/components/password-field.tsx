"use client";

import { useState } from "react";
import styles from "@/app/auth.module.css";

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  showLabel: string;
  hideLabel: string;
  hint?: React.ReactNode;
  hintId?: string;
};

// Password input with a show/hide toggle. The value is hidden by default; the
// button's accessible name always describes what pressing it will do.
export function PasswordField({ id, name, label, showLabel, hideLabel, hint, hintId }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? hideLabel : showLabel;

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
          aria-describedby={hintId}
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
    </div>
  );
}
