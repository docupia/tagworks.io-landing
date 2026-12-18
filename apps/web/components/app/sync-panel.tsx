"use client";

// Account sync section for the everyday apps' settings screens. Shows which account
// the device syncs with, its state and errors, and the first-sync question.

import type { SyncCopy } from "@/lib/app-sync/copy";
import { fill } from "@/lib/app-sync/copy";
import type { AppSync } from "@/lib/app-sync/use-app-sync";
import panel from "./sync-panel.module.css";

export interface SyncPanelStyles { group: string; note: string; actions: string; button: string; ghost: string }

export function SyncPanel({ copy, sync, loginHref, localeTag, styles }: {
  copy: SyncCopy; sync: AppSync; loginHref: string; localeTag: string; styles: SyncPanelStyles;
}) {
  const { phase, meta, user } = sync;
  const signedIn = user && user !== "offline" ? user : null;
  const owner = meta?.email ?? "";
  const pending = meta ? Object.keys(meta.pending).length : 0;
  const time = meta?.lastSyncedAt
    ? new Intl.DateTimeFormat(localeTag, { dateStyle: "medium", timeStyle: "short" }).format(new Date(meta.lastSyncedAt))
    : null;

  let status: string | null = null;
  let tone: "info" | "warn" | "error" = "info";
  let body: React.ReactNode = null;

  switch (phase) {
    case "loading":
      status = copy.busy;
      break;
    case "off":
      status = signedIn ? fill(copy.introSignedIn, { email: signedIn.email ?? "" }) : user === "offline" ? copy.offlineOff : copy.intro;
      // Say before the first sync what happens to records already on this device
      // (the confirm step offers merge or download-only; neither deletes them).
      body = user === "offline" ? null : (
        <>
          <p className={styles.note} data-sync-first>{copy.firstSync}</p>
          {signedIn
            ? <button type="button" className={styles.button} onClick={() => void sync.turnOn()}>{copy.turnOn}</button>
            : <a className={styles.button} href={loginHref}>{copy.login}</a>}
        </>
      );
      break;
    case "confirm":
      status = fill(copy.confirmTitle, { email: signedIn?.email ?? "" });
      body = sync.localCount > 0 ? (
        <>
          <p className={styles.note}>{fill(copy.confirmLocal, { n: sync.localCount })}</p>
          <ul className={panel.choices}>
            <li className={panel.choice}>
              <button type="button" className={styles.button} onClick={() => void sync.confirm("import")}>{copy.confirmImport}</button>
              <p>{copy.confirmImportHint}</p>
            </li>
            <li className={panel.choice}>
              <button type="button" className={styles.ghost} onClick={() => void sync.confirm("fresh")}>{copy.confirmFresh}</button>
              <p>{copy.confirmFreshHint}</p>
            </li>
          </ul>
          <div className={styles.actions}><button type="button" className={styles.ghost} onClick={sync.cancel}>{copy.cancel}</button></div>
        </>
      ) : (
        <>
          <p className={styles.note}>{copy.confirmEmpty}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={() => void sync.confirm("import")}>{copy.confirmStart}</button>
            <button type="button" className={styles.ghost} onClick={sync.cancel}>{copy.cancel}</button>
          </div>
        </>
      );
      break;
    case "on":
    case "busy":
    case "offline":
    case "error":
      status = phase === "busy" ? copy.busy : time ? fill(copy.on, { email: owner, time }) : fill(copy.onNever, { email: owner });
      body = (
        <>
          {phase === "offline" ? <p className={panel.status} data-tone="warn" role="status">{copy.offline}</p> : null}
          {phase === "error" ? <p className={panel.status} data-tone="error" role="alert">{copy.error}</p> : null}
          {sync.limited > 0 ? <p className={panel.status} data-tone="warn">{fill(copy.limited, { n: sync.limited })}</p> : null}
          {sync.invalid > 0 ? <p className={panel.status} data-tone="warn">{fill(copy.invalid, { n: sync.invalid })}</p> : null}
          {pending > 0 && phase !== "busy" ? <p className={styles.note}>{fill(copy.pending, { n: pending })}</p> : null}
          <div className={styles.actions}>
            <button type="button" className={styles.ghost} onClick={() => void sync.syncNow()} disabled={phase === "busy"}>{copy.syncNow}</button>
            <button type="button" className={styles.ghost} onClick={sync.turnOff} disabled={phase === "busy"}>{copy.turnOff}</button>
          </div>
        </>
      );
      break;
    case "signed-out":
      status = fill(copy.signedOut, { owner });
      tone = "warn";
      body = (
        <div className={styles.actions}>
          <a className={styles.button} href={loginHref}>{copy.login}</a>
          <button type="button" className={styles.ghost} onClick={sync.turnOff}>{copy.turnOff}</button>
        </div>
      );
      break;
    case "other-account":
      status = fill(copy.otherAccount, { owner, email: signedIn?.email ?? "" });
      tone = "warn";
      body = signedIn ? (
        <>
          <p className={styles.note}>{fill(copy.switchHint, { email: signedIn.email ?? "" })}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.ghost} onClick={() => {
              if (window.confirm(fill(copy.switchConfirm, { email: signedIn.email ?? "" }))) void sync.switchAccount();
            }}>{fill(copy.switchAccount, { email: signedIn.email ?? "" })}</button>
            <button type="button" className={styles.ghost} onClick={sync.turnOff}>{copy.turnOff}</button>
          </div>
        </>
      ) : null;
      break;
  }

  return (
    <div className={styles.group} data-sync-phase={phase}>
      <h3>{copy.title}</h3>
      {status ? <p className={panel.status} data-tone={tone} role={phase === "busy" ? "status" : undefined}>{status}</p> : null}
      {body}
    </div>
  );
}

/**
 * "Delete everything" with sync in mind: while sync is on, the person picks this device
 * only (the account link is dropped first, so nothing is sent) or the device and the account.
 * Otherwise only this device is cleared, and an account link is dropped too, so a later
 * login can never send the deletion.
 */
export function ResetButtons({ copy, sync, resetConfirm, resetLabel, className, onReset }: {
  copy: SyncCopy; sync: AppSync; resetConfirm: string; resetLabel: string; className: string; onReset: () => void;
}) {
  const on = sync.phase === "on" || sync.phase === "busy" || sync.phase === "error" || sync.phase === "offline";
  if (!on) {
    return (
      <button type="button" className={className} onClick={() => {
        if (!window.confirm(resetConfirm)) return;
        if (sync.meta?.owner) sync.forgetDevice();
        onReset();
      }}>{resetLabel}</button>
    );
  }
  return (
    <>
      <p className={panel.status} data-tone="warn">{copy.resetSyncNote}</p>
      <div className={panel.resetChoices}>
        <button type="button" className={className} onClick={() => {
          if (!window.confirm(copy.resetDeviceConfirm)) return;
          sync.forgetDevice();
          onReset();
        }}>{copy.resetDevice}</button>
        <button type="button" className={className} onClick={() => {
          if (!window.confirm(fill(copy.resetEverywhereConfirm, { email: sync.meta?.email ?? "" }))) return;
          onReset();
        }}>{copy.resetEverywhere}</button>
      </div>
    </>
  );
}
