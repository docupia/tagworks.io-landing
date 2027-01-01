"use client";

// Small pieces shared by the newer everyday apps (Subscriptions, Health Record):
// the app frame with its settings panel, the toast, backup buttons and local storage.

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { GearIcon } from "./app-frame";
import bar from "./app-bar.module.css";
import type { EverydayCopy } from "./everyday-copy";
import styles from "./everyday.module.css";

export function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Reads an app's saved data. Data this version can't read is set aside, never overwritten. */
export function loadSaved<S>(key: string, parse: (raw: unknown) => S | null, empty: () => S): S {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(key);
    if (!saved) return empty();
    const store = parse(JSON.parse(saved));
    if (store) return store;
  } catch { /* fall through: unreadable */ }
  if (saved) {
    try { window.localStorage.setItem(`${key}-unreadable-${Date.now()}`, saved); } catch { /* ignore */ }
  }
  return empty();
}

/** false when the browser refused to keep it (storage full or blocked). */
export function saveTo(key: string, store: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function useToast(): [string, (message: string) => void] {
  const [notice, setNotice] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const say = useCallback((message: string) => {
    setNotice(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 2600);
  }, []);
  return [notice, say];
}

export function EverydayFrame({ title, mark, colors, addLabel, onAdd, adding, copy, settings, settingsOpen, onSettings, notice, children }: {
  title: string; mark: string; colors: { main: string; dark: string; soft: string; line: string };
  /** Without these the bar shows only the title (still loading). */
  addLabel?: string; onAdd?: () => void; adding?: boolean;
  copy: EverydayCopy; settings?: ReactNode; settingsOpen?: boolean; onSettings?: (open: boolean) => void; notice?: string; children: ReactNode;
}) {
  const style = { "--app-width": "720px", "--ev": colors.main, "--ev-dark": colors.dark, "--ev-soft": colors.soft, "--ev-line": colors.line } as CSSProperties;
  return (
    <div className={bar.app} style={style}>
      <div className={bar.bar}>
        <h1 className={bar.title}><span className={styles.mark} aria-hidden="true">{mark}</span>{title}</h1>
        {onAdd ? (
          <button type="button" className={bar.primary} aria-expanded={adding} aria-label={addLabel} onClick={onAdd}>
            <span aria-hidden="true">+</span><span className={bar.primaryLabel}>{addLabel}</span>
          </button>
        ) : null}
        {onSettings ? (
          <button type="button" className={bar.settingsButton} aria-pressed={settingsOpen} aria-controls="app-settings"
            aria-label={copy.settings} onClick={() => onSettings(!settingsOpen)}><GearIcon /></button>
        ) : null}
      </div>
      {settingsOpen ? (
        <section id="app-settings" className={bar.settings} aria-labelledby="app-settings-title">
          <div className={bar.settingsHead}>
            <h2 id="app-settings-title" className={bar.settingsTitle}>{copy.settings}</h2>
            <button type="button" className={bar.close} onClick={() => onSettings?.(false)} aria-label={copy.close}>×</button>
          </div>
          <div className={styles.settingsBody}>{settings}</div>
        </section>
      ) : <main className={styles.main}>{children}</main>}
      <p className={styles.toast} role="status" aria-live="polite" data-visible={Boolean(notice)}>{notice}</p>
    </div>
  );
}

/** Backup file: export the store as JSON, or replace it with one. */
export function BackupGroup<S>({ copy, note, name, store, parse, onImport, onError }: {
  copy: EverydayCopy; note: string; name: string; store: S; parse: (raw: unknown) => S | null; onImport: (store: S) => void; onError: (message: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const exportFile = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(store, null, 2)], { type: "application/json" }));
    link.download = `${name}-${localToday()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    let next: S | null = null;
    try { next = parse(JSON.parse(await file.text())); } catch { next = null; }
    if (fileRef.current) fileRef.current.value = "";
    if (!next) { onError(copy.importFailed); return; }
    if (window.confirm(copy.importConfirm)) onImport(next);
  };
  return (
    <div className={styles.settingsGroup}>
      <h3>{copy.backup}</h3>
      <p className={styles.note}>{note}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.ghost} onClick={exportFile}>{copy.exportFile}</button>
        <button type="button" className={styles.ghost} onClick={() => fileRef.current?.click()}>{copy.importFile}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(event) => void importFile(event.target.files?.[0])} />
      </div>
    </div>
  );
}
