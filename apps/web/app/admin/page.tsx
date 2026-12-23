import type { Metadata } from "next";
import Link from "next/link";
import type { PendingQuery, Row } from "postgres";
import { configChecks, publicAddresses } from "@/lib/config-check";
import { notFound } from "next/navigation";
import { getAccountPlan } from "@/lib/account-plan";
import { getSuperAdmin, INQUIRY_STATUSES, type InquiryStatus } from "@/lib/admin";
import { getDatabase } from "@/lib/database";
import { LOCALE_TAGS, text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill, parsePlanOverrides, PLANS } from "@/lib/plans";
import { CONSULTING_STATUSES, type ConsultingStatus, type ConsultingTopic } from "@/lib/consulting";
import { ADMIN_BETA_STATUSES, BETA_TARGET, type BetaStatus } from "@/lib/notes/beta";
import { decideNotesBeta, deleteFeedbackComment, setCustomPlan, updateConsultingInquiry, updateInquiry } from "./actions";
import bar from "@/components/app/app-bar.module.css";
import { SITE_SECTIONS, type SiteSection, type SiteSectionVisitSummary, type SiteVisitSummary } from "@/lib/site-visits";
import { feedbackPageTitle } from "@/lib/feedback-pages";
import styles from "./admin.module.css";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

type InquiryRow = {
  id: string;
  owner_id: string | null;
  email: string;
  links_needed: number;
  monthly_views: number | null;
  use_case: string;
  locale: string;
  status: InquiryStatus;
  admin_note: string | null;
  created_at: string;
};

type AccountRow = {
  owner_id: string;
  email: string;
  plan: string;
  plan_overrides: unknown;
  custom_price_usd: number | null;
  contract_note: string | null;
  is_super_admin: boolean;
  subscription_status: string | null;
  live_links: number;
};

type BetaRow = {
  owner_id: string;
  email: string;
  devices: string[];
  use_case: string;
  locale: string;
  status: BetaStatus;
  admin_note: string | null;
  created_at: string;
  decided_at: string | null;
};

type ConsultingRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  topic: ConsultingTopic;
  message: string;
  locale: string;
  status: ConsultingStatus;
  admin_note: string | null;
  created_at: string;
};

type FeedbackRow = { id: string; page: string; email: string; username: string | null; stars: number | null; body: string; created_at: string };
type FeedbackRatingRow = { page: string; average: number; ratings: number };

type AdminCounts = { new_consulting: number; new_inquiries: number; beta_applied: number; confirmed_subscribers: number };

type NewsletterSummary = { confirmed: number; pending: number; unsubscribed: number; confirmed_last_30_days: number };

type CustomAccountRow = Pick<AccountRow, "owner_id" | "email" | "plan_overrides" | "custom_price_usd" | "contract_note" | "live_links">;

type SearchParams = Promise<{ tab?: string; email?: string; saved?: string; error?: string }>;

const displayCount = (value: unknown, locale: keyof typeof LOCALE_TAGS) => {
  const count = Number(value);
  return Number.isFinite(count) && count > 0 ? Math.floor(count).toLocaleString(LOCALE_TAGS[locale]) : "0";
};

// Admin menu (2026-12-12): one area at a time instead of one long page.
const TABS = ["overview", "consulting", "plans", "beta", "feedback", "newsletter"] as const;
type Tab = (typeof TABS)[number];

type AdminTabData = {
  counts: AdminCounts | null;
  inquiries?: InquiryRow[];
  customAccounts?: CustomAccountRow[];
  found?: AccountRow[];
  betaRows?: BetaRow[];
  consultingRows?: ConsultingRow[];
  newsletter?: NewsletterSummary;
  siteVisits?: SiteVisitSummary[];
  sectionVisits?: SiteSectionVisitSummary[];
  feedback?: FeedbackRow[];
  feedbackRatings?: FeedbackRatingRow[];
};

