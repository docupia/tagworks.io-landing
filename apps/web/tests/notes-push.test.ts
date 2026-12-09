import assert from "node:assert/strict";
import { createECDH, createHash, createHmac, createDecipheriv, createPublicKey, verify } from "node:crypto";
import test from "node:test";
import webpush from "web-push";
import {
  computeReminders, MAX_REMINDERS, parseReminderKey, reminderKey, remindersSignature, zonedTimeToInstant,
} from "../lib/notes/reminders";
import {
  hashToken, InvalidPushRequest, isAllowedPushEndpoint, parseSyncRequest, parseUnsubscribeRequest, reminderPayload,
  runNotesReminderJob, sendPush, type DueRow,
} from "../lib/notes/push-server";

const iso = (ms: number) => new Date(ms).toISOString();

test("wall-clock times convert in the note's time zone", () => {
  assert.equal(iso(zonedTimeToInstant("2026-12-10", "15:00", "Asia/Seoul")), "2026-12-10T06:00:00.000Z");
  assert.equal(iso(zonedTimeToInstant("2026-12-10", "15:00", "Asia/Kuala_Lumpur")), "2026-12-10T07:00:00.000Z");
  assert.equal(iso(zonedTimeToInstant("2026-12-10", "00:15", "America/Los_Angeles")), "2026-12-10T08:15:00.000Z");
  assert.equal(iso(zonedTimeToInstant("2026-07-01", "09:00", "Europe/Berlin")), "2026-07-01T07:00:00.000Z");
  // New York, 2026: clocks jump 02:00→03:00 on 8 March and fall back on 1 November.
  assert.equal(iso(zonedTimeToInstant("2026-03-08", "02:30", "America/New_York")), "2026-03-08T07:30:00.000Z"); // skipped: just after the jump (03:30 EDT)
  assert.equal(iso(zonedTimeToInstant("2026-03-08", "03:30", "America/New_York")), "2026-03-08T07:30:00.000Z");
  assert.equal(iso(zonedTimeToInstant("2026-11-01", "01:30", "America/New_York")), "2026-11-01T05:30:00.000Z"); // repeated: first (EDT)
  assert.equal(iso(zonedTimeToInstant("2026-11-01", "03:00", "America/New_York")), "2026-11-01T08:00:00.000Z");
});

test("reminders: 30 minutes before each timed date tag, future only, nearest first", () => {
  const now = new Date("2026-12-09T09:00:00Z"); // 17:00 in Kuala Lumpur
  const notes = [
    { id: "a", tags: ["회의", "2026-12-10 15:00"] },
    { id: "b", tags: ["2026-12-09 17:20"] },          // starts in 20 minutes: reminder time already passed
    { id: "c", tags: ["2026-12-09 18:00", "2026-12-24"] }, // all-day tag: no reminder
    { id: "d", tags: ["2028-01-01 09:00"] },           // beyond a year ahead
  ];
  assert.deepEqual(computeReminders(notes, { timeZone: "Asia/Kuala_Lumpur", now }), [
    { key: "c|2026-12-09 18:00", fireAt: "2026-12-09T09:30:00.000Z" },
    { key: "a|2026-12-10 15:00", fireAt: "2026-12-10T06:30:00.000Z" },
  ]);
  const many = Array.from({ length: 250 }, (_, i) => ({ id: `n${i}`, tags: [`2026-12-${String(10 + (i % 20)).padStart(2, "0")} 10:00`] }));
  assert.equal(computeReminders(many, { timeZone: "UTC", now }).length, MAX_REMINDERS);
});

test("reminder keys round-trip and signatures change with content", () => {
  const key = reminderKey("3f2c-uuid", "2026-12-10 15:00");
  assert.deepEqual(parseReminderKey(key), { noteId: "3f2c-uuid", tagKey: "2026-12-10 15:00" });
  assert.equal(parseReminderKey("no-separator"), null);
  const a = remindersSignature([{ key, fireAt: "2026-12-10T06:30:00.000Z" }], "ko");
  assert.notEqual(a, remindersSignature([{ key, fireAt: "2026-12-10T06:31:00.000Z" }], "ko"));
  assert.notEqual(a, remindersSignature([{ key, fireAt: "2026-12-10T06:30:00.000Z" }], "en"));
});

