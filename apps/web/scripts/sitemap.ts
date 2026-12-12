// npm run sitemap: writes app/sitemap.xml from lib/sitemap.ts.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderSitemap, sitemapEntries } from "../lib/sitemap";

const file = join(__dirname, "..", "app", "sitemap.xml");
writeFileSync(file, renderSitemap());
console.log(`app/sitemap.xml: ${sitemapEntries().length} URLs`);
