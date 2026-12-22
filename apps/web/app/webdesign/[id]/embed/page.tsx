import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WebdesignSample } from "@/components/webdesign/sample";
import { getLocale } from "@/lib/i18n-server";
import { getWebdesign, WEBDESIGNS } from "@/lib/webdesign";
import styles from "./embed.module.css";

/**
 * Just the sample of an experiment, filling the window: no site header, no text. For
 * showing inside a frame on this site (0013); other sites can't frame it (next.config.ts).
 */
type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return WEBDESIGNS.filter((item) => item.id !== "0013").map((item) => ({ id: item.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = getWebdesign((await params).id);
  return {
    title: item ? { absolute: `${item.id} · TagWorks` } : undefined,
    robots: { index: false, follow: false },
    alternates: item ? { canonical: `https://tagworks.io/webdesign/${item.id}` } : undefined,
  };
}

export default async function WebdesignEmbed({ params }: Props) {
  const item = getWebdesign((await params).id);
  if (!item || item.id === "0013") notFound();
  const locale = await getLocale();
  const kind = item.layout ?? "stage";
  return (
    <>
      {/* The root layout always draws the site header; a sample has none. */}
      <style>{"body > header, body > .skip-link { display: none !important; } html, body { overflow: hidden; }"}</style>
      <main className={`${styles.embed} ${styles[kind]}`}>
        <div className={styles.fit}>
          <WebdesignSample item={item} locale={locale} />
        </div>
      </main>
    </>
  );
}
