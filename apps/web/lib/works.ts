// What's on the shelf: the works shown at /labs and /labs/[slug] (and on the home page).
// Copy is [English, Korean]; other languages come from lib/translations.ts like every tx() string.
// When you add a work, run `npm run sitemap` to add /labs/<slug> to app/sitemap.xml (tests check this).
// Works stay in code, not the database (brand decision 2026-12-10); the fields match what a
// future works table would hold, so moving them later is a copy.

import { tagKey } from "./blog-pillars";

export type WorkSlug = "hosting" | "notes" | "bambooecho" | "accountbook" | "healthroutine" | "workalone" | "webdesign" | "subscriptions" | "healthrecord";
type Copy = [english: string, korean: string];

/** Released (running for real users), beta (usable, still changing), experiment (a try-out). */
export const WORK_STATUSES = ["live", "beta", "experiment"] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];
/** design: a series of web design experiments (Web Design Lab). */
export const WORK_KINDS = ["app", "tool", "game", "design"] as const;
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
  /** false: listed in Labs only, not in the home page's Projects. */
  home?: boolean;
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
  /** One-line card copy on /everyday-apps (the work is listed there when this is set). */
  everyday?: Copy;
  /** A short "try this" line under the /everyday-apps card. Only what the app does today. */
  everydayExample?: Copy;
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
    status: "live",
    kind: "app",
    tags: ["만들기", "메모", "일정", "PWA"],
    pinned: true,
    art: { from: "#7c3aed", to: "#ec4899", mark: "#" },
    homePost: "tagworks-notes-people-places",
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
    everyday: ["Write it down", "적어 두기"],
    // A tag the user adds, read on the Notes agenda. No sentence parsing, no outside calendar sync.
    everydayExample: [
      "Try it: write “Call Sam”, add “tomorrow 3pm” in the tag box, and find it on your agenda in Notes.",
      "이렇게 써 보세요: “Call Sam”이라고 적고 태그 칸에 “tomorrow 3pm”을 추가하면 Notes의 일정에서 볼 수 있어요.",
    ],
  },  {
    // Live since 2026-12-14: anonymous text posts read one at a time in a shuffled order.
    // (The voice and AI review in the plan, /blog/bamboo-echo-plan, come later.)
    slug: "bambooecho",
    name: "Bamboo Echo",
    href: "/bambooecho",
    // Shown as an experiment in Labs (menu and home rework, 2026-12-16).
    status: "experiment",
    kind: "app",
    tags: ["만들기", "대나무숲", "익명"],
    art: { from: "#15803d", to: "#0d9488", mark: "竹" },
    homePost: "bamboo-echo-text-mvp",
    started: "2026-12",
    summary: [
      "An anonymous bamboo forest: say what you can't tell anyone, and flip through other people's stories one at a time, in a random order.",
      "익명의 대나무숲. 누구에게도 못 한 말을 털어놓고, 다른 사람의 이야기를 랜덤 순서로 한 장씩 넘겨 봐요.",
    ],
    why: [
      "People need somewhere to say what they can't say anywhere else, without anyone knowing who said it. I started with the simplest version, text and a shuffled reading order, to see how the forest is used before adding voice and AI review.",
      "어디에도 못 하는 말을, 누가 했는지 모르게 털어놓을 곳이 필요해요. 목소리와 AI 검수를 붙이기 전에, 글과 랜덤 순서라는 가장 단순한 형태로 먼저 숲이 어떻게 쓰이는지 보려고 해요.",
    ],
    features: [
      ["Stories show one at a time: swipe or tap → for the next one, in a random order drawn in advance.", "이야기가 한 장씩 보여요. 넘기거나 → 를 누르면 미리 섞어 둔 랜덤 순서대로 다음 이야기가 나와요."],
      ["Posts are anonymous: readers see only the text and the date.", "글은 익명이에요. 읽는 사람에게는 글과 날짜만 보여요."],
      ["Log in to write: up to 10 posts a day, about one A4 page (2,000 characters) each.", "로그인하면 쓸 수 있어요. 하루 10번까지, 한 번에 A4 한 장(2,000자) 정도예요."],
      ["Reading needs no account.", "읽기는 로그인 없이 돼요."],
    ],
    open: ["Open Bamboo Echo", "Bamboo Echo 열기"],
  },
  {
    // MVP since 2026-12-15: the month's misc budget is booked as spent up front, and a bank
    // check shows what is really left of it. The book is kept on the device; account sync is opt-in.
    slug: "accountbook",
    name: "TagWorks Account Book",
    href: "/accountbook",
    status: "live",
    kind: "app",
    tags: ["만들기", "가계부", "돈관리"],
    art: { from: "#b45309", to: "#ca8a04", mark: "₩" },
    homePost: "accountbook-misc-envelope-mvp",
    started: "2026-12",
    summary: [
      "A household account book that doesn't need every purchase: the month's misc budget is set aside as spent, and a quick bank check shows what's really left.",
      "모든 지출을 적지 않아도 되는 가계부. 매달 잡비 예산을 미리 지출로 빼 두고, 통장 잔고와 맞춰 보면 잡비가 실제로 얼마나 남았는지 보여 줘요.",
    ],
    why: [
      "Every account book I tried broke down the same way: the small purchases never all got written down, and the book never matched the bank. So this one admits it from the start. Small spending goes into one misc envelope that is counted as spent on the 1st, and the gap with the bank tells you how the envelope really did.",
      "써 본 가계부는 늘 같은 데서 무너졌어요. 소소한 지출을 다 적지 못하고, 장부는 통장과 끝내 맞지 않았죠. 그래서 이 가계부는 처음부터 그걸 인정해요. 자잘한 지출은 매달 1일에 미리 빠지는 잡비 봉투 하나로 묶고, 통장과의 차이로 봉투가 실제로 어땠는지 알려 줘요.",
    ],
    features: [
      ["Set a monthly misc budget once; it's booked as spent on the 1st of every month.", "매달 잡비 예산을 한 번 정하면 매월 1일에 미리 지출로 잡혀요."],
      ["Record only the bigger income and spending. Logging misc purchases is optional and only shrinks the envelope.", "큰 수입과 지출만 적으면 돼요. 잡비 사용은 적어도 되고 안 적어도 되며, 적으면 봉투만 줄어요."],
      ["Type in your bank balance: the gap is the misc money really left, and one tap sets the book to the bank.", "통장 잔고를 넣으면 그 차이가 실제로 남은 잡비예요. 버튼 하나로 장부를 통장에 맞출 수 있어요."],
      ["No account needed: the book stays on your device, with a backup file to export. Log in to sync it across your devices if you want.", "계정 없이 써요. 가계부는 기기에 저장되고 백업 파일로 내보낼 수 있어요. 원하면 로그인해서 여러 기기에서 동기화할 수 있어요."],
    ],
    open: ["Open Account Book", "가계부 열기"],
    // Don't promise cent-exact bank matching until decimal amounts are confirmed in the app.
    everyday: ["See what’s left to spend", "쓸 수 있는 돈이 얼마나 남았는지 보기"],
  },
  {
    // MVP since 2026-12-15: daily routines (check or count, each at a time of day) and the morning weight.
    slug: "healthroutine",
    name: "TagWorks Health Routine",
    href: "/healthroutine",
    status: "live",
    kind: "app",
    tags: ["만들기", "운동", "건강"],
    art: { from: "#e11d48", to: "#f97316", mark: "♥" },
    homePost: "health-routine-mvp",
    started: "2026-12",
    summary: [
      "Daily exercise routines and your morning weight in one place: tick off or count each routine at its time, and watch the scale change.",
      "매일 하는 운동 루틴과 아침 몸무게를 한곳에서. 정해진 시간에 루틴을 체크하거나 갯수를 적고, 몸무게 변화를 한눈에 봐요.",
    ],
    why: [
      "Habits stick when doing them and seeing the result happen in the same place. So the routines you do every day and the weight you check every morning share one screen, and a two-week grid shows whether the routine is really becoming a habit.",
      "습관은 하는 일과 그 결과를 같은 자리에서 볼 때 붙어요. 그래서 매일 하는 루틴과 매일 아침 재는 몸무게를 한 화면에 두고, 2주 달성표로 루틴이 정말 습관이 되고 있는지 보여 줘요.",
    ],
    features: [
      ["Add routines as done / not done or as a count with a daily target, each at its own time.", "루틴을 \"했다/안 했다\" 또는 하루 목표가 있는 갯수로, 각자 시간과 함께 등록해요."],
      ["Today's list runs in time order and marks what's past its time; you can fill in earlier days too.", "오늘 화면은 시간 순으로 보여 주고 시간이 지난 루틴을 표시해요. 지난 날도 돌아가서 채울 수 있어요."],
      ["Log your weight every morning and see the change since last time, a week ago and the start, with a 30-day chart.", "매일 아침 몸무게를 적으면 지난번·일주일 전·처음과 비교한 변화와 30일 그래프를 보여 줘요."],
      ["Streaks and a two-week grid; no account needed, with a backup file to export. Log in to sync across your devices if you want.", "연속 달성일과 2주 달성표. 계정 없이 쓰고, 백업 파일로 내보낼 수 있어요. 원하면 로그인해서 여러 기기에서 동기화할 수 있어요."],
    ],
    open: ["Open Health Routine", "건강루틴 관리기 열기"],
    everyday: ["Check off today’s routine", "오늘의 루틴 체크하기"],
  },
  {
    // Beta since 2026-12-23: Web Design Lab 0004 as an everyday app. No account; the list stays on the device.
    slug: "workalone",
    name: "TagWorks Work Alone",
    href: "/workalone",
    status: "beta",
    kind: "app",
    tags: ["만들기", "할일", "게임"],
    home: false,
    art: { from: "#facc15", to: "#f97316", mark: "✓" },
    started: "2026-12",
    summary: [
      "A to-do list as an office mini-game: hand a task in at the window, work it off on the board, and throw the finished paper in the bin.",
      "할 일 관리를 사무실 미니게임으로. 창구에 할 일을 접수하고, 보드를 문질러 처리하고, 끝난 서류는 쓰레기통에 던져요.",
    ],
    why: [
      "Crossing a line off a list is a small reward. I wanted finishing a task to feel like something happened: a courier brings the paper, you rub the board clean, and the paper goes in the bin. It began as Web Design Lab experiment 0004, and is now a beta you can use every day.",
      "목록에서 줄 하나 긋는 건 작은 보상이에요. 할 일을 끝냈을 때 뭔가 일어난 느낌이 들게 하고 싶었어요. 동료가 서류를 가져오고, 보드를 문질러 지우고, 서류를 쓰레기통에 던지죠. 웹디자인 랩 실험 0004에서 시작해서, 매일 쓸 수 있는 베타가 됐어요.",
    ],
    features: [
      ["Type a task at the reception window: the courier carries it to your desk, and the papers pile up.", "접수 창구에 할 일을 적으면 동료가 책상으로 가져다주고, 서류가 차곡차곡 쌓여요."],
      ["Click a paper to put it on the board, and rub the board clean to finish it.", "서류를 누르면 보드에 적히고, 보드를 문질러 다 지우면 끝나요."],
      ["Throw finished papers in the bin; the wall keeps count of what's done and what's left.", "끝난 서류는 쓰레기통에 던져요. 벽에 끝낸 일과 남은 일이 표시돼요."],
      ["No account needed: your list stays in this browser on this device. Clearing site data erases it.", "계정 없이 써요. 할 일은 이 기기의 브라우저에 저장되고, 사이트 데이터를 지우면 함께 지워져요."],
    ],
    open: ["Open Work Alone", "나홀로 일해 열기"],
    everyday: ["Work off today’s tasks", "오늘 할 일 해치우기"],
  },
  {
    // A package of numbered experiments (/webdesign/0001, 0002 …). The list on /labs/webdesign
    // and /webdesign comes from lib/webdesign.ts, so a new experiment needs no change here.
    slug: "webdesign",
    name: "Web Design Lab",
    href: "/webdesign",
    status: "experiment",
    kind: "design",
    tags: ["만들기", "웹디자인", "모션", "인터랙션"],
    home: false,
    art: { from: "#f59e0b", to: "#ef4444", mark: "✦" },
    started: "2026-12",
    summary: [
      "Moving web pages, one numbered experiment at a time: motion, comic graphics, interaction and physics. Each plays in the browser and doubles as video material.",
      "번호를 붙여 하나씩 쌓아 가는 움직이는 웹 페이지 실험. 모션, 만화 그래픽, 인터랙션, 물리 엔진까지. 브라우저에서 바로 재생되고, 그대로 영상 재료로도 써요.",
    ],
    why: [
      "I wanted a place to try ideas for moving pages without each one having to become a product first. Every experiment is drawn as a function of time, so the same page plays live, freezes on any frame and can be recorded as a video.",
      "제품이 되지 않아도 괜찮은, 움직이는 페이지 아이디어를 마음껏 시도할 자리가 필요했어요. 실험마다 시간에 따라 그려지게 만들어서, 같은 페이지를 실시간으로 재생하고, 원하는 프레임에 멈추고, 영상으로 녹화할 수 있어요.",
    ],
    features: [
      ["Every experiment has its own number and address: /webdesign/0001, /webdesign/0002 and on.", "실험마다 번호와 주소가 있어요. /webdesign/0001, /webdesign/0002처럼 이어져요."],
      ["Play, pause and scrub through each one on a timeline.", "실험마다 재생, 일시정지하고 타임라인으로 넘겨 볼 수 있어요."],
      ["Interactive ones play a demo until you take over with the mouse, touch or keys.", "인터랙티브 실험은 데모가 돌다가 마우스, 터치, 키보드로 직접 조종할 수 있어요."],
      ["Add ?capture=1 for a clean 1920×1080 stage to record, or ?t= to freeze a moment.", "?capture=1을 붙이면 녹화용 1920×1080 화면, ?t=를 붙이면 그 순간에 멈춰요."],
    ],
    open: ["See the experiments", "실험 보러 가기"],
  },
  {
    // Beta since 2027-01-01: what every subscription costs, what is charged next, and which to cancel.
    slug: "subscriptions",
    name: "TagWorks Subscriptions",
    href: "/subscriptions",
    status: "beta",
    kind: "app",
    tags: ["만들기", "구독", "돈관리"],
    home: false,
    art: { from: "#155e75", to: "#0891b2", mark: "↻" },
    started: "2027-01",
    summary: [
      "See what all your subscriptions cost, what gets charged next, and which ones are worth cancelling.",
      "구독료가 모두 얼마인지, 다음에 무엇이 결제되는지, 어떤 구독을 해지하면 좋을지 한눈에 봐요.",
    ],
    why: [
      "Video, music, and now a handful of AI and developer services: each one is small, so nobody adds them up. I kept paying for things I no longer used. This app puts them in one list and points at the ones to look at first.",
      "영상, 음악에 이제는 AI와 개발 서비스까지. 하나하나는 작은 돈이라 다 더해 보지 않게 돼요. 저도 안 쓰는 서비스에 계속 돈을 내고 있었어요. 그래서 한 목록에 모으고, 먼저 살펴볼 구독을 짚어 주는 앱을 만들었어요.",
    ],
    features: [
      ["One total for a month and a year, even when charges come in different currencies.", "통화가 달라도 한 달, 1년 합계를 한 번에 봐요."],
      ["Suggests what to cancel, with the reason: unused, overlapping, or a free trial about to turn paid.", "안 쓰는 구독, 겹치는 구독, 곧 유료로 바뀌는 무료 체험을 이유와 함께 해지 후보로 보여 줘요."],
      ["Paste a card statement to find subscriptions you forgot. The text is read in your browser and never saved or sent.", "카드 명세서를 붙여 넣으면 잊고 있던 구독을 찾아요. 내용은 브라우저에서만 읽고 저장하거나 보내지 않아요."],
      ["No account needed, with a backup file to export. Log in to sync your list across devices if you want.", "계정 없이 쓰고 백업 파일로 내보낼 수 있어요. 원하면 로그인해서 여러 기기에서 목록을 동기화해요."],
    ],
    open: ["Open Subscriptions", "구독 관리 열기"],
    everyday: ["Find subscriptions to cancel", "해지할 구독 찾기"],
  },
  {
    // Beta since 2027-01-01. Device only, on purpose (see app/healthrecord/page.tsx).
    slug: "healthrecord",
    name: "TagWorks Health Record",
    href: "/healthrecord",
    status: "beta",
    kind: "app",
    tags: ["만들기", "건강", "기록"],
    home: false,
    art: { from: "#115e59", to: "#0d9488", mark: "✚" },
    started: "2027-01",
    summary: [
      "Keep your illnesses, injuries, operations and allergies in one place, with a summary ready to show a doctor.",
      "질병, 부상, 수술, 알레르기 이력을 한곳에 적어 두고, 병원에서 보여 줄 요약을 바로 꺼내요.",
    ],
    why: [
      "At the clinic I could never say exactly when something started or what I took last time. So this app keeps each illness or injury with its own timeline, and turns it all into one page when someone asks.",
      "병원에 가면 언제부터 아팠는지, 지난번에 무슨 약을 먹었는지 정확히 말하지 못했어요. 그래서 병이나 부상마다 경과를 이어서 적고, 필요할 때 한 장으로 모아 주는 앱을 만들었어요.",
    ],
    features: [
      ["Record each illness, injury, operation or allergy. Just the year is enough for old ones.", "질병, 부상, 수술, 알레르기를 각각 기록해요. 오래된 일은 연도만 적어도 돼요."],
      ["Add visits, symptoms, tests and medicines to its timeline, and search all of it.", "진료, 증상, 검사, 약을 경과로 이어 적고 전체에서 검색해요."],
      ["Copy a one-page summary for the doctor: allergies, current conditions, medicines and operations.", "알레르기, 치료 중인 병, 먹는 약, 수술 이력을 한 장으로 모아 복사해요."],
      ["Records stay in your browser and are never sent to a server. It records only; it doesn't diagnose.", "기록은 내 브라우저에만 저장되고 서버로 보내지 않아요. 기록만 도울 뿐 진단은 하지 않아요."],
    ],
    open: ["Open Health Record", "건강 이력 열기"],
    everyday: ["Keep your health history", "아팠던 기록 남기기"],
  },
];

/** /everyday-apps: apps people can use today, in this order. Same WORKS entries as Labs. */
export const EVERYDAY_APP_SLUGS: WorkSlug[] = ["notes", "accountbook", "healthroutine", "subscriptions", "healthrecord", "workalone"];

export function everydayApps(): Work[] {
  return EVERYDAY_APP_SLUGS.map((slug) => WORKS.find((work) => work.slug === slug)).filter((work): work is Work => Boolean(work?.everyday));
}

/** /labs groups works by status: beta first, then experiments, then released ones. */
export const LABS_STATUS_ORDER: WorkStatus[] = ["beta", "experiment", "live"];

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
