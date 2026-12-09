// TagWorks Notes reminders: server side (API validation and sending).
//
// Pushes carry only reminder keys and times, encrypted for the browser; the
// service worker finds the note text on the device. Push requests are built by
// the web-push library (VAPID signature + aes128gcm encryption) and sent with
// fetch, so timeouts and errors stay under our control.

import { createHash } from "node:crypto";
import webpush from "web-push";
import { LOCALES, type Locale } from "@/lib/i18n";
import { MAX_REMINDER_DAYS_AHEAD, MAX_REMINDERS, type Reminder } from "./reminders";

/**
 * How long a push service may hold a reminder for an offline device. Each
 * browser picks its own lead time, so this is a fixed half hour: late enough to
 * still help, never hours after the event.
 */
export const PUSH_TTL_SECONDS = 30 * 60;

export const SYNC_BODY_LIMIT = 64 * 1024;

export interface PushKeys { p256dh: string; auth: string }
export interface SyncRequest { endpoint: string; keys: PushKeys; tokenHash: string; lang: Locale; reminders: Reminder[] }
export interface UnsubscribeRequest { endpoint: string; tokenHash: string }

export class InvalidPushRequest extends Error {}

/**
 * Push services we will POST to. The server sends requests to whatever
 * endpoint a browser registered, so anything else is refused (no SSRF).
 */
export function isAllowedPushEndpoint(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password || value.length > 1000) return false;
  const host = url.hostname.toLowerCase();
  return host === "fcm.googleapis.com"
    || host === "android.googleapis.com"
    || host === "web.push.apple.com"
    || host.endsWith(".push.services.mozilla.com")
    || host.endsWith(".notify.windows.com");
}

const BASE64URL = /^[A-Za-z0-9_-]+=*$/;
const TOKEN = /^[A-Za-z0-9_-]{32,128}$/;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidPushRequest("Expected an object.");
  return value as Record<string, unknown>;
}

function endpointAndToken(body: Record<string, unknown>): { endpoint: string; tokenHash: string } {
  const subscription = record(body.subscription);
  const endpoint = subscription.endpoint;
  if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) throw new InvalidPushRequest("Unsupported push endpoint.");
  if (typeof body.token !== "string" || !TOKEN.test(body.token)) throw new InvalidPushRequest("Invalid token.");
  return { endpoint, tokenHash: hashToken(body.token) };
}

export function parseSyncRequest(value: unknown, now: Date = new Date()): SyncRequest {
  const body = record(value);
  const { endpoint, tokenHash } = endpointAndToken(body);
  const keys = record(record(body.subscription).keys);
  const { p256dh, auth } = keys;
  if (typeof p256dh !== "string" || !BASE64URL.test(p256dh) || p256dh.length < 80 || p256dh.length > 100
    || typeof auth !== "string" || !BASE64URL.test(auth) || auth.length < 16 || auth.length > 32) {
    throw new InvalidPushRequest("Invalid subscription keys.");
  }
  const lang = LOCALES.includes(body.lang as Locale) ? (body.lang as Locale) : "en";
  if (!Array.isArray(body.reminders) || body.reminders.length > MAX_REMINDERS) throw new InvalidPushRequest("Invalid reminders.");
  const earliest = now.getTime() - 86_400_000;
  const latest = now.getTime() + (MAX_REMINDER_DAYS_AHEAD + 2) * 86_400_000;
  const seen = new Set<string>();
  const reminders = body.reminders.map((item): Reminder => {
    const reminder = record(item);
    const { key, fireAt } = reminder;
    if (typeof key !== "string" || key.length === 0 || key.length > 160 || !key.includes("|") || seen.has(key)) {
      throw new InvalidPushRequest("Invalid reminder key.");
    }
    seen.add(key);
    const time = typeof fireAt === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(fireAt) ? Date.parse(fireAt) : NaN;
    if (!Number.isFinite(time) || time < earliest || time > latest) throw new InvalidPushRequest("Invalid reminder time.");
    return { key, fireAt: new Date(time).toISOString() };
  });
  return { endpoint, keys: { p256dh, auth }, tokenHash, lang, reminders };
}

export function parseUnsubscribeRequest(value: unknown): UnsubscribeRequest {
  return endpointAndToken(record(value));
}

// ---- Sending -----------------------------------------------------------------

export interface VapidConfig { publicKey: string; privateKey: string; subject: string }

/** VAPID keys from the environment, or null when reminders are not configured. */
export function getNotesVapid(): VapidConfig | null {
  const publicKey = process.env.NOTES_VAPID_PUBLIC_KEY;
  const privateKey = process.env.NOTES_VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env.NOTES_VAPID_SUBJECT || "mailto:info@tagworks.io" };
}

/** The service worker works out "in 30 min" from the note's own date tag, so no lead time is sent. */
export interface PushPayload {
  v: 1;
  lang: Locale;
  reminders: Reminder[];
}

export function reminderPayload(lang: Locale, reminders: Reminder[]): PushPayload {
  return { v: 1, lang, reminders };
}

export interface PushTarget { endpoint: string; p256dh: string; auth: string }
export interface SendResult { ok: boolean; gone: boolean; status: number }

export async function sendPush(
  target: PushTarget,
  payload: PushPayload,
  vapid: VapidConfig,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 10_000,
): Promise<SendResult> {
  const details = webpush.generateRequestDetails(
    { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
    JSON.stringify(payload),
    {
      vapidDetails: vapid,
      TTL: PUSH_TTL_SECONDS,
      urgency: "high",
      contentEncoding: "aes128gcm",
    },
  );
  try {
    const response = await fetchImpl(details.endpoint, {
      method: details.method,
      headers: Object.fromEntries(Object.entries(details.headers).map(([name, value]) => [name, String(value)])),
      body: details.body ? new Uint8Array(details.body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
    await response.body?.cancel().catch(() => undefined);
    return { ok: response.status >= 200 && response.status < 300, gone: response.status === 404 || response.status === 410, status: response.status };
  } catch {
    return { ok: false, gone: false, status: 0 };
  }
}

// ---- The every-minute job ------------------------------------------------------

export interface DueRow {
  subscription_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: string;
  reminders: Reminder[];
}

export interface ReminderJobDatabase {
  claimDue(limit: number): Promise<DueRow[]>;
  report(subscriptionId: string, ok: boolean, gone: boolean): Promise<void>;
}

/** Sends every due reminder (one push per browser), a few at a time. */
export async function runNotesReminderJob(
  db: ReminderJobDatabase,
  vapid: VapidConfig,
  options: { fetchImpl?: typeof fetch; concurrency?: number; limit?: number } = {},
) {
  const rows = await db.claimDue(options.limit ?? 500);
  const result = { browsers: rows.length, sent: 0, gone: 0, failed: 0 };
  const queue = [...rows];
  const worker = async () => {
    for (let row = queue.shift(); row; row = queue.shift()) {
      const lang = LOCALES.includes(row.lang as Locale) ? (row.lang as Locale) : "en";
      const outcome = await sendPush(row, reminderPayload(lang, row.reminders), vapid, options.fetchImpl);
      if (outcome.ok) result.sent += 1;
      else if (outcome.gone) result.gone += 1;
      else result.failed += 1;
      await db.report(row.subscription_id, outcome.ok, outcome.gone).catch(() => undefined);
    }
  };
  await Promise.all(Array.from({ length: Math.min(options.concurrency ?? 10, rows.length) }, worker));
  return result;
}
