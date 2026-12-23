// Which pages take comments and ratings. Kept apart from lib/feedback.ts so the browser
// doesn't load every blog post just to show a comment box.

import { BLOG_POSTS } from "@/lib/blog-posts";
import { getWebdesign } from "@/lib/webdesign";
import { getWork } from "@/lib/works";

/** A page's title for /admin, or null when it takes no feedback (unknown, or a draft post). */
export function feedbackPageTitle(page: string): string | null {
  const [section, slug, ...rest] = page.split("/");
  if (!slug || rest.length) return null;
  if (section === "labs") return getWork(slug)?.name ?? null;
  if (section === "blog") return BLOG_POSTS.find((post) => post.slug === slug)?.short ?? null;
  if (section === "webdesign") {
    const item = getWebdesign(slug);
    return item ? `${item.id} ${item.title[0]}` : null;
  }
  return null;
}

export const isFeedbackPage = (page: unknown): page is string => typeof page === "string" && feedbackPageTitle(page) !== null;

