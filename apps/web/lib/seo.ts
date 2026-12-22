// Search and link-preview metadata shared by every public page.

export const SITE_ORIGIN = "https://tagworks.io";

/**
 * Link-preview picture (1200×630). A page that sets its own `openGraph` replaces the
 * root layout's one entirely, so each page has to pass `images: OG_IMAGES` itself
 * (tests/seo.test.ts checks this).
 */
export const OG_IMAGES = [{ url: `${SITE_ORIGIN}/brand/og-image.png`, width: 1200, height: 630, alt: "TagWorks" }];

/**
 * A meta description short enough for a search result: whole sentences while they fit,
 * otherwise cut at a word. The page itself still shows the full text.
 */
export function metaDescription(value: string, max = 160): string {
  const textValue = value.replace(/\s+/g, " ").trim();
  if (textValue.length <= max) return textValue;
  let kept = "";
  for (const sentence of textValue.split(/(?<=[.!?。！？])\s*/u)) {
    const next = kept ? `${kept} ${sentence}` : sentence;
    if (next.length > max) break;
    kept = next;
  }
  if (kept.length >= 50) return kept;
  const cut = textValue.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:·]+$/u, "")}…`;
}

export const ORGANIZATION = {
  "@type": "Organization",
  "@id": `${SITE_ORIGIN}/#organization`,
  name: "TagWorks",
  url: `${SITE_ORIGIN}/`,
  logo: `${SITE_ORIGIN}/brand/icon-512.png`,
};

/** Home page: the site's name (people also search for "tag works") and who runs it. */
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        name: "TagWorks",
        alternateName: ["Tag Works", "tagworks.io"],
        url: `${SITE_ORIGIN}/`,
        publisher: { "@id": ORGANIZATION["@id"] },
      },
      ORGANIZATION,
    ],
  };
}

/** Breadcrumb trail after Home, matching the one PageHeader shows. */
export function breadcrumbJsonLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((item, index) => ({
      "@type": "ListItem", position: index + 1, name: item.name, item: `${SITE_ORIGIN}${item.path}`,
    })),
  };
}
