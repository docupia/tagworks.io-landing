import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ALL_BLOG_POSTS, BLOG_POSTS, CHATGPT_GUIDE_EXAMPLE_URL, postKind, postWork } from "../lib/blog-posts";
import { getWork } from "../lib/works";
import { PILLAR_TAG_KEYS, PILLARS, pillarToken, postPillars, tagKey } from "../lib/blog-pillars";
import { blogPostJsonLd, jsonLd, relatedPosts } from "../lib/blog";
import {
  blogFilterHref, blogMonths, blogTags, filterBlogPosts, MAX_BLOG_QUERY_LENGTH, normalizeBlogQuery, postTagKeys, postTopicTags,
} from "../lib/blog-tags";

const sitemap = readFileSync(join(__dirname, "..", "app", "sitemap.xml"), "utf8");

test("blog posts have unique, URL-safe slugs and complete metadata", () => {
  const slugs = ALL_BLOG_POSTS.map((post) => post.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const post of ALL_BLOG_POSTS) {
    assert.match(post.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    for (const field of [post.title, post.description, post.h1, post.lead, post.short, post.card, post.tag, post.body]) {
      assert.ok(field.trim().length > 0, `${post.slug} has an empty field`);
    }
    assert.ok(post.description.length <= 170, `${post.slug} description is too long for search results`);
    assert.doesNotMatch(post.body, /<script|on\w+=/i, `${post.slug} body must stay plain HTML`);
  }
});

test("sitemap.xml lists the blog and every published post, never a draft", () => {
  assert.ok(sitemap.includes("<loc>https://tagworks.io/blog</loc>"));
  for (const post of ALL_BLOG_POSTS) {
    const listed = sitemap.includes(`<loc>https://tagworks.io/blog/${post.slug}</loc>`);
    if (post.draft) assert.ok(!listed, `${post.slug} is a draft but is in sitemap.xml`);
    else assert.ok(listed, `${post.slug} is missing from sitemap.xml`);
  }
});

test("drafts stay out of the public list; published posts have nothing left to fill in", () => {
  assert.ok(BLOG_POSTS.every((post) => !post.draft));
  assert.equal(BLOG_POSTS.length, ALL_BLOG_POSTS.filter((post) => !post.draft).length);
  for (const post of BLOG_POSTS) {
    assert.ok(![post.title, post.description, post.lead, post.card, post.body].some((field) => field.includes("✍️")), `${post.slug} still has a ✍️ placeholder`);
  }
});

test("every post has a pillar tag, and pillar tags read as plain tags", () => {
  for (const post of ALL_BLOG_POSTS) {
    assert.ok(postPillars(post).length >= 1, `${post.slug} needs one of #만들기 #생각 #취향 #효율화`);
  }
  for (const pillar of PILLARS) {
    for (const label of pillar.tags) assert.ok(tagKey(label), label);
  }
  // The four pillar chips are distinct queries.
  assert.equal(new Set(PILLARS.map(pillarToken)).size, 4);
});

test("story posts belong to a work", () => {
  for (const post of ALL_BLOG_POSTS.filter((item) => postKind(item) === "story")) {
    const work = postWork(post);
    assert.ok(work && getWork(work), `${post.slug} needs a work`);
  }
});

test("related guides never include the current post", () => {
  for (const post of BLOG_POSTS) {
    const related = relatedPosts(post);
    assert.equal(related.length, Math.min(3, BLOG_POSTS.length - 1));
    assert.ok(related.every((item) => item.slug !== post.slug));
  }
});

test("JSON-LD is safe to embed in a script tag", () => {
  const serialized = jsonLd(blogPostJsonLd({ ...BLOG_POSTS[0], faq: [["</script><b>", "x"]] }));
  assert.doesNotMatch(serialized, /<\/script/i);
});

test("every hosting guide links to the hosting landing early in the body", () => {
  for (const post of BLOG_POSTS.filter((item) => postKind(item) === "guide" && postWork(item) === "hosting")) {
    const firstHeading = post.body.indexOf("<h2");
    const homeLink = post.body.search(/<a href="\/labs\/hosting">[^<]*TagWorks[^<]*<\/a>/);
    assert.ok(homeLink >= 0 && homeLink < firstHeading, `${post.slug} needs a keyword link to /labs/hosting before its first heading`);
  }
});

test("FAQPage JSON-LD covers every visible FAQ item", () => {
  for (const post of BLOG_POSTS.filter((item) => postKind(item) === "guide")) {
    assert.ok(post.faq.length >= 3, `${post.slug} should have at least 3 FAQ items`);
    const faqPage = (blogPostJsonLd(post) as { "@type": string; mainEntity?: { name: string; acceptedAnswer: { text: string } }[] }[])
      .find((item) => item["@type"] === "FAQPage");
    assert.ok(faqPage?.mainEntity, `${post.slug} is missing FAQPage`);
    assert.deepEqual(faqPage.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), post.faq);
  }
});

