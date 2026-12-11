import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  CONSULTING_CASES,
  CONSULTING_STATUSES,
  CONSULTING_TOPICS,
  consultingAdminEmail,
  parseConsultingInquiry,
} from "@/lib/consulting";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const valid = {
  name: "  Hong   Gildong ",
  email: " Hong@Example.com ",
  company: "  ",
  topic: "integration",
  message: "Bookings by phone.\r\nCopied every evening.",
  consent: "yes",
};

test("a valid inquiry is cleaned", () => {
  const parsed = parseConsultingInquiry(form(valid), "ko");
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.value, {
    name: "Hong Gildong",
    email: "hong@example.com",
    company: null,
    topic: "integration",
    message: "Bookings by phone.\nCopied every evening.",
    locale: "ko",
  });
  const other = parseConsultingInquiry(form({ ...valid, company: "Acme" }), "xx");
  assert.ok(other.ok);
  assert.equal(other.value.company, "Acme");
  assert.equal(other.value.locale, "en");
});

test("each field error is reported", () => {
  const error = (patch: Record<string, string>) => {
    const parsed = parseConsultingInquiry(form({ ...valid, ...patch }), "en");
    return parsed.ok ? null : parsed.error;
  };
  assert.equal(error({ name: " " }), "name");
  assert.equal(error({ name: "x".repeat(101) }), "name");
  assert.equal(error({ email: "nope" }), "email");
  assert.equal(error({ topic: "crypto" }), "topic");
  assert.equal(error({ message: "" }), "message");
  assert.equal(error({ message: "x".repeat(3001) }), "message");
  assert.equal(error({ consent: "" }), "consent");
});

test("topics and statuses match the migration", () => {
  const sql = readFileSync(new URL("../../../supabase/migrations/202612100001_consulting_inquiries.sql", import.meta.url), "utf8");
  const list = (name: string) => [...new RegExp(`${name} in \\(([^)]*)\\)`).exec(sql)![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(list("topic"), [...CONSULTING_TOPICS]);
  assert.deepEqual(list("status"), [...CONSULTING_STATUSES]);
});

test("cases are complete when there are any", () => {
  const slugs = new Set<string>();
  for (const item of CONSULTING_CASES) {
    assert.ok(!slugs.has(item.slug));
    slugs.add(item.slug);
    for (const pair of [item.title, item.problem, item.result]) {
      assert.ok(pair[0].trim() && pair[1].trim(), item.slug);
      assert.ok(!/[<>]/.test(pair.join("")), "plain text only");
    }
  }
});

test("admin email is plain text with a reply-to", () => {
  const parsed = parseConsultingInquiry(form(valid), "ko");
  assert.ok(parsed.ok);
  const mail = consultingAdminEmail(parsed.value, null, "https://tagworks.io");
  assert.equal(mail.replyTo, "hong@example.com");
  assert.match(mail.subject, /Consulting: API, payment and booking integration — Hong Gildong/);
  assert.match(mail.text, /Account: not signed in/);
  assert.match(mail.text, /https:\/\/tagworks\.io\/admin\?tab=consulting$/);
});
