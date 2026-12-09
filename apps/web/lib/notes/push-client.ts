// TagWorks Notes reminders: browser side. Subscribes this browser to web push
// and keeps the server's reminder list in step with the notes on this device.

import type { Locale } from "../i18n";
import {
  computeReminders, isReminderLead, REMINDER_LEAD_MINUTES, remindersSignature, type ReminderLead, type ReminderNote,
} from "./reminders";

// localStorage is shared by every app on tagworks.io: keep the notes prefix.
const TOKEN_KEY = "tagworks-notes:push-token";
const SYNCED_KEY = "tagworks-notes:push-synced";
const LEAD_KEY = "tagworks-notes:reminder-lead";
const ENDPOINT = "/api/notes/reminders";

export type PushSupport = "supported" | "unsupported" | "needs-install";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // iPhone/iPad Safari only offers push to apps added to the Home Screen.
    const ios = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
    return ios ? "needs-install" : "unsupported";
  }
  return "supported";
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The random secret that proves this browser owns its subscription. */
function token(): string {
  const store = storage();
  const existing = store?.getItem(TOKEN_KEY);
  if (existing && /^[A-Za-z0-9_-]{32,128}$/.test(existing)) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const fresh = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  store?.setItem(TOKEN_KEY, fresh);
  return fresh;
}

function applicationServerKey(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64url.length / 4) * 4, "=");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** This browser's chosen lead time (minutes before the note's time). */
export function getReminderLead(): ReminderLead {
  const stored = Number(storage()?.getItem(LEAD_KEY));
  return isReminderLead(stored) && storage()?.getItem(LEAD_KEY) !== null ? stored : REMINDER_LEAD_MINUTES;
}

export function setReminderLead(lead: ReminderLead): void {
  storage()?.setItem(LEAD_KEY, String(lead));
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "supported") return null;
  const registration = await navigator.serviceWorker.getRegistration("/notes");
  return registration ? registration.pushManager.getSubscription() : null;
}

/** Asks for permission (call from a click) and subscribes. */
export async function subscribe(vapidPublicKey: string): Promise<PushSubscription | "denied"> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  if (existing) return existing;
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(vapidPublicKey) });
}

export class PushSyncError extends Error {
  constructor(readonly status: number) {
    super(`Reminder sync failed (${status})`);
  }
}

async function send(method: "PUT" | "DELETE", body: unknown): Promise<void> {
  const response = await fetch(ENDPOINT, {
    method, credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new PushSyncError(response.status);
}

export interface SyncInput {
  subscription: PushSubscription;
  notes: readonly ReminderNote[];
  timeZone: string;
  lang: Locale;
  leadMinutes?: number;
  force?: boolean;
}

/**
 * Sends this device's upcoming reminders, unless nothing changed since the
 * last sync. Returns the number of reminders, or null when skipped.
 */
export async function syncReminders({ subscription, notes, timeZone, lang, leadMinutes, force }: SyncInput): Promise<number | null> {
  // A different lead time changes every fireAt, so the signature below notices it.
  const reminders = computeReminders(notes, { timeZone, leadMinutes });
  const signature = remindersSignature(reminders, `${subscription.endpoint}|${lang}`);
  const store = storage();
  if (!force && store?.getItem(SYNCED_KEY) === signature) return null;
  await send("PUT", { subscription: subscription.toJSON(), token: token(), lang, reminders });
  store?.setItem(SYNCED_KEY, signature);
  return reminders.length;
}

/** The server no longer accepts our token for this subscription: start over with a new one. */
export async function resubscribe(subscription: PushSubscription, vapidPublicKey: string): Promise<PushSubscription | "denied"> {
  await subscription.unsubscribe().catch(() => false);
  storage()?.removeItem(TOKEN_KEY);
  storage()?.removeItem(SYNCED_KEY);
  return subscribe(vapidPublicKey);
}

export async function unsubscribe(subscription: PushSubscription): Promise<void> {
  try {
    await send("DELETE", { subscription: { endpoint: subscription.endpoint }, token: token() });
  } finally {
    await subscription.unsubscribe().catch(() => false);
    storage()?.removeItem(SYNCED_KEY);
  }
}
