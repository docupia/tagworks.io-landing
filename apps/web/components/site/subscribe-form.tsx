import { subscribe } from "@/app/subscribe/actions";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import { text, type Locale } from "@/lib/i18n";
import type { NewsletterSource } from "@/lib/newsletter";
import home from "@/app/brand-home.module.css";
import styles from "./subscribe-form.module.css";

/** E-mail subscription form (double opt-in). Results show on /subscribe. */
export function SubscribeForm({ locale, source, email }: { locale: Locale; source: NewsletterSource; email?: string }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <form className={styles.form} action={subscribe}>
      <div className={styles.row}>
        <label className={styles.visuallyHidden} htmlFor={`subscribe-email-${source}`}>{tx("Email", "이메일")}</label>
        <input id={`subscribe-email-${source}`} name="email" type="email" autoComplete="email" required maxLength={254}
          placeholder="you@example.com" defaultValue={email ?? ""} />
        <input type="hidden" name="source" value={source} />
        <AuthSubmitButton className={home.primary} pendingLabel={tx("Sending…", "보내는 중…")}>{tx("Subscribe", "구독하기")}</AuthSubmitButton>
      </div>
      <label className={styles.honeypot} aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <p className={styles.note}>
        {tx(
          "I use your email only to send new posts and works. You will get a confirmation email first, and every email has an unsubscribe link.",
          "이메일은 새 글과 작품 소식을 보내는 데만 써요. 먼저 확인 메일이 가고, 모든 메일에 구독 취소 링크가 있어요.",
        )}
      </p>
    </form>
  );
}

/** A boxed subscription block for the end of blog pages. */
export function SubscribeBox({ locale, source }: { locale: Locale; source: NewsletterSource }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <section className={styles.box} aria-labelledby={`subscribe-box-${source}`}>
      <h2 id={`subscribe-box-${source}`}>{tx("Get new posts by email", "새 글을 메일로 받기")}</h2>
      <p>{tx("An email when new posts and works go up. Not often, and never anything else.", "새 글과 작품이 올라올 때만 메일을 보내요. 자주 보내지 않고, 다른 내용은 보내지 않아요.")}</p>
      <SubscribeForm locale={locale} source={source} />
    </section>
  );
}
