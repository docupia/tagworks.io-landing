"use client";

import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, LOCALE_LABELS, LOCALES, text, type Locale } from "@/lib/i18n";

/**
 * Language picker (a native select, so the option list stays the device's own).
 * variant="header": the select sits invisibly over a label that shows the language
 * name on wide screens and its code ("DE") on phones, so the header always fits.
 */
export function LanguageSwitcher({ locale, variant }: { locale: Locale; variant?: "header" }) {
  const router = useRouter();

  function select(nextLocale: Locale) {
    if (nextLocale === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <label className={variant === "header" ? "language-switcher language-switcher-header" : "language-switcher"}>
      <span className="sr-only">{text(locale, "Select language", "언어 선택")}</span>
      {variant === "header" ? (
        <span className="language-switcher-face" aria-hidden="true">
          <span className="language-switcher-name">{LOCALE_LABELS[locale]}</span>
          <span className="language-switcher-code">{locale.toUpperCase()}</span>
        </span>
      ) : null}
      <select value={locale} onChange={(event) => select(event.target.value as Locale)}>
        {LOCALES.map((option) => (
          <option value={option} key={option}>{LOCALE_LABELS[option]}</option>
        ))}
      </select>
    </label>
  );
}
