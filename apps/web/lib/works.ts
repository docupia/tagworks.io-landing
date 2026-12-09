// What's on the shelf: the works shown at /works and /works/[slug] (and on the home page).
// Copy is [English, Korean]; other languages come from lib/translations.ts like every tx() string.
// When you add a work, add /works/<slug> to app/sitemap.xml (tests/works.test.ts checks this).

export type WorkSlug = "hosting" | "notes";
type Copy = [english: string, korean: string];

export interface Work {
  slug: WorkSlug;
  name: string;
  /** Where the work itself lives. */
  href: string;
  status: "live" | "beta";
  /** Month the work was started, YYYY-MM. */
  started: string;
  summary: Copy;
  why: Copy;
  features: Copy[];
  open: Copy;
  /** Page where testers can apply, while a beta is recruiting. */
  recruiting?: string;
}

export const WORKS: Work[] = [
  {
    slug: "hosting",
    name: "TagWorks Hosting",
    href: "/hosting",
    status: "live",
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
  },
  {
    slug: "notes",
    name: "TagWorks Notes",
    href: "/notes",
    status: "beta",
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
    recruiting: "/works/notes/beta",
  },
];

export function getWork(slug: string): Work | undefined {
  return WORKS.find((work) => work.slug === slug);
}