test("only real push services are accepted as endpoints", () => {
  for (const url of [
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/gAAA",
    "https://web.push.apple.com/QOx",
    "https://wns2-par02p.notify.windows.com/w/?token=x",
  ]) assert.equal(isAllowedPushEndpoint(url), true, url);
  for (const url of [
    "http://fcm.googleapis.com/fcm/send/x",
    "https://fcm.googleapis.com:8443/x",
    "https://evil.example/fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.example/x",
    "https://user:pass@fcm.googleapis.com/x",
    "https://169.254.169.254/latest",
    "https://localhost/x",
    "not a url",
  ]) assert.equal(isAllowedPushEndpoint(url), false, url);
});

const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
const token = "t".repeat(43);
const validBody = (overrides: Record<string, unknown> = {}) => ({
  subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys },
  token, lang: "ko",
  reminders: [{ key: "a|2026-12-10 15:00", fireAt: "2026-12-10T06:30:00.000Z" }],
  ...overrides,
});

test("sync requests are validated and the token is only kept as a hash", () => {
  const now = new Date("2026-12-09T09:00:00Z");
  const parsed = parseSyncRequest(validBody(), now);
  assert.equal(parsed.tokenHash, createHash("sha256").update(token).digest("hex"));
  assert.equal(parsed.tokenHash, hashToken(token));
  assert.equal(parsed.lang, "ko");
  assert.deepEqual(parsed.reminders, [{ key: "a|2026-12-10 15:00", fireAt: "2026-12-10T06:30:00.000Z" }]);
  assert.equal(parseSyncRequest(validBody({ lang: "xx" }), now).lang, "en");

  const bad = (body: unknown) => assert.throws(() => parseSyncRequest(body, now), InvalidPushRequest);
  bad(null);
  bad(validBody({ token: "short" }));
  bad(validBody({ subscription: { endpoint: "https://evil.example/x", keys } }));
  bad(validBody({ subscription: { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "x", auth: "y" } } }));
  bad(validBody({ reminders: "nope" }));
  bad(validBody({ reminders: Array.from({ length: 201 }, (_, i) => ({ key: `k|${i}`, fireAt: "2026-12-10T06:30:00.000Z" })) }));
  bad(validBody({ reminders: [{ key: "a|x", fireAt: "tomorrow" }] }));
  bad(validBody({ reminders: [{ key: "a|x", fireAt: "2026-12-01T00:00:00.000Z" }] })); // more than a day in the past
  bad(validBody({ reminders: [{ key: "a|x", fireAt: "2029-01-01T00:00:00.000Z" }] })); // too far ahead
  bad(validBody({ reminders: [{ key: "no-separator", fireAt: "2026-12-10T06:30:00.000Z" }] }));
  bad(validBody({ reminders: [{ key: "a|x", fireAt: "2026-12-10T06:30:00Z" }, { key: "a|x", fireAt: "2026-12-10T06:30:00Z" }] }));

  assert.equal(parseUnsubscribeRequest({ subscription: { endpoint: "https://web.push.apple.com/x" }, token }).tokenHash, hashToken(token));
});

// A browser's push keys, so the test can decrypt what the server sends.
function fakeBrowser() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const authSecret = Buffer.from("0123456789abcdef");
  return {
    ecdh, authSecret,
    keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: authSecret.toString("base64url") },
  };
}

function hkdf(salt: Buffer, ikm: Buffer, info: Buffer, length: number) {
  const prk = createHmac("sha256", salt).update(ikm).digest();
  return createHmac("sha256", prk).update(Buffer.concat([info, Buffer.from([1])])).digest().subarray(0, length);
}

/** RFC 8291 aes128gcm decryption, as a browser would do it. */
function decrypt(body: Buffer, browser: ReturnType<typeof fakeBrowser>) {
  const salt = body.subarray(0, 16);
  const idLength = body[20];
  const serverKey = body.subarray(21, 21 + idLength);
  const ciphertext = body.subarray(21 + idLength);
  const shared = browser.ecdh.computeSecret(serverKey);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), browser.ecdh.getPublicKey(), serverKey]);
  const ikm = hkdf(browser.authSecret, shared, keyInfo, 32);
  const cek = hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12);
  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(ciphertext.subarray(ciphertext.length - 16));
  const plain = Buffer.concat([decipher.update(ciphertext.subarray(0, ciphertext.length - 16)), decipher.final()]);
  return plain.subarray(0, plain.lastIndexOf(2)).toString("utf8");
}

