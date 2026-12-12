// Server-only reads for public notes (/n/<slug>) and /search.
import { getDatabase } from "@/lib/database";
import { getPublisherUrl } from "@/lib/env";
import { PUBLIC_SLUG_PATTERN } from "@/lib/notes/public";
import { publicationUrls } from "@/lib/publication-url";

/** /search shows the newest this many of each kind. */
export const SEARCH_LIMIT = 10;
export const SEARCH_TERM_MAX = 100;

export interface PublicNote { slug: string; body: string; tags: string[]; publishedAt: string; updatedAt: string }
export interface PublicNoteHit { slug: string; body: string; tags: string[]; publishedAt: string }
export interface PublicPageHit { title: string; description: string | null; url: string; publishedAt: string | null }

const iso = (value: Date | null) => (value ? new Date(value).toISOString() : null);

export async function getPublicNote(slug: string): Promise<PublicNote | null> {
  if (!PUBLIC_SLUG_PATTERN.test(slug)) return null;
  const [row] = await getDatabase()<{ slug: string; body: string; tags: string[]; published_at: Date; updated_at: Date }[]>`
    select slug, body, tags, published_at, updated_at from public.get_public_note(${slug})`;
  return row ? { slug: row.slug, body: row.body, tags: row.tags, publishedAt: iso(row.published_at)!, updatedAt: iso(row.updated_at)! } : null;
}

/** Public notes whose tags match (and, with includeBody, whose text matches), newest first. */
export async function searchPublicNotes(term: string, includeBody: boolean): Promise<PublicNoteHit[]> {
  const rows = await getDatabase()<{ slug: string; body: string; tags: string[]; published_at: Date }[]>`
    select slug, body, tags, published_at from public.search_public_notes(${term.slice(0, SEARCH_TERM_MAX)}, ${includeBody}, ${SEARCH_LIMIT})`;
  return rows.map((row) => ({ slug: row.slug, body: row.body, tags: row.tags, publishedAt: iso(row.published_at)! }));
}

/** Published Hosting pages whose title or description match, newest first. */
export async function searchPublicPages(term: string): Promise<PublicPageHit[]> {
  const rows = await getDatabase()<{ slug: string; title: string; description: string | null; published_at: Date | null; username: string | null }[]>`
    select slug, title, description, published_at, username from public.search_public_pages(${term.slice(0, SEARCH_TERM_MAX)}, ${SEARCH_LIMIT})`;
  const publisherUrl = getPublisherUrl();
  return rows.map((row) => ({
    title: row.title,
    description: row.description,
    url: publicationUrls(row.slug, publisherUrl, process.env.TAGWORKS_PUBLISHING_DOMAIN, row.username ?? undefined).publicUrl,
    publishedAt: iso(row.published_at),
  }));
}
