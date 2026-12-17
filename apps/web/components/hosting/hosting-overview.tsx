import Link from "next/link";
import { copy as affiliateCopy } from "@/app/hosting/affiliates/copy";
import { text, LOCALE_TAGS, type Locale } from "@/lib/i18n";
import { fill, formatBytes, PLANS, PUBLIC_PLAN_IDS } from "@/lib/plans";
import home from "@/app/brand-home.module.css";
import styles from "./hosting-overview.module.css";
import { IntervalRow, PlanChoiceLink, PlanIntervalProvider, PlanIntervalSwitch } from "./plan-interval";

/** Sections of /labs/hosting, in page order: the jump menu at the top uses the same list. */
export function hostingSections(locale: Locale) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return [
    { id: "features", label: tx("Features", "핵심 기능") },
    { id: "how", label: tx("How it works", "이용 방법") },
    { id: "pricing", label: tx("Pricing", "요금 비교") },
    { id: "rules", label: tx("Files & rules", "파일·운영 조건") },
    { id: "api-mcp", label: "API · MCP" },
    { id: "affiliates", label: tx("Affiliate", "제휴 프로그램") },
  ];
}

const GUIDES = [
  { name: "ChatGPT", slug: "host-chatgpt-html" },
  { name: "Claude Artifacts", slug: "publish-claude-artifacts" },
  { name: "Gemini Canvas", slug: "share-gemini-canvas-page" },
  { name: "Claude Code · Cursor", slug: "publish-html-from-claude-code-and-cursor" },
  { name: "Lovable · v0", slug: "lovable-v0-page-to-link" },
];

const affiliateDashboard = "/hosting/dashboard/affiliates";
const affiliateSignup = "/account/signup?next=%2Fhosting%2Fdashboard%2Faffiliates";
const affiliateLogin = "/account/login?next=%2Fhosting%2Fdashboard%2Faffiliates";

function Head({ number, id, title }: { number: string; id: string; title: string }) {
  return (
    <div className={styles.head}>
      <span className={styles.num} aria-hidden="true">{number}</span>
      <h2 id={`${id}-title`}>{title}</h2>
    </div>
  );
}

/**
 * What TagWorks Hosting is, for /labs/hosting (readable without signing in), in the order
 * of the 2026-12-12 summary: features, how it works, a plan comparison table, file and
 * publishing rules, API & MCP, the affiliate program and guides per AI tool.
 */
