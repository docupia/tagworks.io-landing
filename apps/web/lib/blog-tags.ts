// Blog tags, powered by the same tag engine as the notes app (lib/tags).
//
// Each post's topic tags are plain tags; its published date is a date tag.
// /blog?q=… accepts the engine's query syntax, so the blog doubles as a live
// demo of it:
//   #claude #"chat assistants"     both tags
//   #claude|#chatgpt               … or: claude|chatgpt
//   -#"app builders"               exclude a tag
//   2026-11                        published in November 2026
//   "qr code"                      text in the title or summary

import { BLOG_POSTS, type BlogPost } from "./blog-posts";
import { classifyTag, dateTag, searchNotes, tagQueryToken, todayIn, type PlainTag } from "./tags";

export { hasQueryToken, toggleQueryToken } from "./tags";

export const MAX_BLOG_QUERY_LENGTH = 200;

export type BlogTag = { key: string; label: string; token: string; count: number };
export type BlogMonth = { month: string; token: string; count: number };

/** A post's topic tags as the engine reads them. */
export function postTopicTags(post: BlogPost): PlainTag[] {
  return post.tags.flatMap((label) => {
    // The leading "#" keeps a label literal: it is never read as a natural-language date.
    const tag = classifyTag(`#${label}`, { today: post.published });
    return tag?.kind === "plain" ? [tag] : [];
  });
}

/** Every tag key of a post: its topics plus its published date. */
export function postTagKeys(post: BlogPost): string[] {
  return [...postTopicTags(post).map((tag) => tag.key), dateTag(post.published).key];
}

/** Topic tags across posts, most used first. */
export function blogTags(posts: readonly BlogPost[] = BLOG_POSTS): BlogTag[] {
  const byKey = new Map<string, BlogTag>();
  for (const post of posts) {
    for (const tag of postTopicTags(post)) {
      const entry = byKey.get(tag.key) ?? { key: tag.key, label: tag.label, token: tagQueryToken(tag.key), count: 0 };
      entry.count += 1;
      byKey.set(tag.key, entry);
    }
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "en"));
}

/** Months with posts, newest first. The token is a date-range query term. */
export function blogMonths(posts: readonly BlogPost[] = BLOG_POSTS): BlogMonth[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    const month = post.published.slice(0, 7);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([month, count]) => ({ month, token: month, count }));
}

/** Reads ?q= from the URL: first value only, spaces collapsed, length capped. */
export function normalizeBlogQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_BLOG_QUERY_LENGTH);
}

export function blogFilterHref(query: string): string {
  return query ? `/blog?q=${encodeURIComponent(query)}` : "/blog";
}

export function filterBlogPosts(query: string, posts: readonly BlogPost[] = BLOG_POSTS, now: Date = new Date()): BlogPost[] {
  const notes = posts.map((post) => ({
    post,
    body: [post.title, post.short, post.card, post.description].join(" "),
    tags: postTagKeys(post),
  }));
  return searchNotes(notes, normalizeBlogQuery(query), { today: todayIn("UTC", now) }).map((note) => note.post);
}

/** Other posts, most shared topic tags first; ties keep the order that starts after this post. */
export function relatedByTags(post: BlogPost, count = 3, posts: readonly BlogPost[] = BLOG_POSTS): BlogPost[] {
  const index = posts.findIndex((item) => item.slug === post.slug);
  const others = [...posts.slice(index + 1), ...posts.slice(0, Math.max(index, 0))].filter((item) => item.slug !== post.slug);
  const mine = new Set(postTopicTags(post).map((tag) => tag.key));
  const shared = (item: BlogPost) => postTopicTags(item).filter((tag) => mine.has(tag.key)).length;
  return others
    .map((item, order) => ({ item, order, score: shared(item) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, count)
    .map(({ item }) => item);
}
