import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppFrame } from "@/components/app/app-frame";
import bar from "@/components/app/app-bar.module.css";
import { PageQrThumb } from "@/app/components/page-qr-code";
import { CopyLinkButton } from "@/components/hosting/copy-link-button";
import { savePublicUsername } from "@/app/account/(member)/profile/actions";
import { getReconciledAccountPlan } from "@/lib/account-plan";
import { brandCopy } from "@/lib/brand-copy";
import { getPublisherUrl, getSiteUrl } from "@/lib/env";
import { LOCALE_TAGS, text, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { limitMessage } from "@/lib/limit-messages";
import { refreshMonthlyUsage, usageNoticeLevel } from "@/lib/monthly-usage";
import { statusLabel } from "@/lib/page-status";
import { fill, SELF_SERVE_MAX_LINKS } from "@/lib/plans";
import { publicationUrls } from "@/lib/publication-url";
import { getPublicUsername } from "@/lib/public-username";
import { createClient } from "@/lib/supabase/server";
import { setPageLive, setPageSearchable } from "./dashboard/actions";
import { getDatabase } from "@/lib/database";
import { ApiKeysPanel, type KeyRow } from "./dashboard/api-keys/panel";
import styles from "./dashboard/dashboard.module.css";
import { OG_IMAGES } from "@/lib/seo";

// TagWorks Hosting, the app (2026-12-10): same frame as /notes. The app bar has
// "+ Upload HTML" where Notes has "+ New note", and a Settings gear for the public
// username, API keys / MCP and the plan. What Hosting is, pricing, API & MCP and the
// affiliate program are explained on /labs/hosting, readable before signing in.

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const brand = brandCopy[locale];
  const title = `TagWorks Hosting — ${brand.title}`;
  return {
    title: { absolute: title },
    description: brand.description,
    alternates: { canonical: "https://tagworks.io/hosting" },
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: "https://tagworks.io/hosting", title, description: brand.description },
  };
}

type PageRow = {
  id: string;
  unpublished_reason: string | null;
  slug: string;
  title: string;
  description: string | null;
  status: "draft" | "published" | "paused" | "deleted";
  published_at: string | null;
  created_at: string;
};

type PageAnalyticsSummary = {
  page_id: string;
  sessions: number;
  click_sessions: number;
  total_clicks: number;
};

const displayCount = (value: unknown, locale: Locale) => {
  const count = Number(value);
  return Number.isFinite(count) && count > 0 ? Math.floor(count).toLocaleString(LOCALE_TAGS[locale]) : "0";
};

type SearchParams = Promise<{ code?: string | string[]; notice?: string; settings?: string; username?: string }>;

