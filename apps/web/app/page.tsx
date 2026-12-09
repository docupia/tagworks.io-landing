import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LanguageSwitcher } from "@/app/components/language-switcher";
import { BrandMark } from "@/components/marketing/brand-mark";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { getCurrentUser } from "@/lib/current-user";
import { text } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import styles from "./brand-home.module.css";

// TagWorks personal brand home (step 5 of the plan, first version): who makes
// this, what is on the shelf, and the latest writing. The HTML hosting service
// moved to /hosting. Copy lives here; edit freely.

const CONTACT_EMAIL = "info@tagworks.io";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const title = tx("TagWorks — an idea shop of things I build", "TagWorks — 만들고 싶은 게 많은 사람의 아이디어 잡화상");
  const description = tx(
    "Apps, tools and experiments I build, on one shelf: TagWorks Hosting, TagWorks Notes and notes on how they were made.",
    "직접 만든 앱·도구·실험을 진열해 두는 곳. TagWorks 호스팅, TagWorks 노트, 그리고 만드는 과정을 적은 글.",
  );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://tagworks.io/" },
    openGraph: { type: "website", siteName: "TagWorks", url: "https://tagworks.io/", title, description },
  };
}

export default async function BrandHomePage({ searchParams }: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code } = await searchParams;
  // Supabase returns to the Site URL (this page) when it cannot use the requested callback.
  if (typeof code === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(code)) {
    redirect(`/auth/callback?code=${encodeURIComponent(code)}`);
  }
  const locale = await getLocale();
  const user = await getCurrentUser();
  const tx = (english: string, korean: string) => text(locale, english, korean);

  const works = [
    {
      href: "/hosting",
      name: "TagWorks Hosting",
      status: tx("Live", "운영 중"),
      live: true,
      summary: tx(
        "Publish an HTML page made with AI as a permanent link, and see where visitors come from and what they click.",
        "AI로 만든 HTML 페이지를 고정 링크로 공개하고, 방문자가 어디서 와서 무엇을 눌렀는지까지 봅니다.",
      ),
      action: tx("Take a look", "둘러보기"),
    },
    {
      href: "/notes",
      name: "TagWorks Notes",
      status: tx("Beta", "베타"),
      live: false,
      summary: tx(
        "Notes whose tags know what they are: a date tag puts the note on your agenda and reminds you, an amount tag adds up.",
        "태그가 스스로 종류를 알아보는 메모. 날짜 태그를 붙이면 일정이 되어 알림이 오고, 금액 태그는 합계가 됩니다.",
      ),
      action: tx("Try it", "써 보기"),
    },
  ];
  const latest = [...BLOG_POSTS].sort((a, b) => (a.published < b.published ? 1 : a.published > b.published ? -1 : 0)).slice(0, 3);

  return (
    <div className={styles.page}>
      <a className="skip-link" href="#main">{tx("Skip to content", "본문으로 바로가기")}</a>
      <header className={styles.header}>
        <div className={styles.inner}>
          <Link prefetch={false} href="/" className={styles.brand} aria-label={tx("TagWorks home", "TagWorks 홈")}>
            <BrandMark className={styles.mark} />
            <span>TagWorks</span>
          </Link>
          <nav className={styles.nav} aria-label={tx("Main navigation", "주요 메뉴")}>
            <a href="#works">{tx("Works", "만든 것")}</a>
            <Link prefetch={false} href="/blog">{tx("Blog", "블로그")}</Link>
            {user
              ? <Link prefetch={false} href="/account">{tx("My account", "내 계정")}</Link>
              : <Link prefetch={false} href="/account/login?next=%2Faccount">{tx("Log in", "로그인")}</Link>}
          </nav>
        </div>
      </header>

      <main id="main">
        <section className={`${styles.inner} ${styles.hero}`}>
          <p className={styles.eyebrow}>{tx("An idea shop", "아이디어 잡화상")}</p>
          <h1>{tx("I want to make a lot of things, so I make them one by one and put them on the shelf.", "만들고 싶은 게 많아서, 하나씩 만들어 진열해 둡니다.")}</h1>
          <p className={styles.lead}>
            {tx(
              "TagWorks is where I keep the apps, tools and experiments I build. The useful ones run as services, and how they were made goes on the blog.",
              "TagWorks는 제가 만든 앱과 도구, 실험을 모아 두는 곳이에요. 쓸모 있는 건 서비스로 운영하고, 만드는 과정은 글로 남깁니다.",
            )}
          </p>
          <div className={styles.heroActions}>
            <a className={styles.primary} href="#works">{tx("See what I made", "만든 것 보기")}</a>
            <Link prefetch={false} className={styles.secondary} href="/blog">{tx("Read the blog", "글 읽기")}</Link>
          </div>
        </section>

        <section id="works" className={`${styles.inner} ${styles.section}`} aria-labelledby="works-title">
          <h2 id="works-title">{tx("On the shelf", "진열대")}</h2>
          <p className={styles.sectionLead}>{tx("Things you can use today.", "지금 쓸 수 있는 것들이에요.")}</p>
          <ul className={styles.works}>
            {works.map((work) => (
              <li key={work.href}>
                <Link prefetch={false} href={work.href} className={styles.work}>
                  <span className={`${styles.status}${work.live ? ` ${styles.live}` : ""}`}>{work.status}</span>
                  <h3>{work.name}</h3>
                  <p>{work.summary}</p>
                  <span className={styles.more}>{work.action} →</span>
                </Link>
              </li>
            ))}
            <li>
              <Link prefetch={false} href="/blog" className={`${styles.work} ${styles.next}`}>
                <span className={styles.status}>{tx("In the workshop", "만드는 중")}</span>
                <h3>{tx("The next thing on the shelf", "다음 진열품")}</h3>
                <p>{tx("New things show up on the blog first, while they are being made.", "새로 만드는 것은 만드는 과정부터 블로그에 먼저 올라와요.")}</p>
                <span className={styles.more}>{tx("Read the blog", "글 읽기")} →</span>
              </Link>
            </li>
          </ul>
        </section>

        <section className={`${styles.inner} ${styles.section}`} aria-labelledby="latest-title">
          <h2 id="latest-title">{tx("Latest writing", "최신 글")}</h2>
          <ul className={styles.posts}>
            {latest.map((post) => (
              <li key={post.slug}>
                <Link prefetch={false} href={`/blog/${post.slug}`} className={styles.post}>
                  <span className={styles.postMeta}><time dateTime={post.published}>{post.published}</time> · <span lang="en">{post.tag}</span></span>
                  <strong lang="en">{post.short}</strong>
                </Link>
              </li>
            ))}
          </ul>
          <Link prefetch={false} className={styles.allPosts} href="/blog">{tx("All posts", "글 전체 보기")} →</Link>
        </section>

        <section className={`${styles.inner} ${styles.section} ${styles.together}`} aria-labelledby="together-title">
          <h2 id="together-title">{tx("Build something together", "함께 만들기")}</h2>
          <p>
            {tx(
              "Everything here I planned, built and run myself. If you want something similar for your team, tell me about it.",
              "여기 있는 것들은 기획부터 개발, 운영까지 직접 만들었어요. 비슷한 걸 만들고 싶다면 이야기해 주세요.",
            )}
          </p>
          <a className={styles.primary} href={`mailto:${CONTACT_EMAIL}`}>{tx("Send an email", "메일 보내기")}</a>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.inner} ${styles.footerInner}`}>
          <span>© {new Date().getFullYear()} TagWorks</span>
          <nav className={styles.footerLinks} aria-label={tx("Footer", "하단 메뉴")}>
            <Link prefetch={false} href="/hosting">TagWorks Hosting</Link>
            <Link prefetch={false} href="/notes">TagWorks Notes</Link>
            <Link prefetch={false} href="/blog">{tx("Blog", "블로그")}</Link>
          </nav>
          <LanguageSwitcher locale={locale} />
        </div>
      </footer>
    </div>
  );
}
