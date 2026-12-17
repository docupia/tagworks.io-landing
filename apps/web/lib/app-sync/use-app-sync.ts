"use client";

// Opt-in account sync for the everyday apps: the React side. The app keeps its own
// state and storage; this hook watches the state for changes, sends them, and puts
// pulled records back into the state. See client.ts and records.ts.

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  disableSync, enableSync, fetchSyncUser, forgetMeta, keepAside, metaKeyFor, readMeta, recordLocalChange, runSync, switchSync,
  type SyncMeta, type SyncUser,
} from "./client";
import { applyPlan, type RecordAdapter, type RemotePlan, type SyncApp } from "./records";

/** "confirm": waiting for the person to choose what to do with this device's records on the first sync. */
export type SyncPhase = "loading" | "off" | "confirm" | "on" | "busy" | "signed-out" | "other-account" | "offline" | "error";

export interface AppSync {
  phase: SyncPhase;
  meta: SyncMeta | null;
  user: SyncUser | null | "offline";
  /** Records the person made on this device (for the first-sync question). */
  localCount: number;
  limited: number;
  invalid: number;
  turnOn(): Promise<void>;
  confirm(mode: "import" | "fresh"): Promise<void>;
  cancel(): void;
  syncNow(): Promise<void>;
  turnOff(): void;
  switchAccount(): Promise<void>;
  /** "Delete on this device only": forget the account link first, so the deletion is never sent. */
  forgetDevice(): void;
}

interface Options<S> {
  app: SyncApp;
  /** The app's own localStorage key (kept aside, never deleted, before another account's records are shown). */
  storageKey: string;
  /** undefined while the app has not read its data yet. */
  state: S | undefined;
  setState: Dispatch<SetStateAction<S | undefined>>;
  adapter: RecordAdapter<S>;
  /** The state with nothing in it. */
  empty: () => S;
  /** Reads the app's saved data again (another tab changed it). */
  load: () => S;
  /** Writes the state to the app's storage right away (pulled records, account switch). */
  save: (state: S) => void;
}