/**
 * Everything one tab shows, in a single query: the menu badges plus that tab's lists, each as
 * a JSON array in the function's own order. One trip to the database instead of one per list.
 * When a function is missing (a migration not applied yet) the parts are read one by one, so
 * only the missing one stays empty.
 */
async function loadAdminTab(adminId: string, tab: Tab, lookupEmail: string): Promise<Partial<AdminTabData>> {
  const sql = getDatabase();
  const id = sql`${adminId}::uuid`;
  const list = (call: PendingQuery<Row[]>) => sql`(select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb) from ${call} with ordinality as r)`;
  const parts: Record<Tab, () => Partial<Record<keyof AdminTabData, PendingQuery<Row[]>>>> = {
    overview: () => ({ siteVisits: list(sql`public.get_site_visit_summary()`), sectionVisits: list(sql`public.get_site_section_visit_summary()`) }),
    consulting: () => ({ consultingRows: list(sql`public.admin_list_consulting_inquiries(${id}, 200)`) }),
    plans: () => ({
      inquiries: list(sql`public.admin_list_inquiries(${id}, 100)`),
      customAccounts: list(sql`public.admin_list_custom_accounts(${id})`),
      ...(lookupEmail ? { found: list(sql`public.admin_find_account(${id}, ${lookupEmail})`) } : {}),
    }),
    beta: () => ({ betaRows: list(sql`public.admin_list_notes_beta(${id}, 500)`) }),
    feedback: () => ({ feedback: list(sql`public.admin_list_feedback(${id}, 100)`), feedbackRatings: list(sql`public.admin_feedback_ratings(${id})`) }),
    newsletter: () => ({ newsletter: sql`(select to_jsonb(n) from public.admin_newsletter_summary(${id}) as n)` }),
  };
  // Fragments can be used only once, so they are built again for each query.
  const build = () => Object.entries({ counts: sql`(select to_jsonb(c) from public.admin_counts(${id}) as c)`, ...parts[tab]() });
  try {
    const columns = build().map(([name, value]) => sql`${value} as ${sql(name)}`);
    const [row] = await sql<AdminTabData[]>`select ${columns.flatMap((column, index) => (index ? [sql`, `, column] : [column]))}`;
    return row ?? {};
  } catch (error) {
    console.error(`Could not load the admin tab "${tab}"`, error);
    if ((error as { code?: string }).code !== "42883") return {};
  }
  const data: Record<string, unknown> = {};
  for (const [name, value] of build()) {
    data[name] = await sql`select ${value} as value`.then((rows) => rows[0]?.value ?? null, () => null);
  }
  return data as Partial<AdminTabData>;
}