export function HostingOverview({ locale, signedIn }: { locale: Locale; signedIn: boolean }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const number = new Intl.NumberFormat(LOCALE_TAGS[locale]);
  const a = affiliateCopy[locale];
  const plans = PUBLIC_PLAN_IDS.map((id) => PLANS[id]);
  const choose = (id: (typeof PUBLIC_PLAN_IDS)[number]) => {
    if (id === "free") {
      return signedIn
        ? <Link prefetch={false} className={styles.tableAction} href="/hosting">{tx("Open Hosting", "Hosting 열기")}</Link>
        : <Link prefetch={false} className={styles.tableAction} href="/account/signup">{tx("Start free", "무료로 시작하기")}</Link>;
    }
    return <PlanChoiceLink locale={locale} plan={id} signedIn={signedIn} />;
  };

  return (
    <div className={styles.overview}>
      <section className={`${home.inner} ${home.section}`} id="features" aria-labelledby="features-title">
        <Head number="01" id="features" title={tx("Features", "핵심 기능")} />
        <div className={styles.grid}>
          <article className={styles.card}>
            <span className={styles.tag}>{tx("Share", "공유")}</span>
            <h3>{tx("Permanent URL + QR code", "고정 URL + QR 코드")}</h3>
            <p>{tx("Edits keep the same address and QR code. Every plan includes unlimited edits.", "게시 후 수정해도 주소와 QR 코드가 유지됩니다. 모든 요금제에서 수정 횟수는 무제한입니다.")}</p>
          </article>
          <article className={styles.card}>
            <span className={styles.tag}>{tx("Analytics", "분석")}</span>
            <h3>{tx("Traffic sources + link clicks", "유입 경로 + 링크 클릭")}</h3>
            <p>{tx("See which channel each visit came from and which links were clicked. Pro adds visit flow, period comparison, CSV and the full history.", "어떤 채널에서 방문했고 어떤 링크를 클릭했는지 확인합니다. Pro는 방문 흐름·기간 비교·CSV·전체 이력을 제공합니다.")}</p>
          </article>
          <article className={styles.card}>
            <span className={styles.tag}>{tx("Automation", "자동화")}</span>
            <h3>{tx("Publish straight from AI", "AI에서 바로 게시")}</h3>
            <p>{tx("Publish from an MCP-enabled AI client or with the REST API. Uploading the file yourself works too.", "MCP 지원 AI 클라이언트나 REST API로 게시할 수 있습니다. 직접 파일을 업로드하는 방식도 지원합니다.")}</p>
          </article>
        </div>
      </section>

      <section className={`${home.inner} ${home.section}`} id="how" aria-labelledby="how-title">
        <Head number="02" id="how" title={tx("How it works: make → publish → share", "이용 방법 — 만들기 → 게시 → 공유")} />
        <ol className={styles.grid}>
          <li className={styles.card}>
            <h3>{tx("1. Make the HTML with AI", "1. AI로 HTML 만들기")}</h3>
            <p>{tx("Use any tool that writes HTML: Claude, ChatGPT, Gemini, Cursor and more.", "Claude, ChatGPT, Gemini, Cursor 등 HTML을 생성하는 도구를 사용합니다.")}</p>
          </li>
          <li className={styles.card}>
            <h3>{tx("2. Publish by file or by AI", "2. 파일 또는 AI로 게시하기")}</h3>
            <p>{tx("Upload the HTML with the images it uses, or ask your connected AI to publish it through TagWorks MCP.", "HTML과 사용 이미지를 함께 업로드하거나, 연결된 AI에 TagWorks MCP로 게시해 달라고 요청합니다.")}</p>
          </li>
          <li className={styles.card}>
            <h3>{tx("3. Share the link and see the response", "3. 링크 공유 후 반응 확인하기")}</h3>
            <p>{tx("Share the URL or QR code on social media, blogs and more, then look at traffic sources and clicks.", "URL·QR 코드를 SNS, 블로그 등에 공유하고 유입 경로와 클릭 데이터를 살펴봅니다.")}</p>
          </li>
        </ol>
      </section>

      <section className={`${home.inner} ${home.section}`} id="pricing" aria-labelledby="pricing-title">
        <Head number="03" id="pricing" title={tx("Compare plans at a glance", "요금제 한눈에 비교")} />
        <PlanIntervalProvider>
        <PlanIntervalSwitch locale={locale} />
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>{tx("Prices in USD · 20% off when billed yearly", "미국 달러(USD) 기준 · 연간 결제 시 20% 할인")}</caption>
            <thead>
              <tr>
                <th scope="col">{tx("Plan", "항목")}</th>
                {plans.map((plan) => <th scope="col" key={plan.id}>{plan.name}</th>)}
              </tr>
            </thead>
            <tbody>
              <IntervalRow value="month">
                <th scope="row">{tx("Monthly billing", "월간 결제")}</th>
                {plans.map((plan) => (
                  <td key={plan.id}>
                    <span className={styles.price}>${plan.priceUsd}</span>
                    {plan.priceUsd ? <> {tx("/ month", "/ 월")}</> : <span className={styles.sub}>{tx("Free", "무료")}</span>}
                  </td>
                ))}
              </IntervalRow>
              <IntervalRow value="year">
                <th scope="row">{tx("Yearly billing", "연간 결제")}</th>
                {plans.map((plan) => (
                  <td key={plan.id}>
                    {plan.annualPriceUsd ? (
                      <>
                        <strong>${plan.annualPriceUsd} {tx("/ year", "/ 년")}</strong>
                        <span className={styles.sub}>{fill(tx("${monthly} a month, billed yearly", "월 ${monthly}, 1년 단위 결제"), { monthly: (plan.annualPriceUsd / 12).toFixed(0) })}</span>
                      </>
                    ) : tx("Free", "무료")}
                  </td>
                ))}
              </IntervalRow>
              <tr>
                <th scope="row">{tx("Live links at once", "동시 공개 링크")}</th>
                {plans.map((plan) => <td key={plan.id}>{fill(tx("{n} links", "{n}개"), { n: plan.maxLinks })}</td>)}
              </tr>
              <tr>
                <th scope="row">{tx("Images per link", "링크당 이미지")}</th>
                {plans.map((plan) => <td key={plan.id}>{fill(tx("Up to {n}", "최대 {n}개"), { n: plan.maxImagesPerLink })}</td>)}
              </tr>
              <tr>
                <th scope="row">{tx("Size per page", "페이지당 용량")}</th>
                {plans.map((plan) => <td key={plan.id}>{fill(tx("Up to {size}", "최대 {size}"), { size: formatBytes(plan.maxLinkBytes) })}</td>)}
              </tr>
              <tr>
                <th scope="row">{tx("Page views a month", "월 페이지 조회수")}</th>
                {plans.map((plan) => <td key={plan.id}>{fill(tx("{n} views", "{n}회"), { n: number.format(plan.monthlyViews) })}</td>)}
              </tr>
              <tr>
                <th scope="row">{tx("Analytics", "분석 범위")}</th>
                {plans.map((plan) => (
                  <td key={plan.id}>{plan.analytics === "full"
                    ? tx("Full history · visit flow · period comparison · CSV", "전체 이력·방문 흐름 · 기간 비교·CSV")
                    : tx("Basic analytics for the last 30 days", "최근 30일 기본 분석")}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{tx("TagWorks badge", "TagWorks 배지")}</th>
                {plans.map((plan) => <td key={plan.id}>{plan.id === "free" ? tx("Shown", "표시") : tx("None", "없음")}</td>)}
              </tr>
              <tr className={styles.actionRow}>
                <th scope="row"><span className={styles.visuallyHidden}>{tx("Get started", "시작하기")}</span></th>
                {plans.map((plan) => <td key={plan.id}>{choose(plan.id as (typeof PUBLIC_PLAN_IDS)[number])}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        </PlanIntervalProvider>
        <p className={styles.note}>
          {tx("A link is a page that is live. Unpublish or delete one to free a slot.", "공개 중인 페이지가 링크 수에 포함되며, 게시 중단 또는 삭제 시 슬롯이 비워집니다.")}{" "}
          {fill(tx("Need more than {n} links?", "링크가 {n}개보다 더 필요하세요?"), { n: PLANS.pro.maxLinks })}{" "}
          <Link prefetch={false} href="/hosting/contact">{tx("Tell us how many and we'll set it up for you.", "필요한 개수를 알려 주시면 맞춰 드릴게요.")}</Link>
        </p>
        <div className={styles.callout}>
          <p><strong>{tx("Billing and cancelling:", "결제·해지:")}</strong> {tx("Payments go through PayPal and renew until you cancel. If you cancel in PayPal, you keep your plan until the end of the period you paid for.", "PayPal로 결제하며 해지 전까지 자동 갱신됩니다. PayPal에서 해지해도 이미 결제한 기간이 끝날 때까지 요금제가 유지됩니다.")}</p>
        </div>
      </section>

      <section className={`${home.inner} ${home.section}`} id="rules" aria-labelledby="rules-title">
        <Head number="04" id="rules" title={tx("File uploads and publishing rules", "파일 업로드와 운영 조건")} />
        <div className={styles.two}>
          <div>
            <h3>{tx("Preparing files", "파일 준비")}</h3>
            <ul className={styles.rules}>
              <li>{fill(tx("Upload one HTML file (up to {html}) and the images it uses.", "HTML 파일 1개(최대 {html})와 사용 이미지를 업로드합니다."), { html: formatBytes(PLANS.free.maxHtmlBytes) })}</li>
              <li>{tx("Images can be PNG, JPG, WebP or GIF and are resized and compressed automatically.", "이미지는 PNG·JPG·WebP·GIF를 지원하며 자동으로 크기 조정·압축됩니다.")}</li>
              <li>{tx("Local CSS files are not uploaded, so put styles inside the HTML or link an HTTPS stylesheet.", "로컬 CSS 파일은 업로드되지 않으므로 스타일을 HTML에 넣거나 HTTPS 외부 스타일시트로 연결합니다.")}</li>
              <li>{tx("When publishing through MCP or the API, keep everything in one file.", "MCP·API 게시에서는 내용을 하나의 파일로 구성합니다.")}</li>
              <li>{tx("Publishing an edit replaces the previous images with the ones you upload, so upload every image the page uses each time.", "수정 게시 시 기존 이미지가 새 업로드 이미지로 교체됩니다. 사용하는 모든 이미지를 매번 함께 업로드해야 합니다.")}</li>
            </ul>
          </div>
          <div>
            <h3>{tx("Running a public page", "공개 페이지 운영")}</h3>
            <ul className={styles.rules}>
              <li>{tx("Your original HTML, head scripts and external styles are preserved. Pages run in a sandbox, so some browser-restricted features may not work.", "HTML 원본, head 스크립트, 외부 스타일은 보존됩니다. 다만 샌드박스 환경과 브라우저 제한에 따라 일부 기능은 동작하지 않을 수 있습니다.")}</li>
              <li>{tx("Pages stay online past the monthly view limit. We may suggest an upgrade or get in touch.", "월 조회수 한도를 넘겨도 페이지는 유지됩니다. 업그레이드를 제안하거나 운영자가 연락할 수 있습니다.")}</li>
              <li>{tx("The dashboard and public pages are served separately. Your login is never sent to a public page; it gets only the content and the minimum public settings.", "대시보드와 공개 페이지는 분리되어 제공됩니다. 로그인 정보는 공개 페이지로 전달되지 않으며, 콘텐츠와 필요한 최소 공개 설정만 제공됩니다.")}</li>
            </ul>
          </div>
        </div>
      </section>

      <section className={`${home.inner} ${home.section}`} id="api-mcp" aria-labelledby="api-mcp-title">
        <Head number="05" id="api-mcp" title={tx("API & MCP", "API · MCP 연동")} />
        <p className={styles.lead}>{tx("Use the REST API from scripts and MCP from compatible AI clients. Both return a link you can share.", "스크립트에서는 REST API, 호환 AI 클라이언트에서는 MCP를 사용합니다. 두 방식 모두 공유 가능한 링크를 반환합니다.")}</p>
        <div className={styles.two}>
          <div className={styles.endpoint}><small>MCP · Streamable HTTP</small><code>https://tagworks.io/api/mcp</code></div>
          <div className={styles.endpoint}><small>{tx("REST API · publish HTML", "REST API · HTML 게시")}</small><code>POST https://tagworks.io/api/v1/deploy</code></div>
        </div>
        <p className={styles.note}>
          {tx("Both require a personal API key. Create one in the Hosting app under Settings (the gear).", "두 기능 모두 개인 API 키가 필요해요. Hosting 앱의 설정(톱니바퀴)에서 키를 발급할 수 있어요.")}{" "}
          <Link prefetch={false} href="/hosting?settings=1">{tx("Open Hosting to manage API keys", "Hosting 열고 API 키 관리")}</Link>
          {" · "}
          <Link prefetch={false} href="/blog/publish-html-from-claude-code-and-cursor">{tx("See setup for Claude Code and Cursor", "Claude Code·Cursor 설정 방법 보기")}</Link>
        </p>
      </section>

      <section className={`${home.inner} ${home.section}`} id="affiliates" aria-labelledby="affiliates-title">
        <Head number="06" id="affiliates" title={tx("Affiliate program", "제휴 프로그램")} />
        <div className={styles.two}>
          <article className={styles.card}>
            <span className={styles.tag}>{tx("Commission", "커미션 구조")}</span>
            <div className={styles.reward}>10% → 30%</div>
            <p><strong>{a[4]}</strong> · {a[5]} · {a[6]}</p>
            <p>{a[7]}</p>
          </article>
          <div>
            <h3>{a[8]}</h3>
            <ul className={styles.rules}>
              {[9, 11, 13].map((index) => <li key={index}><strong>{a[index]}</strong> {a[index + 1]}</li>)}
            </ul>
          </div>
        </div>
        <div className={styles.callout}>
          <p><strong>{a[16]}:</strong> {a[17]}</p>
          <p><strong>{a[18]}:</strong> {a[19]}</p>
        </div>
        <p className={styles.note}>
          {signedIn ? (
            <Link prefetch={false} href={affiliateDashboard}>{a[2]}</Link>
          ) : (
            <>
              <Link prefetch={false} href={affiliateSignup}>{a[23]}</Link>
              {" · "}{a[24]} <Link prefetch={false} href={affiliateLogin}>{a[25]}</Link>
            </>
          )}
        </p>
      </section>

      <section className={`${home.inner} ${home.section}`} id="guides" aria-labelledby="guides-title">
        <h2 id="guides-title">{tx("Guides by tool", "도구별 사용 가이드")}</h2>
        <ul className={styles.links}>
          {GUIDES.map((guide) => <li key={guide.slug}><Link prefetch={false} href={`/blog/${guide.slug}`}>{guide.name}</Link></li>)}
        </ul>
      </section>
    </div>
  );
}
