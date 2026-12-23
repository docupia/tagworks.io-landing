import assert from "node:assert/strict";
import test from "node:test";
import { routeProgressSkipped, skipRouteProgress, startsNavigation, type LinkClick } from "../lib/route-progress";

const here = "https://tagworks.io/blog?q=notes#top";
const click = (over: Partial<LinkClick>): LinkClick => ({
  href: "https://tagworks.io/labs", target: "", download: false, button: 0, modified: false, defaultPrevented: false, ...over,
});

test("a plain click on a link to another page shows the loading bar", () => {
  assert.equal(startsNavigation(click({}), here), true);
  assert.equal(startsNavigation(click({ href: "https://tagworks.io/blog?q=apps" }), here), true, "another query is another page");
  assert.equal(startsNavigation(click({ href: "https://example.com/" }), here), true, "leaving the site loads too");
  assert.equal(startsNavigation(click({ target: "_self" }), here), true);
});

test("clicks that don't load a page here show nothing", () => {
  assert.equal(startsNavigation(click({ href: null }), here), false);
  assert.equal(startsNavigation(click({ href: "https://tagworks.io/blog?q=notes#faq" }), here), false, "same page, another anchor");
  assert.equal(startsNavigation(click({ target: "_blank" }), here), false);
  assert.equal(startsNavigation(click({ modified: true }), here), false);
  assert.equal(startsNavigation(click({ button: 1 }), here), false);
  assert.equal(startsNavigation(click({ download: true }), here), false);
  assert.equal(startsNavigation(click({ defaultPrevented: true }), here), false);
  assert.equal(startsNavigation(click({ href: "mailto:info@tagworks.io" }), here), false);
  assert.equal(startsNavigation(click({ href: "tel:+601234" }), here), false);
});

test("a handler can keep the bar hidden for its click", () => {
  const event = new Event("click");
  assert.equal(routeProgressSkipped(event), false);
  skipRouteProgress({ nativeEvent: event });
  assert.equal(routeProgressSkipped(event), true);
});
