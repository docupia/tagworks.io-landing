import assert from "node:assert/strict";
import test from "node:test";
import {
  confirmationEmail, confirmUrl, hashToken, isToken, newsletterCsv, newToken, parseSubscribe, unsubscribeUrl,
} from "../lib/newsletter";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};

test("subscribe form: email is normalized, source is whitelisted", () => {
  const parsed = parseSubscribe(form({ email: "  Me@Example.COM ", source: "home" }), "ko");
  assert.deepEqual(parsed, { ok: true, value: { email: "me@example.com", locale: "ko", source: "home" } });
  const odd = parseSubscribe(form({ email: "me@example.com", source: "evil" }), "xx");
  assert.ok(odd.ok);
  assert.equal(odd.value.source, null);
  assert.equal(odd.value.locale, "en");
  assert.deepEqual(parseSubscribe(form({ email: "nope" }), "en"), { ok: false, error: "email" });
});

test("tokens are URL-safe, unique and only their hash is stored", () => {
  const a = newToken();
  const b = newToken();
  assert.ok(isToken(a) && isToken(b));
  assert.notEqual(a, b);
  assert.match(hashToken(a), /^[0-9a-f]{64}$/);
  assert.notEqual(hashToken(a), hashToken(b));
  for (const bad of ["", "short", "has space in it but is long enough!!!!!!", "../../etc/passwd/../../../aaaaaaaaaaa", 42]) {
    assert.equal(isToken(bad), false);
  }
});

test("the confirmation email has the link and nothing else to click", () => {
  const token = newToken();
  const mail = confirmationEmail({ email: "me@example.com", locale: "ko", source: null }, token, "https://tagworks.io");
  assert.equal(mail.to, "me@example.com");
  assert.equal(mail.subject, "TagWorks 구독을 확인해 주세요");
  assert.ok(mail.text.includes(confirmUrl("https://tagworks.io", token)));
  assert.ok(!mail.text.includes(hashToken(token)));
});

test("CSV export escapes cells and adds unsubscribe links", () => {
  const csv = newsletterCsv([
    { email: "a@example.com", locale: "ko", confirmed_at: new Date("2026-12-10T01:02:03Z"), unsubscribe_token: "t".repeat(43) },
    { email: "=cmd@example.com", locale: "en", confirmed_at: null, unsubscribe_token: "u".repeat(43) },
  ], "https://tagworks.io");
  const lines = csv.trim().split("\r\n");
  assert.equal(lines[0], "email,locale,confirmed_at,unsubscribe_url");
  assert.equal(lines[1], `a@example.com,ko,2026-12-10T01:02:03.000Z,${unsubscribeUrl("https://tagworks.io", "t".repeat(43))}`);
  assert.ok(lines[2].startsWith("'=cmd@example.com,en,,"));
});
