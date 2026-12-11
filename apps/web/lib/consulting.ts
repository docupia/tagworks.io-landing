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

/** What I help with, in the order shown on /consulting and the home page. [english, korean]. */
export const CONSULTING_SERVICES: { topic: Exclude<ConsultingTopic, "other">; icon: string; name: [string, string]; body: [string, string] }[] = [
  {
    topic: "integration",
    icon: "🔌",
    name: ["API, payment and booking integration", "API·결제·예약 연동"],
    body: [
      "I read the provider's REST API docs and connect payments, bookings or commerce to your service, error cases included.",
      "결제·예약·커머스 서비스의 REST API 문서를 읽고, 예외 상황까지 챙겨서 내 서비스에 연결해요.",
    ],
  },
  {
    topic: "automation",
    icon: "⚙️",
    name: ["Automating repetitive work", "반복 업무 자동화"],
    body: [
      "We find the copying, pasting and spreadsheet chores that eat your week and hand them to scripts and tools.",
      "매주 손으로 옮기고 붙여 넣는 일을 찾아서 스크립트와 도구에 맡겨요.",
    ],
  },
  {
    topic: "ai",
    icon: "🤖",
    name: ["Bringing in AI agents (MCP)", "AI 에이전트(MCP) 도입"],
    body: [
      "Connect AI assistants to your own data and tools with MCP, so they do real work instead of only answering questions.",
      "MCP로 AI 비서를 우리 회사의 데이터와 도구에 연결해서, 대답만 하지 않고 실제로 일하게 만들어요.",
    ],
  },
  {
    topic: "diagnosis",
    icon: "🔍",
    name: ["Efficiency check", "효율 진단"],
    body: [
      "Walk me through how the work runs today, and I will point out where time leaks and what to fix first.",
      "지금 일이 어떻게 돌아가는지 들려주시면, 시간이 새는 곳과 먼저 고칠 것을 짚어 드려요.",
    ],
  },
];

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
      `${siteUrl}/admin?tab=consulting`,
    ].join("\n"),
  };
}
