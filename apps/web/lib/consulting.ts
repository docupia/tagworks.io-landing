// /consulting: services, cases and the inquiry form rules, shared by the page, its action and /admin.
// Database side: supabase/migrations/202612100001_consulting_inquiries.sql.
// Cases live here in code (brand decision 2026-12-10); only inquiries go to the database.

import { LOCALES, type Locale } from "@/lib/i18n";

export const CONSULTING_PATH = "/consulting";
export const CONSULTING_TOPICS = ["integration", "automation", "ai", "diagnosis", "other"] as const;
export type ConsultingTopic = (typeof CONSULTING_TOPICS)[number];
export const CONSULTING_STATUSES = ["new", "replied", "call", "proposal", "won", "closed"] as const;
export type ConsultingStatus = (typeof CONSULTING_STATUSES)[number];
export const CONSULTING_LIMITS = { name: 100, company: 200, message: 3000 } as const;

/**
 * A finished piece of work to show on /consulting. Plain text only. Add one
 * only with the client's permission; leave the client unnamed unless they agree.
 * [english, korean] pairs follow text() in lib/i18n.
 */
export interface ConsultingCase {
  slug: string;
  topic: Exclude<ConsultingTopic, "other">;
  title: [string, string];
  problem: [string, string];
  result: [string, string];
  year: number;
}

/** Empty until the first case can be shown; the page hides the section while empty. */
export const CONSULTING_CASES: ConsultingCase[] = [];

export type ConsultingInquiryInput = {
  name: string;
  email: string;
  company: string | null;
  topic: ConsultingTopic;
  message: string;
  locale: Locale;
};

export type ConsultingError = "name" | "email" | "topic" | "message" | "consent";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isConsultingTopic(value: unknown): value is ConsultingTopic {
  return typeof value === "string" && (CONSULTING_TOPICS as readonly string[]).includes(value);
}

/** Validates the inquiry form. Returns the cleaned input or the first field error. */
export function parseConsultingInquiry(data: FormData, locale: string):
  { ok: true; value: ConsultingInquiryInput } | { ok: false; error: ConsultingError } {
  const name = String(data.get("name") ?? "").replace(/\s+/g, " ").trim();
  if (!name || name.length > CONSULTING_LIMITS.name) return { ok: false, error: "name" };
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return { ok: false, error: "email" };
  const companyRaw = String(data.get("company") ?? "").replace(/\s+/g, " ").trim().slice(0, CONSULTING_LIMITS.company);
  const topic = data.get("topic");
  if (!isConsultingTopic(topic)) return { ok: false, error: "topic" };
  const message = String(data.get("message") ?? "").replace(/\r\n?/g, "\n").trim();
  if (!message || message.length > CONSULTING_LIMITS.message) return { ok: false, error: "message" };
  if (data.get("consent") !== "yes") return { ok: false, error: "consent" };
  return {
    ok: true,
    value: {
      name,
      email,
      company: companyRaw || null,
      topic,
      message,
      locale: (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : "en",
    },
  };
}

const TOPIC_NAMES: Record<ConsultingTopic, string> = {
  integration: "API, payment and booking integration",
  automation: "Automating repetitive work",
  ai: "Bringing in AI agents (MCP)",
  diagnosis: "Efficiency check",
  other: "Something else",
};

/** Plain-text notice for the admin inbox. */
export function consultingAdminEmail(input: ConsultingInquiryInput, ownerId: string | null, siteUrl: string) {
  return {
    subject: `[TagWorks] Consulting: ${TOPIC_NAMES[input.topic]} — ${input.name}`,
    replyTo: input.email,
    text: [
      `Name: ${input.name}`,
      `Email: ${input.email}`,
      `Company: ${input.company ?? "-"}`,
      `Topic: ${TOPIC_NAMES[input.topic]}`,
      `Account: ${ownerId ?? "not signed in"}`,
      `Language: ${input.locale}`,
      "",
      input.message,
      "",
      `${siteUrl}/admin#consulting`,
    ].join("\n"),
  };
}