test("sendPush signs with VAPID and encrypts a payload only the browser can read", async () => {
  const vapid = { ...webpush.generateVAPIDKeys(), subject: "mailto:info@tagworks.io" };
  const browser = fakeBrowser();
  let captured: { url: string; init: RequestInit } | null = null;
  const fakeFetch = (async (url: string, init: RequestInit) => {
    captured = { url, init };
    return new Response(null, { status: 201 });
  }) as unknown as typeof fetch;

  const payload = reminderPayload("ko", [{ key: "a|2026-12-10 15:00", fireAt: "2026-12-10T06:30:00.000Z" }]);
  const result = await sendPush({ endpoint: "https://fcm.googleapis.com/fcm/send/x", ...browser.keys }, payload, vapid, fakeFetch);
  assert.deepEqual(result, { ok: true, gone: false, status: 201 });

  const { url, init } = captured!;
  const headers = init.headers as Record<string, string>;
  assert.equal(url, "https://fcm.googleapis.com/fcm/send/x");
  assert.equal(headers["Content-Encoding"], "aes128gcm");
  assert.equal(headers.TTL, "1800");
  assert.equal(headers.Urgency, "high");

  // VAPID: a JWT for the push service's origin, signed by our private key.
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(headers.Authorization)!;
  assert.equal(k, vapid.publicKey);
  const [header, claims, signature] = jwt.split(".");
  assert.equal(JSON.parse(Buffer.from(claims, "base64url").toString()).aud, "https://fcm.googleapis.com");
  const raw = Buffer.from(vapid.publicKey, "base64url");
  const publicKey = createPublicKey({ key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") }, format: "jwk" });
  assert.ok(verify("sha256", Buffer.from(`${header}.${claims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")));

  // Encrypted body: decrypts to the payload, and holds no note text.
  const body = Buffer.from(init.body as Uint8Array);
  assert.ok(!body.toString("latin1").includes("2026-12-10"));
  assert.deepEqual(JSON.parse(decrypt(body, browser)), payload);
});

test("sendPush reports gone subscriptions and network failures", async () => {
  const vapid = { ...webpush.generateVAPIDKeys(), subject: "mailto:info@tagworks.io" };
  const target = { endpoint: "https://fcm.googleapis.com/fcm/send/x", ...fakeBrowser().keys };
  const payload = reminderPayload("en", []);
  const status = (code: number) => (async () => new Response(null, { status: code })) as unknown as typeof fetch;
  assert.deepEqual(await sendPush(target, payload, vapid, status(410)), { ok: false, gone: true, status: 410 });
  assert.deepEqual(await sendPush(target, payload, vapid, status(404)), { ok: false, gone: true, status: 404 });
  assert.deepEqual(await sendPush(target, payload, vapid, status(500)), { ok: false, gone: false, status: 500 });
  const broken = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
  assert.deepEqual(await sendPush(target, payload, vapid, broken), { ok: false, gone: false, status: 0 });
});

test("the job sends one push per browser and reports each outcome", async () => {
  const vapid = { ...webpush.generateVAPIDKeys(), subject: "mailto:info@tagworks.io" };
  const row = (id: string, endpoint: string): DueRow => ({
    subscription_id: id, endpoint, ...fakeBrowser().keys, lang: "ko",
    reminders: [{ key: `${id}|2026-12-10 15:00`, fireAt: "2026-12-10T06:30:00.000Z" }],
  });
  const reports: [string, boolean, boolean][] = [];
  const db = {
    claimDue: async () => [row("s1", "https://fcm.googleapis.com/ok"), row("s2", "https://fcm.googleapis.com/gone"), row("s3", "https://fcm.googleapis.com/fail")],
    report: async (id: string, ok: boolean, gone: boolean) => { reports.push([id, ok, gone]); },
  };
  const fakeFetch = (async (url: string) => new Response(null, { status: url.endsWith("ok") ? 201 : url.endsWith("gone") ? 410 : 503 })) as unknown as typeof fetch;
  const result = await runNotesReminderJob(db, vapid, { fetchImpl: fakeFetch });
  assert.deepEqual(result, { browsers: 3, sent: 1, gone: 1, failed: 1 });
  assert.deepEqual(reports.sort(), [["s1", true, false], ["s2", false, true], ["s3", false, false]]);
});
