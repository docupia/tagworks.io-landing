import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ALLOWED_DESTINATIONS, carriedDestination } from "../lib/auth-destinations";
import { BETA_PATH, betaAdminEmail, parseBetaApplication } from "../lib/notes/beta";
import { WORKS } from "../lib/works";

const form = (entries: [string, string][]) => {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
};

test("beta applications keep known devices once and a trimmed use case", () => {
  const parsed = parseBetaApplication(form([["devices", "mac"], ["devices", "toaster"], ["devices", "mac"], ["devices", "iphone"], ["use_case", "  가족 일정\r\n지출  "]]), "ko");
  assert.deepEqual(parsed, { ok: true, value: { devices: ["mac", "iphone"], useCase: "가족 일정\n지출", locale: "ko" } });
  assert.equal(parseBetaApplication(form([["devices", "mac"], ["use_case", "x"]]), "xx").ok && "en", "en");
});

test("beta applications need a device and a use case", () => {
  assert.deepEqual(parseBetaApplication(form([["use_case", "x"]]), "en"), { ok: false, error: "devices" });
  assert.deepEqual(parseBetaApplication(form([["devices", "other"], ["use_case", "   "]]), "en"), { ok: false, error: "use_case" });
  assert.deepEqual(parseBetaApplication(form([["devices", "other"], ["use_case", "x".repeat(1001)]]), "en"), { ok: false, error: "use_case" });
});

test("the apply page stays a login destination; recruiting closed when Notes went live (2026-12-14)", () => {
  assert.equal(carriedDestination(BETA_PATH), BETA_PATH);
  assert.ok(ALLOWED_DESTINATIONS.has(BETA_PATH));
  const notes = WORKS.find((work) => work.slug === "notes");
  assert.equal(notes?.status, "live");
  assert.equal(notes?.recruiting, undefined);
  const sitemap = readFileSync(join(__dirname, "..", "app", "sitemap.xml"), "utf8");
  assert.ok(!sitemap.includes(`<loc>https://tagworks.io${BETA_PATH}</loc>`));
});

test("the admin email carries the application and replies to the applicant", () => {
  const message = betaAdminEmail({ devices: ["android"], useCase: "가계부", locale: "ko" }, "a@example.com", "https://tagworks.io");
  assert.equal(message.replyTo, "a@example.com");
  assert.match(message.text, /Devices: android/);
  assert.match(message.text, /가계부/);
  assert.match(message.text, /https:\/\/tagworks\.io\/admin\?tab=beta/);
});
