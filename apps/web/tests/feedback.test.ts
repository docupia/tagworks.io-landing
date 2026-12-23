import assert from "node:assert/strict";
import test from "node:test";
import { ALL_BLOG_POSTS, BLOG_POSTS } from "../lib/blog-posts";
import {
  carriedDestination, destinationForFlow, destinationWithChoice, googleFlowName, isAllowedDestination, loginPathFor, signupPathFor,
} from "../lib/auth-destinations";
import { cleanComment, COMMENT_MAX, commentLimit, COMMENTS_MAX, parseFeedbackAction } from "../lib/feedback";
import { isFeedbackPage } from "../lib/feedback-pages";
import { WEBDESIGNS } from "../lib/webdesign";
import { WORKS } from "../lib/works";

const PAGES = [
  ...WORKS.map((work) => `labs/${work.slug}`),
  ...BLOG_POSTS.map((post) => `blog/${post.slug}`),
  ...WEBDESIGNS.map((item) => `webdesign/${item.id}`),
];

test("every app, post and experiment takes feedback, and logging in returns to its comments", () => {
  for (const page of PAGES) {
    assert.ok(isFeedbackPage(page), page);
    // The same rule as the check constraint in migration 202612230002.
    assert.match(page, /^(labs|blog|webdesign)\/[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(page.length <= 120);
    const path = `/${page}`;
    assert.equal(carriedDestination(path), path);
    assert.equal(loginPathFor(path), `/account/login?next=${encodeURIComponent(path)}`);
    assert.equal(signupPathFor(path), `/account/signup?next=${encodeURIComponent(path)}`);
    assert.ok(isAllowedDestination(path));
    for (const fromSignup of [true, false]) assert.equal(destinationForFlow(googleFlowName(path, fromSignup)), path);
    assert.equal(destinationWithChoice(path, null), `${path}#feedback`);
  }
});

test("unknown pages and drafts take no feedback", () => {
  for (const page of ["", "blog", "blog/nope", "labs/notes/beta", "webdesign/9999", "admin/x", null, 3]) assert.equal(isFeedbackPage(page), false);
  for (const post of ALL_BLOG_POSTS.filter((item) => item.draft)) assert.equal(isFeedbackPage(`blog/${post.slug}`), false);
});

test("a crafted ?next= still can't leave the site or reach other screens", () => {
  for (const next of ["//evil.com", "https://evil.com", "/blog//evil.com", "/blog/../admin", "/blog/a?x=1", "/blog/a#b", "/blog/a\n", "/blog/A", "/admin", "/blog/", "/blog/a/b", "/\\evil.com", `/blog/${"a".repeat(200)}`]) {
    assert.equal(carriedDestination(next), "/hosting", next);
    assert.equal(isAllowedDestination(next), false, next);
    assert.equal(destinationForFlow(`page:${next}`), null, next);
  }
});

test("comments are plain text without invisible tricks", () => {
  assert.equal(cleanComment("  hi\r\nthere\n\n\n\nyou \u202eabc\u0000 "), "hi\nthere\n\nyou abc");
  assert.equal(cleanComment("<b>1 < 2</b>"), "<b>1 < 2</b>", "kept as typed; the page shows it as text");
  assert.equal(cleanComment("👨‍👩‍👧"), "👨‍👩‍👧", "joined emoji survive");
});

test("only valid ratings, comments and deletions pass", () => {
  assert.deepEqual(parseFeedbackAction({ action: "rate", stars: 5 }), { action: "rate", stars: 5 });
  assert.deepEqual(parseFeedbackAction({ action: "rate", stars: null }), { action: "rate", stars: null });
  for (const stars of [0, 6, 2.5, "5", undefined]) assert.equal(parseFeedbackAction({ action: "rate", stars }), null);
  assert.deepEqual(parseFeedbackAction({ action: "comment", body: " hello " }), { action: "comment", body: "hello" });
  assert.ok(parseFeedbackAction({ action: "comment", body: "😀".repeat(COMMENT_MAX) }));
  for (const body of ["", " \n ", "\u200b", "a".repeat(COMMENT_MAX + 1), 5]) assert.equal(parseFeedbackAction({ action: "comment", body }), null);
  assert.equal(parseFeedbackAction({ action: "delete", id: "1; drop table" }), null);
  assert.equal(parseFeedbackAction({ action: "nope" }), null);
  assert.equal(commentLimit("40"), 40);
  assert.equal(commentLimit("99999"), COMMENTS_MAX);
  assert.equal(commentLimit("-1"), 20);
});
