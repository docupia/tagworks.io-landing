"use client";

import { useEffect, useState } from "react";
import { normalizeLocale, text, type Locale } from "@/lib/i18n";

// Shown when a page fails on the server. Client component (Next requires it), so the
// language comes from <html lang>, set by the root layout.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [locale, setLocale] = useState<Locale>("en");
  useEffect(() => setLocale(normalizeLocale(document.documentElement.lang)), []);
  const tx = (english: string, korean: string) => text(locale, english, korean);
  return (
    <main style={{ width: "min(640px, calc(100% - 40px))", margin: "0 auto", padding: "96px 0" }}>
      <p style={{ margin: 0, color: "var(--tw-accent-dark)", fontWeight: 700 }}>TagWorks</p>
      <h1 style={{ margin: "12px 0", fontSize: "1.8rem" }}>{tx("This page couldn't load.", "페이지를 불러오지 못했어요.")}</h1>
      <p style={{ color: "var(--tw-text)", lineHeight: 1.7 }}>
        {tx("Please try again in a moment. If it keeps happening, tell us at info@tagworks.io.", "잠시 후 다시 시도해 주세요. 계속 안 되면 info@tagworks.io로 알려 주세요.")}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 24 }}>
        <button type="button" onClick={reset} style={{ padding: "12px 20px", border: 0, borderRadius: 10, background: "var(--tw-ink)", color: "#fff", font: "inherit", fontWeight: 700, cursor: "pointer" }}>
          {tx("Try again", "다시 시도")}
        </button>
        <a href="/" style={{ padding: "12px 20px", border: "1px solid var(--tw-line-strong)", borderRadius: 10, color: "var(--tw-ink)", fontWeight: 700 }}>
          {tx("TagWorks home", "TagWorks 홈")}
        </a>
      </div>
    </main>
  );
}