export function useAppSync<S>({ app, storageKey, state, setState, adapter, empty, load, save }: Options<S>): AppSync {
  const [phase, setPhase] = useState<SyncPhase>("loading");
  const [meta, setMeta] = useState<SyncMeta | null>(null);
  const [user, setUser] = useState<SyncUser | null | "offline">(null);
  const [limited, setLimited] = useState(0);
  const [invalid, setInvalid] = useState(0);
  const stateRef = useRef<S | undefined>(undefined);
  const prevRef = useRef<S | undefined>(undefined);
  const ownerRef = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const loaded = state !== undefined;

  /** Shows a state that did not come from this screen's edits (pulled, switched, another tab): not sent back. */
  const adopt = useCallback((next: S) => {
    prevRef.current = next;
    stateRef.current = next;
    setState(next);
  }, [setState]);

  const sync = useCallback(async () => {
    const owner = ownerRef.current;
    if (!owner) return;
    setPhase("busy");
    const outcome = await runSync(app, owner, {
      getRecords: () => (stateRef.current === undefined ? null : adapter.toRecords(stateRef.current)),
      apply: (plan: RemotePlan) => {
        const current = stateRef.current;
        if (current === undefined) return;
        const next = adapter.fromRecords(applyPlan(adapter.toRecords(current), plan), current);
        save(next);
        adopt(next);
      },
      validate: adapter.validate,
    });
    if (ownerRef.current !== owner) return; // turned off or switched meanwhile
    setMeta(readMeta(app));
    if (outcome.status === "ok") {
      setLimited(outcome.limited);
      setInvalid((count) => count + outcome.invalid);
      setPhase("on");
      return;
    }
    if (outcome.status === "signed-out" || outcome.status === "other-account") setUser(await fetchSyncUser(app));
    setPhase(outcome.status);
  }, [adapter, adopt, app, save]);

  const scheduleSync = useCallback(() => {
    if (!ownerRef.current) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { timer.current = null; void sync(); }, 800);
  }, [sync]);

  // Every change made on this screen becomes pending record changes (if the device is linked to an account).
  useEffect(() => {
    if (state === undefined) return;
    const before = prevRef.current;
    prevRef.current = state;
    stateRef.current = state;
    if (before === undefined || before === state) return; // first read, or a state this hook put there itself
    if (recordLocalChange(app, adapter, before, state)) {
      setMeta(readMeta(app));
      scheduleSync();
    }
  }, [adapter, app, scheduleSync, state]);

  // Another tab saved the app's data: show it here instead of writing an older copy over it.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey) adopt(load());
      else if (event.key === metaKeyFor(app)) setMeta(readMeta(app));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [adopt, app, load, storageKey]);

  // On start (once the app has read its data): this device's setting and who is signed in.
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    (async () => {
      const current = readMeta(app);
      setMeta(current);
      const signedIn = await fetchSyncUser(app);
      if (cancelled) return;
      setUser(signedIn);
      if (!current.enabled || !current.owner) { setPhase("off"); return; }
      if (signedIn === "offline") { ownerRef.current = current.owner; setPhase("offline"); return; }
      if (!signedIn) { setPhase("signed-out"); return; }
      if (signedIn.id !== current.owner) { setPhase("other-account"); return; }
      ownerRef.current = current.owner;
      void sync();
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, app]);

  // While on: catch up when the app comes back, when the connection returns, and every minute.
  useEffect(() => {
    const wake = () => { if (document.visibilityState === "visible" && ownerRef.current) void sync(); };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    const every = window.setInterval(wake, 60_000);
    return () => {
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      window.clearInterval(every);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [sync]);

  const turnOn = useCallback(async () => {
    setPhase("busy");
    const signedIn = await fetchSyncUser(app);
    setUser(signedIn);
    if (!signedIn || signedIn === "offline") { setPhase("off"); return; }
    const current = readMeta(app);
    if (current.owner && current.owner !== signedIn.id) { setPhase("other-account"); return; }
    if (current.owner) {
      enableSync(app, signedIn, "resume", new Map());
      ownerRef.current = signedIn.id;
      setMeta(readMeta(app));
      await sync();
      return;
    }
    setPhase("confirm"); // first sync on this device: ask about its records first
  }, [app, sync]);

  const confirm = useCallback(async (mode: "import" | "fresh") => {
    const signedIn = user;
    const current = stateRef.current;
    if (!signedIn || signedIn === "offline" || current === undefined) return;
    setPhase("busy");
    if (mode === "fresh") {
      keepAside(storageKey);
      const blank = empty();
      save(blank);
      adopt(blank);
    }
    if (enableSync(app, signedIn, mode, adapter.toRecords(mode === "fresh" ? empty() : current)) === "needs-switch") {
      setPhase("other-account");
      return;
    }
    ownerRef.current = signedIn.id;
    setMeta(readMeta(app));
    await sync();
  }, [adapter, adopt, app, empty, save, storageKey, sync, user]);

  const switchAccount = useCallback(async () => {
    const signedIn = user;
    if (!signedIn || signedIn === "offline") return;
    setPhase("busy");
    ownerRef.current = null;
    keepAside(storageKey);
    const blank = empty();
    switchSync(app, signedIn);
    save(blank);
    adopt(blank);
    ownerRef.current = signedIn.id;
    setMeta(readMeta(app));
    await sync();
  }, [adopt, app, empty, save, storageKey, sync, user]);

  const turnOff = useCallback(() => {
    ownerRef.current = null;
    if (timer.current) window.clearTimeout(timer.current);
    disableSync(app);
    setMeta(readMeta(app));
    setPhase("off");
  }, [app]);

  const forgetDevice = useCallback(() => {
    ownerRef.current = null;
    if (timer.current) window.clearTimeout(timer.current);
    forgetMeta(app);
    setMeta(readMeta(app));
    setPhase("off");
  }, [app]);

  const localCount = phase === "confirm" && state !== undefined ? adapter.countUserRecords(adapter.toRecords(state)) : 0;

  return {
    phase, meta, user, localCount, limited, invalid,
    turnOn, confirm, cancel: () => setPhase("off"), syncNow: sync, turnOff, switchAccount, forgetDevice,
  };
}
