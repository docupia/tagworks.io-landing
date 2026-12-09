import { BLOG_POSTS, postLang, type BlogPost } from "./blog-posts";
import { relatedByTags } from "./blog-tags";

export const SITE_URL = "https://tagworks.io";

export const BLOG_INDEX = {
  title: "TagWorks Blog: stories and guides for publishing AI-made pages",
  description:
    "How TagWorks apps get made, plus step-by-step guides for publishing pages from Claude, ChatGPT, Gemini, Cursor, Lovable and v0 as tracked links.",
};

export function blogUrl(slug?: string) {
  return slug ? `${SITE_URL}/blog/${slug}` : `${SITE_URL}/blog`;
}

/**
 * Up to three other guides: those sharing the most topic tags first, then in
 * the order that starts after the current post, so posts link to different guides.
 */
export function relatedPosts(post: BlogPost, count = 3) {
  return relatedByTags(post, count);
}

/** Serializes JSON-LD so it is safe inside a <script> tag. */
export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function blogIndexJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "TagWorks Blog",
    url: blogUrl(),
    blogPost: BLOG_POSTS.map((post) => ({ "@type": "BlogPosting", headline: post.h1, url: blogUrl(post.slug) })),
  };
}

export function blogPostJsonLd(post: BlogPost) {
  const organization = { "@type": "Organization", name: "TagWorks", url: SITE_URL };
  const items: unknown[] = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.h1,
      description: post.description,
      datePublished: post.published,
      dateModified: post.updated,
      inLanguage: postLang(post),
      keywords: post.tags.join(", "),
      mainEntityOfPage: blogUrl(post.slug),
      author: organization,
      publisher: organization,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Blog", item: blogUrl() },
        { "@type": "ListItem", position: 3, name: post.short, item: blogUrl(post.slug) },
      ],
    },
  ];
  if (post.faq.length) {
    items.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: post.faq.map(([question, answer]) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    });
  }
  return items;
}