export default async function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await getSuperAdmin();
  if (!admin) notFound();
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const params = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(params.tab ?? "") ? params.tab as Tab : params.email ? "plans" : "overview";
  const number = new Intl.NumberFormat(LOCALE_TAGS[locale]);
  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: "medium", timeStyle: "short" });
  const lookupEmail = params.email?.trim().slice(0, 254) ?? "";
  const {
    counts = null, inquiries = null, customAccounts = null, found = null, betaRows = null, consultingRows = null,
    newsletter = null, siteVisits = null, sectionVisits = null, feedback = null, feedbackRatings = null,
  } = await loadAdminTab(admin.id, tab, lookupEmail);
  const betaCount = (status: BetaStatus) => (betaRows ?? []).filter((row) => row.status === status).length;
  const account = found?.[0];
  const accountPlan = account ? await getAccountPlan(account.owner_id) : null;
  const overrides = account ? parsePlanOverrides(account.plan_overrides) : {};

  const betaStatusLabel = (status: BetaStatus) => ({
    applied: tx("Waiting", "대기"),
    selected: tx("Selected", "선정"),
    declined: tx("Not selected", "미선정"),
    withdrawn: tx("Withdrawn", "신청 취소"),
  })[status];

  const consultingStatusLabels: Record<ConsultingStatus, string> = {
    new: tx("New", "새 문의"),
    replied: tx("Replied", "답장함"),
    call: tx("Call booked", "상담 예정"),
    proposal: tx("Quote sent", "견적 보냄"),
    won: tx("Working together", "진행 중"),
    closed: tx("Closed", "종료"),
  };
  const consultingTopicLabels: Record<ConsultingTopic, string> = {
    integration: tx("Integration", "연동"),
    automation: tx("Automation", "자동화"),
    ai: "AI · MCP",
    diagnosis: tx("Efficiency check", "효율 진단"),
    other: tx("Other", "기타"),
  };

  const statusLabels: Record<InquiryStatus, string> = {
    new: tx("New", "새 문의"),
    contacted: tx("Contacted", "연락함"),
    won: tx("Plan set up", "플랜 설정됨"),
    closed: tx("Closed", "종료"),
  };

  const tabLabels: Record<Tab, string> = {
    overview: tx("Overview", "개요"),
    consulting: tx("Consulting", "상담 문의"),
    plans: tx("Custom plans", "Custom 플랜"),
    beta: tx("Notes beta", "Notes 베타"),
    feedback: tx("Comments", "댓글·평점"),
    newsletter: tx("Subscribers", "메일 구독자"),
  };
  const rangeLabel = (days: number) => days === 1 ? tx("Today", "오늘") : days === 7 ? tx("Last 7 days", "최근 7일") : tx("Last 30 days", "최근 30일");
  const sectionLabels: Record<SiteSection, string> = {
    hosting: tx("Hosting", "호스팅"), blog: tx("Blog", "블로그"), labs: tx("Labs", "랩스"),
  };
  // Badge numbers: from the open tab's list when it is loaded (always current), else from admin_counts.
  const newConsulting = consultingRows ? consultingRows.filter((row) => row.status === "new").length : counts?.new_consulting ?? 0;
  const newInquiries = inquiries ? inquiries.filter((row) => row.status === "new").length : counts?.new_inquiries ?? 0;
  const betaApplied = betaRows ? betaCount("applied") : counts?.beta_applied ?? 0;

  return (
    <div className={bar.app} style={{ "--app-width": "960px" } as React.CSSProperties}>
      <div className={bar.bar}>
        <h1 className={bar.title}>{tx("Admin", "관리자")}</h1>
        <nav className={styles.tabs} aria-label={tx("Admin menu", "관리자 메뉴")}>
          {TABS.map((item) => (
            <Link key={item} prefetch={false} href={item === "overview" ? "/admin" : `/admin?tab=${item}`} aria-current={tab === item ? "page" : undefined}>
              {tabLabels[item]}
              {item === "consulting" && newConsulting ? <span className={styles.count}>{newConsulting}</span> : null}
              {item === "plans" && newInquiries ? <span className={styles.count}>{newInquiries}</span> : null}
              {item === "beta" && betaApplied ? <span className={styles.count}>{betaApplied}</span> : null}
            </Link>
          ))}
        </nav>
      </div>
      <main className={styles.main}>
        {params.saved ? <p className={styles.notice} role="status">{tx("Saved.", "저장했어요.")}</p> : null}
        {params.error ? <p className={styles.error} role="alert">{tx("Check the values and try again.", "값을 확인하고 다시 시도해 주세요.")}</p> : null}

        {tab === "overview" ? (
          <>
            <section className={styles.panel} aria-labelledby="visitors-title">
              <h2 id="visitors-title">{tx("tagworks.io unique visitors", "tagworks.io 순방문자")}</h2>
              {siteVisits ? (
                <div className={styles.stats}>
                  {siteVisits.map((row) => (
                    <dl key={row.range_days}>
                      <dt>{rangeLabel(Number(row.range_days))}</dt>
                      <dd>{displayCount(row.visitors, locale)}</dd>
                    </dl>
                  ))}
                </div>
              ) : <p className={styles.error}>{tx("We could not load visitor counts. Please try again shortly.", "방문자 수를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")}</p>}
              {sectionVisits ? (
                <table className={styles.visits}>
                  <thead>
                    <tr>
                      <th scope="col">{tx("Section", "구역")}</th>
                      {[1, 7, 30].map((days) => <th key={days} scope="col">{rangeLabel(days)}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {SITE_SECTIONS.map((section) => (
                      <tr key={section}>
                        <th scope="row">{sectionLabels[section]}</th>
                        {[1, 7, 30].map((days) => (
                          <td key={days}>{displayCount(sectionVisits.find((row) => row.section === section && Number(row.range_days) === days)?.visitors, locale)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className={styles.muted}>{tx("Visitors by section appear once database migration 202612230001 is applied.", "구역별 방문자는 DB 마이그레이션 202612230001을 적용하면 표시돼요.")}</p>}
              <p className={styles.muted}>{tx("Unique visitors, counted once per browser (Korea time). Browsers where you signed in as administrator, member screens such as the Hosting dashboard, and known bots are not counted. One visitor can be in several sections.", "브라우저 기준 순방문자 수예요(한국 시간 기준). 관리자로 로그인한 브라우저, 호스팅 대시보드 같은 회원 화면, 알려진 봇은 세지 않아요. 한 방문자가 여러 구역에 들어갈 수 있어요.")}</p>
            </section>
            {/* Production settings (2026-12-13): which features are missing an environment variable. */}
            <section className={styles.panel} aria-labelledby="config-title">
              <h2 id="config-title">{tx("Settings check", "설정 점검")}</h2>
              <ul className={styles.checks}>
                {configChecks().map((item) => (
                  <li key={item.id} data-ok={item.ok}>
                    <span aria-hidden="true">{item.ok ? "✓" : "✗"}</span>
                    <div>
                      <strong>{tx(...item.feature)}</strong>
                      {item.ok ? null : <code>{fill(tx("Missing: {names}", "없음: {names}"), { names: item.missing.join(", ") })}</code>}
                    </div>
                  </li>
                ))}
                {publicAddresses().map((item) => (
                  <li key={item.name} data-ok={item.ok}>
                    <span aria-hidden="true">{item.ok ? "✓" : "✗"}</span>
                    <div><strong>{item.name}</strong><code>{item.value || tx("(not set)", "(설정 안 됨)")}</code></div>
                  </li>
                ))}
              </ul>
              <p className={styles.muted}>{tx("Set missing values in Vercel → Settings → Environment Variables (Production), then redeploy.", "빠진 값은 Vercel → Settings → Environment Variables(Production)에 넣고 다시 배포하세요.")}</p>
            </section>
            <section className={styles.panel} aria-labelledby="todo-title">
              <h2 id="todo-title">{tx("Waiting for you", "확인할 것")}</h2>
              <div className={styles.stats}>
                <Link prefetch={false} href="/admin?tab=consulting"><dl><dt>{tabLabels.consulting}</dt><dd>{counts ? number.format(counts.new_consulting) : "—"}</dd></dl></Link>
                <Link prefetch={false} href="/admin?tab=plans"><dl><dt>{tx("Custom plan inquiries", "Custom 플랜 문의")}</dt><dd>{counts ? number.format(counts.new_inquiries) : "—"}</dd></dl></Link>
                <Link prefetch={false} href="/admin?tab=beta"><dl><dt>{tx("Beta applications", "베타 신청 대기")}</dt><dd>{counts ? number.format(counts.beta_applied) : "—"}</dd></dl></Link>
                <Link prefetch={false} href="/admin?tab=newsletter"><dl><dt>{tx("Subscribers", "메일 구독자")}</dt><dd>{counts ? number.format(counts.confirmed_subscribers) : "—"}</dd></dl></Link>
              </div>
              <p className={styles.muted}>{tx("New consulting and Custom plan inquiries, beta applications waiting, and confirmed subscribers.", "새 상담 문의, 새 Custom 플랜 문의, 대기 중인 베타 신청, 구독 중인 사람 수예요.")}</p>
            </section>
          </>
        ) : null}

        {tab === "consulting" ? (
      <section className={styles.panel} id="consulting" aria-labelledby="consulting-title">
            <h2 id="consulting-title">{tx("Consulting inquiries", "상담 문의")}</h2>
            {consultingRows === null ? (
              <p className={styles.error} role="alert">{tx("Could not load inquiries. Is migration 202612100001 applied?", "문의 목록을 불러오지 못했어요. 마이그레이션 202612100001을 적용했나요?")}</p>
            ) : consultingRows.length === 0 ? <p className={styles.muted}>{tx("No inquiries yet.", "아직 문의가 없어요.")}</p> : (
              <ul className={styles.list}>
                {consultingRows.map((row) => (
                  <li key={row.id} className={styles.card} data-status={row.status}>
                    <div className={styles.cardHead}>
                      <strong>{row.name}{row.company ? ` · ${row.company}` : ""}</strong>
                      <span className={styles.badge}>{consultingStatusLabels[row.status]}</span>
                    </div>
                    <p className={styles.muted}>
                      <a href={`mailto:${row.email}`}>{row.email}</a> · {consultingTopicLabels[row.topic]} · {date.format(new Date(row.created_at))} · {row.locale}
                    </p>
                    <p className={styles.useCase}>{row.message}</p>
                    <form className={styles.inline} action={updateConsultingInquiry}>
                      <input type="hidden" name="id" value={row.id} />
                      <select name="status" defaultValue={row.status} aria-label={tx("Status", "상태")}>
                        {CONSULTING_STATUSES.map((status) => <option key={status} value={status}>{consultingStatusLabels[status]}</option>)}
                      </select>
                      <input name="note" defaultValue={row.admin_note ?? ""} maxLength={2000} placeholder={tx("Note", "메모")} aria-label={tx("Note", "메모")} />
                      <button className={styles.secondary}>{tx("Save", "저장")}</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {tab === "plans" ? (
          <>
      <section className={styles.panel} aria-labelledby="account-title">
              <h2 id="account-title">{tx("Set a custom plan", "Custom 플랜 설정")}</h2>
              <form className={styles.inline} method="get">
                <input type="hidden" name="tab" value="plans" />
                <label className={styles.field}>
                  {tx("Account email", "계정 이메일")}
                  <input name="email" type="email" defaultValue={lookupEmail} required maxLength={254} />
                </label>
                <button className={styles.secondary}>{tx("Find", "찾기")}</button>
              </form>
              {lookupEmail && !account ? <p className={styles.muted}>{tx("No account uses this email.", "이 이메일을 쓰는 계정이 없어요.")}</p> : null}
              {account && accountPlan ? (
                <div className={styles.card}>
                  <p>
                    <strong>{account.email}</strong><br />
                    {fill(tx("Current plan: {plan} · {live} links live", "현재 플랜: {plan} · 공개 링크 {live}개"), { plan: accountPlan.limits.name, live: account.live_links })}
                    {account.subscription_status ? ` · PayPal ${account.subscription_status}` : ""}
                  </p>
                  {account.is_super_admin ? <p className={styles.muted}>{tx("Super administrator accounts are not limited.", "슈퍼 관리자 계정은 제한이 없어요.")}</p> : null}
                  <form className={styles.grid} action={setCustomPlan}>
                    <input type="hidden" name="owner_id" value={account.owner_id} />
                    <input type="hidden" name="email" value={account.email} />
                    <input type="hidden" name="plan" value="custom" />
                    <label className={styles.field}>
                      {tx("Live links", "공개 링크 수")}
                      <input name="max_links" type="number" min={1} max={100000} required defaultValue={overrides.maxLinks ?? PLANS.pro.maxLinks + 20} />
                    </label>
                    <label className={styles.field}>
                      {tx("Monthly page views", "월 페이지뷰")}
                      <input name="monthly_views" type="number" min={0} step={1000} defaultValue={overrides.monthlyViews ?? PLANS.custom.monthlyViews} />
                    </label>
                    <label className={styles.field}>
                      {tx("Monthly price (USD)", "월 요금(USD)")}
                      <input name="price_usd" type="number" min={0} step="0.01" defaultValue={account.custom_price_usd?.toFixed(2) ?? ""} />
                    </label>
                    <label className={`${styles.field} ${styles.full}`}>
                      {tx("Contract note", "계약 메모")}
                      <textarea name="note" maxLength={2000} defaultValue={account.contract_note ?? ""} />
                    </label>
                    <button className={styles.primary}>{tx("Save custom plan", "Custom 플랜 저장")}</button>
                  </form>
                  {account.plan === "custom" ? (
                    <form action={setCustomPlan}>
                      <input type="hidden" name="owner_id" value={account.owner_id} />
                      <input type="hidden" name="email" value={account.email} />
                      <input type="hidden" name="plan" value="free" />
                      <button className={styles.secondary}>{tx("End custom plan", "Custom 플랜 종료")}</button>
                      <p className={styles.muted}>{tx("The account goes back to its PayPal plan, or Free. Extra links become private.", "계정은 PayPal 플랜이나 Free로 돌아가고, 한도를 넘는 링크는 비공개로 바뀌어요.")}</p>
                    </form>
                  ) : null}
                </div>
              ) : null}
            </section>
      <section className={styles.panel} aria-labelledby="inquiries-title">
              <h2 id="inquiries-title">{tx("Custom plan inquiries", "Custom 플랜 문의")}</h2>
              {inquiries === null ? <p className={styles.error} role="alert">{tx("Could not load this list. Please reload.", "목록을 불러오지 못했어요. 새로고침해 주세요.")}</p> : inquiries.length === 0 ? <p className={styles.muted}>{tx("No inquiries yet.", "아직 문의가 없어요.")}</p> : (
                <ul className={styles.list}>
                  {inquiries.map((inquiry) => (
                    <li key={inquiry.id} className={styles.card} data-status={inquiry.status}>
                      <div className={styles.cardHead}>
                        <strong>{inquiry.email}</strong>
                        <span className={styles.badge}>{statusLabels[inquiry.status]}</span>
                      </div>
                      <p className={styles.muted}>
                        {date.format(new Date(inquiry.created_at))} · {fill(tx("{n} links", "링크 {n}개"), { n: number.format(inquiry.links_needed) })}
                        {inquiry.monthly_views ? ` · ${fill(tx("up to {n} views a month", "월 최대 {n}회 조회"), { n: number.format(inquiry.monthly_views) })}` : ""}
                        {` · ${inquiry.locale}`}
                      </p>
                      <p className={styles.useCase}>{inquiry.use_case}</p>
                      <form className={styles.inline} action={updateInquiry}>
                        <input type="hidden" name="id" value={inquiry.id} />
                        <select name="status" defaultValue={inquiry.status} aria-label={tx("Status", "상태")}>
                          {INQUIRY_STATUSES.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
                        </select>
                        <input name="note" defaultValue={inquiry.admin_note ?? ""} maxLength={2000} placeholder={tx("Note", "메모")} aria-label={tx("Note", "메모")} />
                        <button className={styles.secondary}>{tx("Save", "저장")}</button>
                        <Link href={`/admin?tab=plans&email=${encodeURIComponent(inquiry.email)}#account-title`}>{tx("Set up plan", "플랜 설정")}</Link>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </section>
      <section className={styles.panel} aria-labelledby="custom-title">
              <h2 id="custom-title">{tx("Custom accounts", "Custom 계정")}</h2>
              {customAccounts === null ? <p className={styles.error} role="alert">{tx("Could not load this list. Please reload.", "목록을 불러오지 못했어요. 새로고침해 주세요.")}</p> : customAccounts.length === 0 ? <p className={styles.muted}>{tx("No custom accounts yet.", "아직 Custom 계정이 없어요.")}</p> : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>{tx("Email", "이메일")}</th>
                        <th>{tx("Links live", "공개 링크")}</th>
                        <th>{tx("Monthly page views", "월 페이지뷰")}</th>
                        <th>{tx("Monthly price (USD)", "월 요금(USD)")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customAccounts.map((row) => {
                        const limits = parsePlanOverrides(row.plan_overrides);
                        return (
                          <tr key={row.owner_id}>
                            <td><Link href={`/admin?tab=plans&email=${encodeURIComponent(row.email)}#account-title`}>{row.email}</Link></td>
                            <td>{number.format(row.live_links)} / {number.format(limits.maxLinks ?? 0)}</td>
                            <td>{number.format(limits.monthlyViews ?? PLANS.custom.monthlyViews)}</td>
                            <td>{row.custom_price_usd === null ? "—" : `$${row.custom_price_usd.toFixed(2)}`}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}

        {tab === "beta" ? (
      <section className={styles.panel} id="notes-beta" aria-labelledby="beta-title">
            <h2 id="beta-title">{tx("Notes beta testers", "Notes 베타 테스터")}</h2>
            {betaRows === null ? (
              <p className={styles.error} role="alert">{tx("Could not load applications. Is migration 202612090005 applied?", "신청 목록을 불러오지 못했어요. 마이그레이션 202612090005를 적용했나요?")}</p>
            ) : (
              <>
                <p className={styles.muted}>
                  {fill(tx("Selected {selected} of {min}–{max} · waiting {applied} · declined {declined} · withdrawn {withdrawn}", "선정 {selected}명 (목표 {min}~{max}명) · 대기 {applied} · 미선정 {declined} · 취소 {withdrawn}"), {
                    selected: betaCount("selected"), min: BETA_TARGET.min, max: BETA_TARGET.max,
                    applied: betaCount("applied"), declined: betaCount("declined"), withdrawn: betaCount("withdrawn"),
                  })}
                </p>
                {betaRows.length === 0 ? <p className={styles.muted}>{tx("No applications yet.", "아직 신청이 없어요.")}</p> : (
                  <ul className={styles.list}>
                    {betaRows.map((row) => (
                      <li key={row.owner_id} className={styles.card} data-status={row.status}>
                        <div className={styles.cardHead}>
                          <strong><a href={`mailto:${row.email}`}>{row.email}</a></strong>
                          <span className={styles.badge}>{betaStatusLabel(row.status)}</span>
                        </div>
                        <p className={styles.muted}>{date.format(new Date(row.created_at))} · {row.devices.join(", ")} · {row.locale}</p>
                        <p className={styles.useCase}>{row.use_case}</p>
                        {row.status === "withdrawn" ? null : (
                          <form className={styles.inline} action={decideNotesBeta}>
                            <input type="hidden" name="owner_id" value={row.owner_id} />
                            <select name="status" defaultValue={row.status} aria-label={tx("Status", "상태")}>
                              {ADMIN_BETA_STATUSES.map((status) => <option key={status} value={status}>{betaStatusLabel(status)}</option>)}
                            </select>
                            <input name="note" defaultValue={row.admin_note ?? ""} maxLength={2000} placeholder={tx("Note", "메모")} aria-label={tx("Note", "메모")} />
                            <button className={styles.secondary}>{tx("Save", "저장")}</button>
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <p className={styles.muted}>{tx("Selecting records a Notes “beta-tester” plan on the account (one year free once paid features exist). Selection emails are not sent automatically.", "선정하면 계정에 Notes “beta-tester” 권한이 기록돼요(나중에 유료 기능 1년 무료). 선정 안내 메일은 자동으로 보내지 않아요.")}</p>
              </>
            )}
          </section>
        ) : null}

        {tab === "feedback" ? (
          <section className={styles.panel} aria-labelledby="feedback-title">
            <h2 id="feedback-title">{tx("Ratings and comments", "평점과 댓글")}</h2>
            {feedback === null || feedbackRatings === null ? (
              <p className={styles.error} role="alert">{tx("Could not load comments. Is migration 202612230002 applied?", "댓글을 불러오지 못했어요. 마이그레이션 202612230002를 적용했나요?")}</p>
            ) : (
              <>
                {feedbackRatings.length ? (
                  <table className={styles.visits}>
                    <thead><tr><th scope="col">{tx("Page", "페이지")}</th><th scope="col">{tx("Average", "평균")}</th><th scope="col">{tx("Ratings", "평가 수")}</th></tr></thead>
                    <tbody>
                      {feedbackRatings.map((row) => (
                        <tr key={row.page}>
                          <th scope="row"><Link prefetch={false} href={`/${row.page}`}>{feedbackPageTitle(row.page) ?? row.page}</Link></th>
                          <td>{number.format(Number(row.average))}</td>
                          <td>{number.format(Number(row.ratings))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
                {feedback.length === 0 ? <p className={styles.muted}>{tx("No comments yet.", "아직 댓글이 없어요.")}</p> : (
                  <ul className={styles.list}>
                    {feedback.map((row) => (
                      <li key={row.id} className={styles.card}>
                        <div className={styles.cardHead}>
                          <strong><Link prefetch={false} href={`/${row.page}#feedback`}>{feedbackPageTitle(row.page) ?? row.page}</Link></strong>
                          {row.stars ? <span className={styles.badge}>★ {row.stars}</span> : null}
                        </div>
                        <p className={styles.muted}>{date.format(new Date(row.created_at))} · {row.username ? `${row.username} · ` : ""}<a href={`mailto:${row.email}`}>{row.email}</a></p>
                        <p className={styles.useCase}>{row.body}</p>
                        <form className={styles.inline} action={deleteFeedbackComment}>
                          <input type="hidden" name="id" value={row.id} />
                          <button className={styles.secondary}>{tx("Delete", "삭제")}</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
                <p className={styles.muted}>{tx("The newest 100 comments. Deleting can't be undone.", "최근 댓글 100개예요. 삭제하면 되돌릴 수 없어요.")}</p>
              </>
            )}
          </section>
        ) : null}

        {tab === "newsletter" ? (
      <section className={styles.panel} id="newsletter" aria-labelledby="newsletter-title">
            <h2 id="newsletter-title">{tx("Email subscribers", "메일 구독자")}</h2>
            {newsletter === null ? (
              <p className={styles.error} role="alert">{tx("Could not load subscribers. Is migration 202612100002 applied?", "구독자를 불러오지 못했어요. 마이그레이션 202612100002를 적용했나요?")}</p>
            ) : (
              <>
                <p>
                  {fill(tx("Confirmed {confirmed} (new in 30 days: {recent}) · waiting for confirmation {pending} · unsubscribed {unsubscribed}", "구독 중 {confirmed}명 (최근 30일 {recent}명) · 확인 대기 {pending} · 취소 {unsubscribed}"), {
                    confirmed: number.format(newsletter.confirmed), recent: number.format(newsletter.confirmed_last_30_days),
                    pending: number.format(newsletter.pending), unsubscribed: number.format(newsletter.unsubscribed),
                  })}
                </p>
                <p><a className={styles.secondary} href="/admin/newsletter.csv" download>{tx("Download confirmed subscribers (CSV)", "구독자 내려받기 (CSV)")}</a></p>
                <p className={styles.muted}>{tx("Sending is manual for now. Put each row's unsubscribe_url in the email you send.", "발송은 지금은 직접 해요. 보내는 메일마다 그 줄의 unsubscribe_url(구독 취소 링크)을 꼭 넣어 주세요.")}</p>
              </>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
