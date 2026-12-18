// /consulting ("Request a Website"): services, cases and the request form rules, shared by the page, its action and /admin.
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
 * /consulting is the "Request a Website" page (2026-12-18): people ask TagWorks to build a site.
 * Hosting is where they publish their own HTML. The project types below are what the form asks;
 * they are not database values. A website request is stored with topic WEBSITE_REQUEST_TOPIC
 * (an existing allowed value) and the project type as the first line of the message, so the
 * migration, the rate limit and older inquiries stay as they are.
 */
export const WEBSITE_PROJECTS = ["landing", "site", "redesign", "other"] as const;
export type WebsiteProject = (typeof WEBSITE_PROJECTS)[number];
export const WEBSITE_REQUEST_TOPIC: ConsultingTopic = "other";
/** Room for the "Project type: …" line inside the 3000-character database limit. */
export const WEBSITE_REQUEST_LIMITS = { details: 2800 } as const;

/** Project type names. [english, korean]. */
export const WEBSITE_PROJECT_NAMES: Record<WebsiteProject, [string, string]> = {
  landing: ["Landing page", "랜딩 페이지"],
  site: ["Small business or personal site", "소규모 사업·개인 소개 사이트"],
  redesign: ["Redesign of an existing site", "기존 사이트 개편"],
  other: ["Something else", "기타"],
};

/** What can be built, in the order shown on /consulting and the home page. [english, korean]. */
export const WEBSITE_SERVICES: { project: Exclude<WebsiteProject, "other">; icon: string; name: [string, string]; body: [string, string] }[] = [
  {
    project: "landing",
    icon: "📄",
    name: WEBSITE_PROJECT_NAMES.landing,
    body: [
      "One page for a product, event or campaign that leads visitors to get in touch or sign up.",
      "제품·행사·캠페인을 소개하고 문의나 신청으로 이어지는 한 페이지.",
    ],
  },
  {
    project: "site",
    icon: "🏪",
    name: WEBSITE_PROJECT_NAMES.site,
    body: [
      "A few pages that introduce your business or yourself: what you do and how to reach you.",
      "하는 일과 연락 방법을 담아 사업이나 나를 소개하는 몇 페이지짜리 사이트.",
    ],
  },
  {
    project: "redesign",
    icon: "🛠️",
    name: WEBSITE_PROJECT_NAMES.redesign,
    body: [
      "Rework an existing site so it is easier to read, works well on phones and is simpler to update.",
      "기존 사이트를 더 읽기 쉽고, 휴대폰에서도 잘 보이고, 고치기 쉽게 개편해요.",
    ],
  },
];

/**
 * A finished website to show on /consulting. Plain text only. Add one only
 * with the client's permission to show it; leave the client unnamed unless they agree.
 * [english, korean] pairs follow text() in lib/i18n.
 */
export interface ConsultingCase {
  slug: string;
  project: Exclude<WebsiteProject, "other">;
  title: [string, string];
  problem: [string, string];
  result: [string, string];
  /** The before → after number shown on the home page, e.g. ["3 hours → 10 minutes a day", "하루 3시간 → 10분"]. */
  metric?: [string, string];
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

/** A website request: stored like an inquiry, plus the project type and the details as typed. */
export type WebsiteRequestInput = ConsultingInquiryInput & { project: WebsiteProject; details: string };

export type ConsultingError = "name" | "email" | "topic" | "message" | "consent";
export type WebsiteRequestError = "name" | "email" | "project" | "message" | "consent";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isConsultingTopic(value: unknown): value is ConsultingTopic {
  return typeof value === "string" && (CONSULTING_TOPICS as readonly string[]).includes(value);
}

function parseContact(data: FormData, locale: string):
  { ok: true; value: { name: string; email: string; company: string | null; locale: Locale } } | { ok: false; error: "name" | "email" } {
  const name = String(data.get("name") ?? "").replace(/\s+/g, " ").trim();
  if (!name || name.length > CONSULTING_LIMITS.name) return { ok: false, error: "name" };
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return { ok: false, error: "email" };
  const companyRaw = String(data.get("company") ?? "").replace(/\s+/g, " ").trim().slice(0, CONSULTING_LIMITS.company);
  return {
    ok: true,
    value: {
      name,
      email,
      company: companyRaw || null,
      locale: (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : "en",
    },
  };
}

function cleanMessage(data: FormData, field: string) {
  return String(data.get(field) ?? "").replace(/\r\n?/g, "\n").trim();
}

/** Validates the older consulting form (kept for its tests and any form still posting topics). */
export function parseConsultingInquiry(data: FormData, locale: string):
  { ok: true; value: ConsultingInquiryInput } | { ok: false; error: ConsultingError } {
  const contact = parseContact(data, locale);
  if (!contact.ok) return contact;
  const topic = data.get("topic");
  if (!isConsultingTopic(topic)) return { ok: false, error: "topic" };
  const message = cleanMessage(data, "message");
  if (!message || message.length > CONSULTING_LIMITS.message) return { ok: false, error: "message" };
  if (data.get("consent") !== "yes") return { ok: false, error: "consent" };
  const { name, email, company, locale: cleanLocale } = contact.value;
  return { ok: true, value: { name, email, company, topic, message, locale: cleanLocale } };
}

export function isWebsiteProject(value: unknown): value is WebsiteProject {
  return typeof value === "string" && (WEBSITE_PROJECTS as readonly string[]).includes(value);
}

/**
 * Validates the "Request a Website" form. The stored message starts with the
 * project type in English, so /admin shows it without a schema change.
 */
export function parseWebsiteRequest(data: FormData, locale: string):
  { ok: true; value: WebsiteRequestInput } | { ok: false; error: WebsiteRequestError } {
  const contact = parseContact(data, locale);
  if (!contact.ok) return contact;
  const project = data.get("project");
  if (!isWebsiteProject(project)) return { ok: false, error: "project" };
  const details = cleanMessage(data, "message");
  if (!details || details.length > WEBSITE_REQUEST_LIMITS.details) return { ok: false, error: "message" };
  if (data.get("consent") !== "yes") return { ok: false, error: "consent" };
  return {
    ok: true,
    value: {
      ...contact.value,
      topic: WEBSITE_REQUEST_TOPIC,
      message: `Project type: ${WEBSITE_PROJECT_NAMES[project][0]}\n\n${details}`,
      project,
      details,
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

/** Plain-text notice for the admin inbox. Website requests name the project type. */
export function consultingAdminEmail(input: ConsultingInquiryInput | WebsiteRequestInput, ownerId: string | null, siteUrl: string) {
  const project = "project" in input ? WEBSITE_PROJECT_NAMES[input.project][0] : null;
  return {
    subject: project
      ? `[TagWorks] Website request: ${project} — ${input.name}`
      : `[TagWorks] Consulting: ${TOPIC_NAMES[input.topic]} — ${input.name}`,
    replyTo: input.email,
    text: [
      `Name: ${input.name}`,
      `Email: ${input.email}`,
      `Company: ${input.company ?? "-"}`,
      project ? `Project type: ${project}` : `Topic: ${TOPIC_NAMES[input.topic]}`,
      `Account: ${ownerId ?? "not signed in"}`,
      `Language: ${input.locale}`,
      "",
      "details" in input ? input.details : input.message,
      "",
      `${siteUrl}/admin?tab=consulting`,
    ].join("\n"),
  };
}
