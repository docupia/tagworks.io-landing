import { PageHeader } from "@/components/site/page-header";
import type { Metadata } from "next";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import {
  CONSULTING_CASES,
  CONSULTING_LIMITS,
  CONSULTING_PATH,
  CONSULTING_SERVICES,
  CONSULTING_TOPICS,
  type ConsultingTopic,
} from "@/lib/consulting";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { fill } from "@/lib/plans";
import home from "../brand-home.module.css";
import works from "../labs/labs.module.css";
import styles from "./consulting.module.css";
import { submitConsultingInquiry } from "./actions";

type SearchParams = Promise<{ sent?: string; error?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("Consulting", "컨설팅");
  const description = tx(
    "API, payment and booking integration, automating repetitive work, bringing in AI agents (MCP), and efficiency checks. Start with a free 30-minute call.",
    "API·결제·예약 연동, 반복 업무 자동화, AI 에이전트(MCP) 도입, 효율 진단. 무료 30분 상담부터 시작해요.",
  );
  return {
    title: { absolute: `${title} | TagWorks` },
    description,
    alternates: { canonical: `https://tagworks.io${CONSULTING_PATH}` },
    openGraph: { type: "website", siteName: "TagWorks", url: `https://tagworks.io${CONSULTING_PATH}`, title, description },
  };
}

