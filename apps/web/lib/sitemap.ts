// tagworks.io/sitemap.xml, built from the site's own data so it follows the URL
// structure: home, Labs and every work, the blog and every published post, and
// the public pages people land on. App screens behind login, redirects, admin
// pages and /search (noindex) are left out.
//
// app/sitemap.xml is a generated file: after adding a work, a post or a public
// page, run `npm run sitemap` (tests/sitemap.test.ts fails until you do).

import { BLOG_POSTS } from "./blog-posts";
import { WEBDESIGNS } from "./webdesign";
import { WORKS } from "./works";

export const SITE_ORIGIN = "https://tagworks.io";

/** When the site's page structure last changed (home, Labs, Hosting outline…). */
export const SITE_UPDATED = "2026-12-18";

export interface SitemapEntry { path: string; lastmod: string }

export function sitemapEntries(): SitemapEntry[] {
  const posts = [...BLOG_POSTS].sort((a, b) => b.updated.localeCompare(a.updated) || a.slug.localeCompare(b.slug));
  const newestPost = posts[0]?.updated ?? SITE_UPDATED;
  const latest = (...dates: string[]) => dates.reduce((a, b) => (a > b ? a : b));

  return [
    { path: "/", lastmod: latest(SITE_UPDATED, newestPost) },
    // Everyday Apps: the apps people can use today (each card opens the app; the apps are noindex or listed below).
    { path: "/everyday-apps", lastmod: SITE_UPDATED },
    // Labs: the list and each work (hosting, notes, bambooecho…). The Notes beta form closed when Notes went live.
    { path: "/labs", lastmod: SITE_UPDATED },
    ...WORKS.map((work) => ({ path: `/labs/${work.slug}`, lastmod: SITE_UPDATED })),
    // Web Design Lab: the list and every numbered experiment (dated by the day it was made).
    { path: "/webdesign", lastmod: latest(...WEBDESIGNS.map((item) => item.made)) },
    ...WEBDESIGNS.map((item) => ({ path: `/webdesign/${item.id}`, lastmod: item.made })),
    // Hosting opens without logging in. (/notes is noindex, so it is not listed.)
    { path: "/hosting", lastmod: SITE_UPDATED },
    { path: "/bambooecho", lastmod: SITE_UPDATED },
    // Blog
    { path: "/blog", lastmod: newestPost },
    ...posts.map((post) => ({ path: `/blog/${post.slug}`, lastmod: post.updated })),
    // Working with me and staying in touch
    { path: "/consulting", lastmod: SITE_UPDATED },
    { path: "/hosting/contact", lastmod: SITE_UPDATED },
    { path: "/subscribe", lastmod: SITE_UPDATED },
  ];
}

export function renderSitemap(entries = sitemapEntries()): string {
  const urls = entries.map((entry) =>
    `  <url>\n    <loc>${SITE_ORIGIN}${entry.path}</loc>\n    <lastmod>${entry.lastmod}</lastmod>\n  </url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
