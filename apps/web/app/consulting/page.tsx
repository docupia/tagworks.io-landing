import Link from "next/link";
import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import {
  CONSULTING_CASES,
  CONSULTING_LIMITS,
  CONSULTING_PATH,
  WEBSITE_PROJECT_NAMES,
  WEBSITE_PROJECTS,
  WEBSITE_REQUEST_LIMITS,
  WEBSITE_SERVICES,
} from "@/lib/consulting";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill } from "@/lib/plans";
import home from "../brand-home.module.css";
import works from "../labs/labs.module.css";
import styles from "./consulting.module.css";
import { submitConsultingInquiry } from "./actions";
import { OG_IMAGES } from "@/lib/seo";

// "Request a Website" (2026-12-18, formerly Consulting). The address stays /consulting so old links keep working.
// Hosting is where people publish HTML themselves; this page is for asking TagWorks to build a site.

type SearchParams = Promise<{ sent?: string; error?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Request a Website", "웹사이트 개발 의뢰");
  const description = tx(
    "Get a landing page, a small business or personal site, or a redesign of your existing site built for you. Send a request and we will go over the requirements by email.",
    "랜딩 페이지, 소규모 사업·개인 소개 사이트, 기존 사이트 개편까지 필요한 웹사이트를 만들어 드립니다. 의뢰를 보내 주시면 이메일로 요구사항을 확인해요.",
  );
  return {
    title: { absolute: `${title} | TagWorks` },
    description,
    alternates: { canonical: `https://tagworks.io${CONSULTING_PATH}` },
    openGraph: { type: "website", siteName: "TagWorks", images: OG_IMAGES, url: `https://tagworks.io${CONSULTING_PATH}`, title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ConsultingPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const pick = (pair: [string, string]) => text(locale, pair[0], pair[1]);
  const params = await searchParams;
  const user = await getCurrentUser().catch(() => null);

  const steps = [
    [tx("Send your request", "의뢰 접수"), tx("Use the form below to tell us what site you need and what it is for.", "아래 양식으로 필요한 사이트와 목적을 알려 주세요.")],
    [tx("Requirements by email", "이메일로 요구사항 확인"), tx("We reply by email to go over the details: the pages, the content and what you already have.", "이메일로 답장드려 페이지 구성, 들어갈 내용, 이미 갖고 계신 자료를 확인해요.")],
    [tx("Scope, schedule and quote", "작업 범위·일정·견적 안내"), tx("Once the requirements are clear, we send the scope, schedule and quote for you to review. Work starts only after you agree.", "요구사항이 정리되면 작업 범위·일정·견적을 보내 드려요. 동의하신 뒤에 작업을 시작해요.")],
  ] as const;
  const errors: Record<string, string> = {
    name: tx("Enter your name.", "이름을 입력해 주세요."),
    email: tx("Enter a valid email address.", "올바른 이메일 주소를 입력해 주세요."),
    project: tx("Choose a project type.", "프로젝트 유형을 골라 주세요."),
    message: fill(tx("Tell us about the site you want (up to {count} characters).", "만들고 싶은 사이트를 적어 주세요({count}자까지)."), { count: WEBSITE_REQUEST_LIMITS.details }),
    consent: tx("Please agree to how your details are used.", "개인정보 이용에 동의해 주세요."),
    too_many: tx("We have already received several requests from you today. We will reply soon.", "오늘 이미 여러 번 받았어요. 곧 답장드릴게요."),
  };

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${works.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Request a Website", "웹사이트 개발 의뢰") }]}
            title={tx("Get a website built for you", "필요한 웹사이트를 만들어 드립니다")}
            lead={tx(
              "A landing page, a site for your business or yourself, or a redesign of the site you have. Tell us what you need and we will go over the requirements by email.",
              "랜딩 페이지, 사업·개인 소개 사이트, 기존 사이트 개편까지. 필요한 사이트를 알려 주시면 이메일로 요구사항을 확인해 드려요.",
            )}>
            <div className={home.heroActions}>
              <a className={home.primary} href="#contact">{tx("Request a Website", "웹사이트 개발 의뢰하기")}</a>
            </div>
            <p className={styles.hostingNote}>
              {tx("Already have an HTML page?", "이미 HTML 페이지가 있나요?")}{" "}
              <Link prefetch={false} href="/hosting">{tx("Publish your own HTML", "직접 HTML 발행하기")}</Link>
            </p>
          </PageHeader>
        </section>

        <section className={home.section} aria-labelledby="services-title">
          <div className={home.inner}>
            <h2 id="services-title">{tx("Websites we build", "만들어 드리는 사이트")}</h2>
            <ul className={styles.services}>
              {WEBSITE_SERVICES.map((service) => (
                <li key={service.project} className={styles.service}>
                  <h3>{pick(service.name)}</h3>
                  <p>{pick(service.body)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Only real work the client agreed to show; hidden while there is none. */}
        {CONSULTING_CASES.length ? (
          <section className={home.section} aria-labelledby="cases-title">
            <div className={home.inner}>
              <h2 id="cases-title">{tx("Past work", "사례")}</h2>
              <ul className={styles.cases}>
                {CONSULTING_CASES.map((item) => (
                  <li key={item.slug} className={styles.case}>
                    <span className={styles.caseMeta}>{pick(WEBSITE_PROJECT_NAMES[item.project])} · {item.year}</span>
                    <h3>{pick(item.title)}</h3>
                    <p>{pick(item.problem)}</p>
                    <p>{pick(item.result)}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        <section className={home.section} aria-labelledby="process-title">
          <div className={home.inner}>
            <h2 id="process-title">{tx("How it works", "진행 절차")}</h2>
            <ol className={styles.steps}>
              {steps.map(([name, body]) => (
                <li key={name} className={styles.step}>
                  <h3>{name}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={home.section} id="contact" aria-labelledby="contact-title">
          <div className={home.inner}>
            <h2 id="contact-title">{tx("Request a Website", "웹사이트 개발 의뢰하기")}</h2>
            {params.sent ? (
              <p className={works.notice} role="status">{tx(
                "Thanks! We received your request and will reply by email to go over the requirements. Nothing is quoted or scheduled yet.",
                "의뢰를 잘 받았어요. 이메일로 답장드려 요구사항을 확인할게요. 아직 견적이나 일정이 정해진 것은 아니에요.",
              )}</p>
            ) : (
              <div className={works.panel}>
                <p>{tx("Tell us about the site you want. We will reply by email to go over the requirements.", "만들고 싶은 사이트를 알려 주세요. 이메일로 답장드려 요구사항을 확인해요.")}</p>
                {params.error && errors[params.error] ? <p className={works.alert} role="alert">{errors[params.error]}</p> : null}
                <form className={`${works.form} ${styles.form}`} action={submitConsultingInquiry}>
                  <div className={styles.fields}>
                    <div>
                      <label className={works.label} htmlFor="consulting-name">{tx("Name", "이름")}</label>
                      <input id="consulting-name" name="name" type="text" autoComplete="name" required maxLength={CONSULTING_LIMITS.name} />
                    </div>
                    <div>
                      <label className={works.label} htmlFor="consulting-email">{tx("Email for our reply", "답장 받을 이메일")}</label>
                      <input id="consulting-email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={user?.email ?? ""} />
                    </div>
                    <div>
                      <label className={works.label} htmlFor="consulting-company">{tx("Company or team (optional)", "회사·팀 (선택)")}</label>
                      <input id="consulting-company" name="company" type="text" autoComplete="organization" maxLength={CONSULTING_LIMITS.company} />
                    </div>
                    <div>
                      <label className={works.label} htmlFor="consulting-project">{tx("Project type", "프로젝트 유형")}</label>
                      <select id="consulting-project" name="project" required defaultValue="">
                        <option value="" disabled>{tx("Choose one", "골라 주세요")}</option>
                        {WEBSITE_PROJECTS.map((project) => <option key={project} value={project}>{pick(WEBSITE_PROJECT_NAMES[project])}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={works.label} htmlFor="consulting-message">{tx("What site do you want, and what is it for?", "만들고 싶은 사이트와 목적")}</label>
                    <p className={works.hint} id="consulting-message-hint">{tx(
                      "If you have them, add reference sites (URLs), a preferred timeline and a budget range. These are optional.",
                      "참고할 사이트 주소, 희망 일정, 예산 범위가 있다면 함께 적어 주세요. 모두 선택 사항이에요.",
                    )}</p>
                    <textarea id="consulting-message" name="message" required maxLength={WEBSITE_REQUEST_LIMITS.details} aria-describedby="consulting-message-hint"
                      placeholder={tx("For example: a one-page site for our bakery with the menu, opening hours and a map.", "예: 동네 빵집 소개 한 페이지. 메뉴, 영업시간, 지도가 들어가면 좋겠어요.")} />
                  </div>
                  <label className={styles.consent}>
                    <input type="checkbox" name="consent" value="yes" required />
                    <span>{tx("I agree that my name, email and request are used only to reply to this request.", "이름·이메일·의뢰 내용을 이 의뢰에 답하는 데만 쓰는 것에 동의해요.")}</span>
                  </label>
                  <label className={styles.honeypot} aria-hidden="true">
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                  <div className={works.formActions}>
                    <AuthSubmitButton className={home.primary} pendingLabel={tx("Sending…", "보내는 중…")}>{tx("Send request", "의뢰 보내기")}</AuthSubmitButton>
                  </div>
                </form>
                <p className={`${works.hint} ${styles.alt}`}>
                  {tx("Or email us at", "또는 이메일로 보내 주세요:")} <a href="mailto:info@tagworks.io">info@tagworks.io</a>
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