export default async function ConsultingPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const pick = (pair: [string, string]) => text(locale, pair[0], pair[1]);
  const params = await searchParams;
  const user = await getCurrentUser().catch(() => null);

  const services = CONSULTING_SERVICES.map((service) => ({ topic: service.topic, name: pick(service.name), body: pick(service.body) }));
  const topicName: Record<ConsultingTopic, string> = {
    integration: services[0].name,
    automation: services[1].name,
    ai: services[2].name,
    diagnosis: services[3].name,
    other: tx("Something else", "기타"),
  };
  const steps = [
    [tx("Free 30-minute call", "무료 30분 상담"), tx("We talk about the problem. Nothing to prepare.", "어떤 문제인지 이야기 나눠요. 따로 준비할 건 없어요.")],
    [tx("Diagnosis", "진단"), tx("I look at how things run now and write down what to change.", "지금 구조를 살펴보고 바꿀 점을 정리해요.")],
    [tx("Quote", "견적"), tx("You get the scope, schedule and price in writing before anything starts.", "시작하기 전에 범위·일정·비용을 글로 드려요.")],
    [tx("Work", "작업"), tx("I build it, hand it over with notes, and stay around for questions.", "만들어서 설명과 함께 넘겨 드리고, 그 뒤의 질문에도 답해요.")],
  ] as const;
  const errors: Record<string, string> = {
    name: tx("Enter your name.", "이름을 입력해 주세요."),
    email: tx("Enter a valid email address.", "올바른 이메일 주소를 입력해 주세요."),
    topic: tx("Choose what you need help with.", "어떤 일인지 골라 주세요."),
    message: fill(tx("Tell me about the problem (up to {count} characters).", "어떤 상황인지 적어 주세요({count}자까지)."), { count: CONSULTING_LIMITS.message }),
    consent: tx("Please agree to how your details are used.", "개인정보 이용에 동의해 주세요."),
    too_many: tx("I have already received several messages from you today. I will reply soon.", "오늘 이미 여러 번 받았어요. 곧 답장드릴게요."),
  };

  return (
    <div className={home.page}>
      <main id="main">
        <section className={`${home.inner} ${works.intro}`}>
          <PageHeader locale={locale} crumbs={[{ label: tx("Consulting", "컨설팅") }]}
            title={tx("Let's fix the inefficiency in your work together.", "일 속의 비효율, 같이 고쳐요.")}
            lead={tx(
              "If an integration won't connect, a task takes too many hands, or you are not sure where AI fits, tell me about it. You talk directly to the developer who does the work.",
              "연동이 안 되거나, 손이 너무 많이 가거나, AI를 어디에 써야 할지 모르겠다면 이야기해 주세요. 실제로 작업하는 개발자와 직접 이야기해요.",
            )}>
            <div className={home.heroActions}>
              <a className={home.primary} href="#contact">{tx("Book a free 30-minute call", "무료 30분 상담 신청")}</a>
            </div>
          </PageHeader>
        </section>

        <section className={home.section} aria-labelledby="services-title">
          <div className={home.inner}>
            <h2 id="services-title">{tx("What I can help with", "도와드릴 수 있는 일")}</h2>
            <ul className={styles.services}>
              {services.map((service) => (
                <li key={service.topic} className={styles.service}>
                  <h3>{service.name}</h3>
                  <p>{service.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {CONSULTING_CASES.length ? (
          <section className={home.section} aria-labelledby="cases-title">
            <div className={home.inner}>
              <h2 id="cases-title">{tx("Past work", "사례")}</h2>
              <ul className={styles.cases}>
                {CONSULTING_CASES.map((item) => (
                  <li key={item.slug} className={styles.case}>
                    <span className={styles.caseMeta}>{topicName[item.topic]} · {item.year}</span>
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
            <h2 id="process-title">{tx("How we will work", "진행 방식")}</h2>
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
            <h2 id="contact-title">{tx("Book a free 30-minute call", "무료 30분 상담 신청")}</h2>
            {params.sent ? (
              <p className={works.notice} role="status">{tx("Thanks! I received your message and will reply by email.", "잘 받았어요. 이메일로 답장드릴게요.")}</p>
            ) : (
              <div className={works.panel}>
                <p>{tx("Tell me a little about the situation. I will reply by email to set up a time.", "상황을 간단히 알려 주세요. 이메일로 답장드리고 시간을 정해요.")}</p>
                {params.error && errors[params.error] ? <p className={works.alert} role="alert">{errors[params.error]}</p> : null}
                <form className={`${works.form} ${styles.form}`} action={submitConsultingInquiry}>
                  <div className={styles.fields}>
                    <div>
                      <label className={works.label} htmlFor="consulting-name">{tx("Name", "이름")}</label>
                      <input id="consulting-name" name="name" type="text" autoComplete="name" required maxLength={CONSULTING_LIMITS.name} />
                    </div>
                    <div>
                      <label className={works.label} htmlFor="consulting-email">{tx("Email", "이메일")}</label>
                      <input id="consulting-email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={user?.email ?? ""} />
                    </div>
                    <div>
                      <label className={works.label} htmlFor="consulting-company">{tx("Company or team (optional)", "회사·팀 (선택)")}</label>
                      <input id="consulting-company" name="company" type="text" autoComplete="organization" maxLength={CONSULTING_LIMITS.company} />
                    </div>
                    <div>
                      <label className={works.label} htmlFor="consulting-topic">{tx("What do you need help with?", "어떤 일인가요?")}</label>
                      <select id="consulting-topic" name="topic" required defaultValue="">
                        <option value="" disabled>{tx("Choose one", "골라 주세요")}</option>
                        {CONSULTING_TOPICS.map((topic) => <option key={topic} value={topic}>{topicName[topic]}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={works.label} htmlFor="consulting-message">{tx("Tell me about the situation", "어떤 상황인지 알려 주세요")}</label>
                    <textarea id="consulting-message" name="message" required maxLength={CONSULTING_LIMITS.message}
                      placeholder={tx("For example: we take bookings by phone and copy them into a spreadsheet every evening.", "예: 전화로 받은 예약을 매일 저녁 엑셀에 옮겨 적고 있어요.")} />
                  </div>
                  <label className={styles.consent}>
                    <input type="checkbox" name="consent" value="yes" required />
                    <span>{tx("I agree that my name, email and message are used only to reply to this inquiry.", "이름·이메일·문의 내용을 이 문의에 답하는 데만 쓰는 것에 동의해요.")}</span>
                  </label>
                  <label className={styles.honeypot} aria-hidden="true">
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                  <div className={works.formActions}>
                    <AuthSubmitButton className={home.primary} pendingLabel={tx("Sending…", "보내는 중…")}>{tx("Send", "보내기")}</AuthSubmitButton>
                  </div>
                </form>
                <p className={`${works.hint} ${styles.alt}`}>
                  {tx("Or email me at", "또는 이메일로 보내 주세요:")} <a href="mailto:info@tagworks.io">info@tagworks.io</a>
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
