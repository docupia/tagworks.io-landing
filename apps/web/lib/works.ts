// What's on the shelf: the works shown at /labs and /labs/[slug] (and on the home page).
// Copy is [English, Korean]; other languages come from lib/translations.ts like every tx() string.
// When you add a work, run `npm run sitemap` to add /labs/<slug> to app/sitemap.xml (tests check this).
// Works stay in code, not the database (brand decision 2026-12-10); the fields match what a
// future works table would hold, so moving them later is a copy.

import { tagKey } from "./blog-pillars";

export type WorkSlug = "hosting" | "notes" | "bambooecho";
type Copy = [english: string, korean: string];

/** Released (running for real users), beta (usable, still changing), experiment (a try-out). */
export const WORK_STATUSES = ["live", "beta", "experiment"] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];
export const WORK_KINDS = ["app", "tool", "game"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

/** Thumbnail drawn in CSS when a work has no picture yet: two colours and a short mark. */
export interface WorkArt {
  from: string;
  to: string;
  mark: string;
}

export interface Work {
  slug: WorkSlug;
  name: string;
  /** Where the work itself lives. */
  href: string;
  status: WorkStatus;
  kind: WorkKind;
  /** Topic tags, matched by the same tag engine as blog tags (e.g. "만들기", "AI와일하기"). */
  tags: string[];
  /** Pinned works come first on /labs and always show on the home page. */
  pinned?: boolean;
  /** Picture under /public (16:9). Without one, `art` is drawn. */
  image?: string;
  art: WorkArt;
  /** Month the work was started, YYYY-MM. */
  started: string;
  summary: Copy;
  why: Copy;
  features: Copy[];
  open: Copy;
  /** Page where testers can apply, while a beta is recruiting. */
  recruiting?: string;
  /** Direct call to action on the card, so visitors can start without reading the work's page first. */
  start?: WorkStart;
  /** Blog post linked from this work's project block on the home page (a published slug; tests check it). */
  homePost?: string;
}

/** A card button: one target for visitors, another for signed-in members. */
export interface WorkStart {
  label: Copy;
  href: string;
  signedInLabel: Copy;
  signedInHref: string;
}

export const WORKS: Work[] = [
  {
    slug: "hosting",
    name: "TagWorks Hosting",
    href: "/hosting",
    status: "live",
    kind: "tool",
    tags: ["만들기", "AI와일하기", "HTML", "MCP"],
    pinned: true,
    art: { from: "#2563eb", to: "#0ea5e9", mark: "</>" },
    homePost: "publish-claude-artifacts",
    started: "2026-09",
    summary: [
      "Publish an HTML page made with AI as a permanent link, and see where visitors come from and what they click.",
      "AI로 만든 HTML 페이지를 고정 링크로 공개하고, 방문자가 어디서 와서 무엇을 눌렀는지까지 봅니다.",
    ],
    why: [
      "AI can make a good page in minutes, but sharing it still meant hosting, a domain and a deploy. Hosting turns that last step into one upload, or one request to your AI.",
      "AI로 몇 분 만에 쓸 만한 페이지를 만들 수 있게 됐지만, 공유하려면 여전히 호스팅과 도메인, 배포가 필요했어요. Hosting은 그 마지막 단계를 업로드 한 번, 또는 AI에게 하는 부탁 한 번으로 줄입니다.",
    ],
    features: [
      ["A permanent link and QR code. Updating the page keeps the same link.", "고정 링크와 QR 코드. 페이지를 고쳐도 링크는 그대로예요."],
      ["See where visitors came from and which links they clicked.", "방문자가 어디서 왔는지, 어떤 링크를 눌렀는지 보여 줘요."],
      ["Your AI can publish for you through MCP or the REST API.", "MCP나 REST API로 AI가 직접 공개할 수 있어요."],
      ["Your first link is free. Paid plans start at $5 a month.", "첫 링크는 무료, 유료 플랜은 월 5달러부터예요."],
    ],
    open: ["Open TagWorks Hosting", "TagWorks Hosting 열기"],
    start: {
      label: ["Start hosting free", "호스팅 무료로 시작하기"],
      href: "/account/signup",
      signedInLabel: ["Upload HTML", "HTML 업로드"],
      signedInHref: "/hosting/pages/new",
    },
  },
  {
    slug: "notes",
    name: "TagWorks Notes",
    href: "/notes",
    status: "beta",
    kind: "app",
    tags: ["만들기", "메모", "일정", "PWA"],
    pinned: true,
    art: { from: "#7c3aed", to: "#ec4899", mark: "#" },
    homePost: "tagworks-notes-guide",
    started: "2026-12",
    summary: [
      "Notes whose tags know what they are: a date tag puts the note on your agenda and reminds you, an amount tag adds up.",
      "태그가 스스로 종류를 알아보는 메모. 날짜 태그를 붙이면 일정이 되어 알림이 오고, 금액 태그는 합계가 됩니다.",
    ],
    why: [
      "It started from one idea: you shouldn't have to decide whether something is a note, an event or an expense before writing it down. Add tags, and each tag works out what it is.",
      "적기 전에 이게 메모인지, 일정인지, 지출인지 먼저 정하지 않아도 되게 하자는 생각에서 시작했어요. 태그만 붙이면 태그가 스스로 종류를 알아봅니다.",
    ],
    features: [
      ["Write “tomorrow 3pm” and the note shows up on your agenda, with a reminder if you want one.", "“내일 3시”라고 적으면 일정에 올라가고, 원하면 알림도 와요."],
      ["Amounts like “12,000원” or “$12” add up; @people and places gather related notes.", "“12,000원”, “$12” 같은 금액은 합계가 되고, @사람과 장소 태그로 관련 메모를 모아 봐요."],
      ["Works offline and installs like an app. Notes stay on your device.", "오프라인에서도 되고 앱처럼 설치할 수 있어요. 메모는 기기에 저장돼요."],
      ["Turn on account sync to use the same notes on your other devices.", "계정 동기화를 켜면 다른 기기에서도 같은 메모를 써요."],
    ],
    open: ["Open TagWorks Notes", "TagWorks Notes 열기"],
    recruiting: "/labs/notes/beta",
  },  {
    // In planning (2026-12-10). /bambooecho is a preview page until the app is built there.
    slug: "bambooecho",
    name: "Bamboo Echo",
    href: "/bambooecho",
    status: "experiment",
    kind: "app",
    tags: ["만들기", "AI와일하기", "음성", "대나무숲"],
    art: { from: "#15803d", to: "#0d9488", mark: "竹" },
    homePost: "bamboo-echo-plan",
    started: "2026-12",
    summary: [
      "A bamboo forest for the AI age: say what's on your mind or make a wish out loud, with no sign-up. AI checks each recording, and the ones that pass are heard at random by others.",
      "AI 시대의 대나무숲. 가입 없이 목소리로 고민을 털어놓거나 소원을 빌어요. AI가 녹음을 검수하고, 통과한 목소리는 다른 사람이 랜덤으로 들어요.",
    ],
    why: [
      "People need somewhere to say what they can't say anywhere else, and AI is now good enough to keep that place safe without asking who you are. With consent, the worries left here can also help AI understand people better.",
      "어디에도 못 하는 말을 털어놓을 곳이 필요하고, 이제는 누구인지 묻지 않아도 AI가 그곳을 안전하게 지켜 줄 수 있어요. 동의한 범위에서는 여기 남은 고민이 AI가 사람을 더 잘 이해하는 데도 쓰일 수 있어요.",
    ],
    features: [
      ["Record up to a minute, with no account. Your voice is turned into text.", "가입 없이 최대 1분까지 녹음해요. 목소리는 글로 바뀌어요."],
      ["AI checks every recording: abuse, ads and personal details are kept out, and anything that hints at self-harm gets help information instead of being posted.", "AI가 모든 녹음을 검수해요. 욕설·광고·개인정보는 걸러지고, 자해를 암시하는 내용은 공개하지 않고 도움받을 곳을 안내해요."],
      ["Listen to others at random, and leave one quiet reaction.", "다른 사람의 목소리를 랜덤으로 듣고, 공감 하나를 남겨요."],
      ["Voices are deleted after a month; only text with personal details removed stays.", "음성은 1개월 뒤 지워지고, 개인정보를 가린 글만 남아요."],
    ],
    open: ["Preview Bamboo Echo", "Bamboo Echo 미리 보기"],
  },
];

export function getWork(slug: string): Work | undefined {
  return WORKS.find((work) => work.slug === slug);
}

/**
 * Lists show the newest first: by start month, and for the same month the work
 * added later to WORKS first. (`pinned` no longer changes the order.)
 */
export function sortWorks(works: Work[] = WORKS): Work[] {
  const order = new Map(WORKS.map((work, index) => [work.slug, index]));
  return [...works].sort((a, b) =>
    (a.started < b.started ? 1 : a.started > b.started ? -1 : 0)
    || (order.get(b.slug) ?? 0) - (order.get(a.slug) ?? 0));
}

export function isWorkKind(value: unknown): value is WorkKind {
  return typeof value === "string" && (WORK_KINDS as readonly string[]).includes(value);
}

/** Tags used by works, with counts, most used first (labels as first written). */
export function workTags(works: Work[] = WORKS): { key: string; label: string; count: number }[] {
  const byKey = new Map<string, { key: string; label: string; count: number }>();
  for (const work of works) {
    for (const label of new Set(work.tags)) {
      const key = tagKey(label);
      const entry = byKey.get(key) ?? { key, label, count: 0 };
      entry.count += 1;
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** /labs filter: by kind and/or one tag (matched by tag key). */
export function filterWorks(works: Work[], filter: { kind?: string; tag?: string }): Work[] {
  const tag = filter.tag ? tagKey(filter.tag) : null;
  return works.filter((work) =>
    (!isWorkKind(filter.kind) || work.kind === filter.kind)
    && (!tag || work.tags.some((label) => tagKey(label) === tag)));
}

/** Projects on the home page, in the order they were started (project 1 first). */
export function projectsInOrder(works: Work[] = WORKS): Work[] {
  return [...works].sort((a, b) => (a.started < b.started ? -1 : a.started > b.started ? 1 : 0));
}
