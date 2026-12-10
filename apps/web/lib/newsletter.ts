// E-mail subscription (double opt-in): form rules, tokens and e-mail text.
// Database side: supabase/migrations/202612100002_newsletter.sql.

import { createHash, randomBytes } from "node:crypto";
import { LOCALES, text, type Locale } from "@/lib/i18n";

export const SUBSCRIBE_PATH = "/subscribe";
export const NEWSLETTER_SOURCES = ["home", "blog", "post", "subscribe", "bambooecho"] as const;
export type NewsletterSource = (typeof NEWSLETTER_SOURCES)[number];

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;

export type SubscribeInput = { email: string; locale: Locale; source: NewsletterSource | null };

export function parseSubscribe(data: FormData, locale: string):
  { ok: true; value: SubscribeInput } | { ok: false; error: "email" } {
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return { ok: false, error: "email" };
  const source = String(data.get("source") ?? "");
  return {
    ok: true,
    value: {
      email,
      locale: (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : "en",
      source: (NEWSLETTER_SOURCES as readonly string[]).includes(source) ? (source as NewsletterSource) : null,
    },
  };
}

/** A random URL-safe token (43 characters). */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

/** Only this hash of a confirmation token is stored. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function confirmUrl(siteUrl: string, token: string) {
  return `${siteUrl}${SUBSCRIBE_PATH}/confirm?token=${token}`;
}

export function unsubscribeUrl(siteUrl: string, token: string) {
  return `${siteUrl}${SUBSCRIBE_PATH}/unsubscribe?token=${token}`;
}

export function confirmationEmail(input: SubscribeInput, token: string, siteUrl: string) {
  const tx = (english: string, korean: string) => text(input.locale, english, korean);
  return {
    to: input.email,
    subject: tx("Confirm your TagWorks subscription", "TagWorks 구독을 확인해 주세요"),
    text: [
      tx("Hello,", "안녕하세요."),
      "",
      tx(
        "Someone (hopefully you) asked to get an e-mail when new posts and works go up on TagWorks. To confirm, open this link within 7 days:",
        "TagWorks에 새 글과 작품이 올라오면 메일로 받아 보겠다는 신청이 있었어요. 직접 신청하셨다면 7일 안에 아래 링크를 열어 확인해 주세요.",
      ),
      "",
      confirmUrl(siteUrl, token),
      "",
      tx("If you did not ask for this, ignore this e-mail and nothing will be sent.", "신청하지 않으셨다면 이 메일은 무시하셔도 돼요. 더 보내지 않아요."),
      "",
      "TagWorks · https://tagworks.io",
    ].join("\n"),
  };
}

/** CSV for sending: confirmed addresses with their unsubscribe links. */
export function newsletterCsv(rows: { email: string; locale: string; confirmed_at: Date | string | null; unsubscribe_token: string }[], siteUrl: string) {
  const cell = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  // Spreadsheet apps run cells that start with = + - @ as formulas.
  const safe = (value: string) => cell(/^[=+\-@]/.test(value) ? `'${value}` : value);
  const lines = ["email,locale,confirmed_at,unsubscribe_url"];
  for (const row of rows) {
    const confirmed = row.confirmed_at ? new Date(row.confirmed_at).toISOString() : "";
    lines.push([safe(row.email), safe(row.locale), confirmed, unsubscribeUrl(siteUrl, row.unsubscribe_token)].join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}
