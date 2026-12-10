"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import styles from "./app-bar.module.css";

/** The Settings gear used by every TagWorks app bar. */
export function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

/**
 * A server-rendered TagWorks app in the same frame as Notes: the app bar (title,
 * main action, Settings gear) and the content. The gear swaps the content for the
 * settings panel, as in Notes. Both are rendered on the server and passed in.
 */
export function AppFrame({ title, badge, action, settings, settingsOpen = false, labels, width = 760, children }: {
  title: ReactNode;
  badge?: ReactNode;
  /** The app's main action as a link, e.g. "+ Upload HTML". */
  action?: { href: string; label: string };
  /** Settings panel content; without it there is no gear. */
  settings?: ReactNode;
  settingsOpen?: boolean;
  labels: { settings: string; close: string };
  width?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(settingsOpen && Boolean(settings));
  return (
    <div className={styles.app} style={{ "--app-width": `${width}px` } as React.CSSProperties}>
      <div className={styles.bar}>
        <h1 className={styles.title}>{title}{badge ? <span className={styles.badge}>{badge}</span> : null}</h1>
        {action ? (
          <Link prefetch={false} className={styles.primary} href={action.href} aria-label={action.label}>
            <span aria-hidden="true">+</span><span className={styles.primaryLabel}>{action.label}</span>
          </Link>
        ) : null}
        {settings ? (
          <button type="button" className={styles.settingsButton} aria-pressed={open} aria-controls="app-settings"
            aria-label={labels.settings} onClick={() => setOpen((value) => !value)}>
            <GearIcon />
          </button>
        ) : null}
      </div>
      {open && settings ? (
        <section id="app-settings" className={styles.settings} aria-labelledby="app-settings-title">
          <div className={styles.settingsHead}>
            <h2 id="app-settings-title" className={styles.settingsTitle}>{labels.settings}</h2>
            <button type="button" className={styles.close} onClick={() => setOpen(false)} aria-label={labels.close}>×</button>
          </div>
          {settings}
        </section>
      ) : children}
    </div>
  );
}