test("the ChatGPT guide links to a published example only when its URL is set", () => {
  const post = BLOG_POSTS.find((item) => item.slug === "host-chatgpt-html");
  assert.ok(post);
  if (CHATGPT_GUIDE_EXAMPLE_URL) {
    assert.match(CHATGPT_GUIDE_EXAMPLE_URL, /^https:\/\//, "example URL must be an https:// link");
    assert.ok(post.body.includes(`href="${CHATGPT_GUIDE_EXAMPLE_URL}"`), "guide must link to the example");
  } else {
    assert.doesNotMatch(post.body, /View a published example/, "no example link while the URL is empty");
  }
});

test("every post has topic tags the engine reads as plain tags", () => {
  for (const post of ALL_BLOG_POSTS) {
    assert.ok(post.tags.length >= 1, `${post.slug} needs at least one tag`);
    const topics = postTopicTags(post);
    assert.equal(topics.length, post.tags.length, `${post.slug} has a tag the engine did not read as a plain tag`);
    assert.equal(new Set(topics.map((tag) => tag.key)).size, topics.length, `${post.slug} repeats a tag`);
    assert.match(post.published, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(postTagKeys(post).includes(post.published), `${post.slug} published date is not a date tag`);
  }
});

test("blog tag filters use the tag engine's query syntax", () => {
  const slugs = (query: string) => filterBlogPosts(query, BLOG_POSTS, new Date("2026-12-09T00:00:00Z")).map((post) => post.slug);
  assert.deepEqual(slugs("#claude"), ["publish-claude-artifacts"]);
  assert.deepEqual(slugs("#\"claude code\""), ["publish-html-from-claude-code-and-cursor"]);
  assert.deepEqual(slugs("#\"chat assistants\" -#gemini"), ["publish-claude-artifacts", "host-chatgpt-html"]);
  assert.deepEqual(slugs("claude|v0"), ["publish-claude-artifacts", "lovable-v0-page-to-link"]);
  assert.equal(slugs("2026-11").length, BLOG_POSTS.filter((post) => post.published.startsWith("2026-11")).length);
  assert.equal(slugs("이번달").length, BLOG_POSTS.filter((post) => post.published.startsWith("2026-12")).length);
  assert.deepEqual(slugs("#nothing-like-this"), []);
  assert.equal(slugs("").length, BLOG_POSTS.length);
});

test("every tag and month chip selects at least one post", () => {
  for (const chip of [...blogTags(), ...blogMonths()]) {
    assert.equal(filterBlogPosts(chip.token).length, chip.count, chip.token);
  }
  const chatAssistants = blogTags().find((tag) => tag.key === "chat assistants");
  assert.equal(chatAssistants?.token, "#\"chat assistants\"");
  const counts = blogTags().map((tag) => tag.count);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a)); // most used first
  assert.equal(blogTags().filter((tag) => !PILLAR_TAG_KEYS.has(tag.key))[0].key, "ai와일하기");
});

test("blog query from the URL is normalized and capped", () => {
  assert.equal(normalizeBlogQuery(undefined), "");
  assert.equal(normalizeBlogQuery(["  #claude   #v0 ", "ignored"]), "#claude #v0");
  assert.equal(normalizeBlogQuery("x".repeat(500)).length, MAX_BLOG_QUERY_LENGTH);
  assert.equal(blogFilterHref(""), "/blog");
  assert.equal(blogFilterHref("#\"claude code\""), "/blog?q=%23%22claude%20code%22");
});

test("related guides prefer shared tags", () => {
  const claude = BLOG_POSTS.find((post) => post.slug === "publish-claude-artifacts");
  assert.ok(claude);
  const related = relatedPosts(claude).map((post) => post.slug);
  assert.deepEqual(related.slice(0, 2).sort(), ["host-chatgpt-html", "share-gemini-canvas-page"]);
});

test("BlogPosting JSON-LD lists the topic tags as keywords", () => {
  const posting = (blogPostJsonLd(BLOG_POSTS[0]) as { "@type": string; keywords?: string }[]).find((item) => item["@type"] === "BlogPosting");
  assert.equal(posting?.keywords, BLOG_POSTS[0].tags.join(", "));
});

test("blog lists are newest first, later-added first on the same day", async () => {
  const { newestFirst } = await import("../lib/blog-posts");
  const list = newestFirst(BLOG_POSTS);
  for (let index = 1; index < list.length; index += 1) assert.ok(list[index - 1].published >= list[index].published);
  const sameDay = list.filter((post) => post.published === "2026-11-27").map((post) => post.slug);
  const added = BLOG_POSTS.filter((post) => post.published === "2026-11-27").map((post) => post.slug).reverse();
  assert.deepEqual(sameDay, added);
});