export default async function HostingApp({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { code, notice } = params;
  // Supabase can return to this address when it cannot use the requested callback.
  if (typeof code === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(code)) {
    redirect(`/auth/callback?code=${encodeURIComponent(code)}`);
  }
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const labels = { settings: tx("Settings", "설정"), close: tx("Close", "닫기") };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AppFrame title="Hosting" labels={labels} width={1120}
        // Signed out, the button leads to sign-up, so it says so before the click.
        action={{ href: "/account/signup", label: tx("Sign up to upload HTML", "가입하고 HTML 올리기") }}>
        <main className={styles.appMain}>
          <section className={styles.empty}>
            <span className={styles.emptyIcon} aria-hidden="true">↗</span>
            <h2>{tx("Turn AI-made pages into links.", "AI로 만든 페이지를 링크로.")}</h2>
            <p>{tx("Log in to upload an HTML file and get a permanent link, a QR code and click tracking. Your first link is free.", "로그인하면 HTML 파일을 올리고 고정 링크, QR 코드, 클릭 분석을 바로 받을 수 있어요. 첫 링크는 무료예요.")}</p>
            <div className={styles.emptyActions}>
              <Link className={styles.primaryButton} href="/account/signup">{tx("Start free", "무료로 시작하기")}</Link>
              <Link className={styles.secondaryButton} href="/account/login">{tx("Log in", "로그인")}</Link>
            </div>
            <p className={styles.statsCaption}>
              <Link href="/labs/hosting">{tx("How it works, pricing, API & MCP", "작동 방식·요금제·API & MCP 안내")} →</Link>
            </p>
          </section>
        </main>
      </AppFrame>
    );
  }

  const date = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { year: "numeric", month: "short", day: "numeric" });
  // Applies any plan change first so the list shows what is live right now.
  const account = await getReconciledAccountPlan(user.id);
  const { limits } = account;
  // Counting usage must never break the app.
  const usage = await refreshMonthlyUsage(user.id, account, { ownerEmail: user.email, locale }).catch((error) => {
    console.error("Could not refresh monthly usage.", error instanceof Error ? error.message : error);
    return null;
  });
  const usageLevel = usage ? usageNoticeLevel(usage) : 0;
  const views = new Intl.NumberFormat(LOCALE_TAGS[locale]);

  const [pagesResult, summariesResult, keysResult, hiddenRows] = await Promise.all([
    supabase
      .from("pages")
      .select("id,slug,title,description,status,unpublished_reason,published_at,created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase.rpc("get_owner_page_analytics_summary", { range_days: 7 }),
    supabase.from("personal_api_keys").select("id,name,key_prefix,created_at,last_used_at,revoked_at").order("created_at", { ascending: false }),
    // Pages left out of tagworks.io/search. null (e.g. before the 2026-12-12 migration) hides the switch.
    getDatabase()<{ id: string }[]>`select id from public.hidden_from_search_page_ids(${user.id}::uuid)`.catch(() => null),
  ]);
  const hiddenFromSearch = hiddenRows ? new Set(hiddenRows.map((row) => row.id)) : null;
  const { data, error } = pagesResult;
  const pages = (data ?? []) as PageRow[];
  const summaryRows = summariesResult.error || !Array.isArray(summariesResult.data)
    ? null
    : (summariesResult.data as PageAnalyticsSummary[]);
  const summaries = summaryRows
    ? new Map(summaryRows.map((summary) => [summary.page_id, summary]))
    : null;
  const publisherUrl = getPublisherUrl();
  const publicUsername = await getPublicUsername(user.id);
  const example = publicationUrls("my-page", publisherUrl, undefined, publicUsername || "username").pathUrl;
  const usernameMessages: Record<string, [string, "status" | "alert"]> = {
    saved: [tx("Saved.", "저장했어요."), "status"],
    taken: [tx("This username is unavailable.", "사용할 수 없는 사용자명이에요."), "alert"],
    invalid: [tx("Check the username format.", "사용자명 형식을 확인해 주세요."), "alert"],
  };
  const usernameMessage = params.username ? usernameMessages[params.username] : undefined;

  const settings = (
    <>
      <section className={bar.card} id="username" aria-labelledby="username-title">
        <h3 id="username-title">{tx("Public URL", "공개 주소")}</h3>
        <p>{tx("Your username goes into every page's address:", "공개 사용자명이 모든 페이지 주소에 들어가요:")} <code>{example}</code></p>
        {usernameMessage ? <p className={usernameMessage[1] === "alert" ? styles.error : styles.notice} role={usernameMessage[1]}>{usernameMessage[0]}</p> : null}
        <form className={styles.inlineForm} action={savePublicUsername}>
          <input type="hidden" name="from" value="hosting" />
          <label className={styles.field}>{tx("Public username", "공개 사용자명")}
            <input name="username" defaultValue={publicUsername} minLength={3} maxLength={30} pattern="[a-z][a-z0-9\-]{2,29}" required autoComplete="off" />
          </label>
          <button className={styles.primaryButton}>{tx("Save", "저장")}</button>
        </form>
        <p className={styles.statsCaption}>{tx("3–30 characters: lowercase letters, numbers and hyphens, starting with a letter. Previous names stay reserved to your account.", "영문 소문자로 시작하는 3~30자의 소문자·숫자·하이픈. 이전 이름은 내 계정에 계속 예약돼요.")}</p>
      </section>
      <section className={bar.card} aria-labelledby="api-title">
        <h3 id="api-title">{tx("API keys & MCP", "API 키와 MCP")}</h3>
        {keysResult.error
          ? <p className={styles.error}>{tx("Could not load API keys. Please try again.", "API 키를 불러오지 못했습니다. 다시 시도해 주세요.")}</p>
          : <ApiKeysPanel keys={(keysResult.data ?? []) as KeyRow[]} siteUrl={getSiteUrl()} locale={locale} />}
      </section>
      <section className={bar.card} aria-labelledby="plan-title">
        <h3 id="plan-title">{tx("Plan", "플랜")}</h3>
        <p>{account.superAdmin
          ? fill(tx("{plan} · {live} links live", "{plan} · 공개 링크 {live}개"), { plan: limits.name, live: account.liveLinks })
          : fill(tx("{plan} · {live} of {max} links live", "{plan} · 공개 링크 {max}개 중 {live}개"), { plan: limits.name, live: account.liveLinks, max: limits.maxLinks })}</p>
        <p className={styles.settingsLinks}>
          <Link href="/hosting/billing">{tx("Plans and billing", "플랜과 결제")}</Link>
          <Link href="/hosting/dashboard/compare">{tx("Compare links", "링크 비교")}</Link>
          <Link href="/hosting/dashboard/affiliates">{tx("Affiliate", "어필리에이트")}</Link>
          <Link href="/labs/hosting">{tx("About Hosting", "Hosting 소개")}</Link>
        </p>
      </section>
    </>
  );

  return (
    <AppFrame title="Hosting" labels={labels} width={1120} settings={settings} settingsOpen={params.settings === "1"}
      action={{ href: "/hosting/pages/new", label: tx("Upload HTML", "HTML 업로드") }}>
      <main className={styles.appMain}>
        <section className={styles.planStrip} aria-label={tx("Plan usage", "플랜 사용량")}>
          <div>
            <strong>{account.superAdmin
              ? fill(tx("{plan} · {live} links live", "{plan} · 공개 링크 {live}개"), { plan: limits.name, live: account.liveLinks })
              : fill(tx("{plan} · {live} of {max} links live", "{plan} · 공개 링크 {max}개 중 {live}개"), { plan: limits.name, live: account.liveLinks, max: limits.maxLinks })}</strong>
            {account.superAdmin ? null : (
              <div className={styles.usageMeter} data-full={account.liveLinks >= limits.maxLinks ? "" : undefined} aria-hidden="true">
                <i style={{ width: `${Math.min(100, (account.liveLinks / Math.max(1, limits.maxLinks)) * 100)}%` }} />
              </div>
            )}
            <span>{tx("Edits are unlimited. Make a link private to free a slot.", "수정은 무제한이에요. 링크를 비공개로 바꾸면 자리가 돌아와요.")}</span>
          </div>
          <Link href="/hosting/dashboard/compare">{tx("Compare links", "링크 비교")}</Link>
          <Link href={limits.maxLinks >= SELF_SERVE_MAX_LINKS && account.liveLinks >= limits.maxLinks ? "/hosting/contact" : "/hosting/billing"}>
            {limits.maxLinks >= SELF_SERVE_MAX_LINKS && account.liveLinks >= limits.maxLinks ? tx("Need more links?", "링크가 더 필요하세요?") : tx("View plan", "플랜 보기")}
          </Link>
        </section>

        {usage && usageLevel ? (
          <p className={styles.notice} role="status" data-level={usageLevel}>
            {fill(usageLevel >= 100
              ? tx("Your pages have {views} views this month, over the {limit} included in {plan}. They stay online. If this continues, consider a larger plan.", "이번 달 조회수가 {views}회로 {plan}에 포함된 {limit}회를 넘었어요. 페이지는 계속 공개돼요. 이런 흐름이 이어지면 더 큰 플랜을 고려해 주세요.")
              : tx("Your pages have {views} views this month, {percent}% of the {limit} included in {plan}.", "이번 달 조회수가 {views}회로 {plan}에 포함된 {limit}회의 {percent}%예요."),
              { views: views.format(usage.pageViews), limit: views.format(usage.limit), percent: usage.percent, plan: limits.name })}{" "}
            <Link href={account.plan === "pro" || account.plan === "custom" ? "/hosting/contact" : "/hosting/billing"}>{account.plan === "pro" || account.plan === "custom" ? tx("Contact us", "문의하기") : tx("See plans", "플랜 보기")}</Link>
          </p>
        ) : null}
        {notice === "link_limit" ? (
          <p className={styles.notice} role="status">{limitMessage(locale, limits.maxLinks >= SELF_SERVE_MAX_LINKS ? "custom_needed" : "link_limit", { n: limits.maxLinks, plan: limits.name })}{" "}
            <Link href={limits.maxLinks >= SELF_SERVE_MAX_LINKS ? "/hosting/contact" : "/hosting/billing"}>{limits.maxLinks >= SELF_SERVE_MAX_LINKS ? tx("Contact us", "문의하기") : tx("See plans", "플랜 보기")}</Link></p>
        ) : notice === "unpublished" ? (
          <p className={styles.notice} role="status">{tx("The link is now private. Its URL shows a closed notice until you publish it again.", "링크를 비공개로 바꿨어요. 다시 공개할 때까지 이 주소에는 닫힘 안내가 보여요.")}</p>
        ) : notice === "search_hidden" ? (
          <p className={styles.notice} role="status">{tx("The page no longer shows up in TagWorks search. Its link still works.", "이 페이지는 이제 TagWorks 검색에 나오지 않아요. 링크는 그대로 열려요.")}</p>
        ) : notice === "search_shown" ? (
          <p className={styles.notice} role="status">{tx("The page shows up in TagWorks search again.", "이 페이지가 다시 TagWorks 검색에 나와요.")}</p>
        ) : notice === "published" ? (
          <p className={styles.notice} role="status">{tx("The link is live again at the same URL.", "같은 주소로 다시 공개했어요.")}</p>
        ) : null}
        {pages.some((page) => page.status === "paused" && page.unpublished_reason === "downgrade") ? (
          <p className={styles.notice} role="status">{fill(tx("Some links were made private because your plan allows {n} live links. They come back at the same URL when you upgrade.", "현재 플랜의 공개 링크 한도({n}개)를 넘는 링크는 비공개로 바뀌었어요. 업그레이드하면 같은 주소로 복구돼요."), { n: limits.maxLinks })}{" "}
            <Link href="/hosting/billing">{tx("See plans", "플랜 보기")}</Link></p>
        ) : null}

        {error ? (
          <p className={styles.error}>{tx("We could not load your pages. Please try again shortly.", "페이지 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")}</p>
        ) : pages.length ? (
          <div className={styles.grid}>
            {pages.map((page) => {
              const { publicUrl: href } = publicationUrls(page.slug, publisherUrl, process.env.TAGWORKS_PUBLISHING_DOMAIN, publicUsername);
              const published = page.status === "published";
              const summary = summaries?.get(page.id) ?? (summaries ? {
                page_id: page.id,
                sessions: 0,
                click_sessions: 0,
                total_clicks: 0,
              } : null);
              return (
                <article className={styles.pageCard} key={page.id}>
                  {/* QR → link → analytics: the QR is the cover, the link and the numbers follow. */}
                  <div className={styles.qrThumb}>
                    {published ? (
                      <PageQrThumb fileName={`tagworks-${page.slug}-qr.png`} title={page.title} url={href} locale={locale} />
                    ) : (
                      <div className={styles.qrThumbImage} data-state="private">
                        <span>{tx("Private", "비공개")}</span>
                      </div>
                    )}
                    <span className={styles.flowLabel}><b>1</b>QR</span>
                  </div>
                  <div className={styles.pageDetails}>
                    <div className={styles.meta}>
                      <span className={styles.badge} data-status={page.status}>
                        {statusLabel(page.status, locale, page.unpublished_reason)}
                      </span>
                      <span>{tx(`Created ${date.format(new Date(page.created_at))}`, `${date.format(new Date(page.created_at))} 생성`)}</span>
                      {published && hiddenFromSearch?.has(page.id) ? <span>{tx("Hidden from search", "검색 제외")}</span> : null}
                    </div>
                    <h2 className={styles.pageTitle}>
                      <Link href={`/hosting/pages/${page.id}/analytics`}>{page.title}</Link>
                    </h2>
                    {page.description ? <p className={styles.description}>{page.description}</p> : null}
                  </div>
                  <div className={styles.flow}>
                    <div className={styles.flowStep} data-step="link">
                      <span className={styles.flowLabel}><b>2</b>{tx("Link", "링크")}</span>
                      {published ? (
                        <>
                          <a className={styles.flowLink} href={href} target="_blank" rel="noreferrer">{href.replace(/^https?:\/\//, "")}</a>
                          <CopyLinkButton url={href} label={tx("Copy", "복사")} copiedLabel={tx("Copied", "복사됨")} />
                        </>
                      ) : (
                        <span className={styles.flowMuted}>{tx("Closed until you publish it again", "다시 공개할 때까지 닫혀 있어요")}</span>
                      )}
                    </div>
                    <div className={styles.flowStep}>
                      <span className={styles.flowLabel}><b>3</b>{tx("Analytics", "분석")}</span>
                      <dl className={styles.miniAnalytics} aria-label={tx("Analytics summary for the last 7 days", "최근 7일 분석 요약")}>
                        <div><dt>{tx("Visits", "방문")}</dt><dd>{summary ? displayCount(summary.sessions, locale) : "—"}</dd></div>
                        <div><dt>{tx("Click sessions", "클릭 세션")}</dt><dd>{summary ? displayCount(summary.click_sessions, locale) : "—"}</dd></div>
                        <div><dt>{tx("Clicks", "클릭")}</dt><dd>{summary ? displayCount(summary.total_clicks, locale) : "—"}</dd></div>
                      </dl>
                      <span className={styles.statsCaption}>{tx("Last 7 days", "최근 7일")}</span>
                    </div>
                  </div>
                  <div className={styles.cardActions}>
                    <Link className={styles.primaryButton} href={`/hosting/pages/${page.id}/analytics`}>
                      {tx("View analytics", "분석 보기")}
                    </Link>
                    {!published && page.status === "paused" ? (
                      <form action={setPageLive} className={styles.moreForm}>
                        <input type="hidden" name="pageId" value={page.id} />
                        <input type="hidden" name="live" value="1" />
                        <button className={styles.secondaryButton} type="submit">{tx("Publish again", "다시 공개")}</button>
                      </form>
                    ) : null}
                    <details className={styles.more}>
                      <summary aria-label={tx("More actions", "더보기")}><span aria-hidden="true">⋯</span></summary>
                      <div className={styles.morePanel}>
                        <Link className={styles.moreItem} href={`/hosting/pages/new?edit=${page.id}`}>
                          {tx("Edit page", "페이지 수정")}
                        </Link>
                        {published ? (
                          <form action={setPageLive} className={styles.moreForm}>
                            <input type="hidden" name="pageId" value={page.id} />
                            <input type="hidden" name="live" value="0" />
                            <button className={styles.moreItem} type="submit">{tx("Make private", "비공개로 전환")}</button>
                          </form>
                        ) : null}
                        {published && hiddenFromSearch ? (
                          <form action={setPageSearchable} className={styles.moreForm}>
                            <input type="hidden" name="pageId" value={page.id} />
                            <input type="hidden" name="searchable" value={hiddenFromSearch.has(page.id) ? "1" : "0"} />
                            <button className={styles.moreItem} type="submit">
                              {hiddenFromSearch.has(page.id) ? tx("Show in TagWorks search", "TagWorks 검색에 보이기") : tx("Hide from TagWorks search", "TagWorks 검색에서 숨기기")}
                            </button>
                          </form>
                        ) : null}
                      </div>
                    </details>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <section className={styles.empty}>
            <span className={styles.emptyIcon} aria-hidden="true">↗</span>
            <h2>{tx("You haven't uploaded a page yet.", "아직 업로드한 페이지가 없어요.")}</h2>
            <p>{tx("Upload your first HTML file to create a permanent link you can share.", "첫 HTML 파일을 올리면 공유 가능한 고정 링크가 바로 만들어집니다.")}</p>
            <Link className={styles.primaryButton} href="/hosting/pages/new">{tx("Create first page", "첫 페이지 만들기")}</Link>
          </section>
        )}
      </main>
    </AppFrame>
  );
}
