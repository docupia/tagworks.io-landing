/**
 * When a click should show the page-loading bar (components/site/route-progress.tsx):
 * a plain left click on a link that leaves this page for another one, in this tab.
 * Pure, so the rules are tested in tests/route-progress.test.ts.
 */
export type LinkClick = {
  /** The link's resolved href (anchor.href), or null if it has none. */
  href: string | null;
  /** The link's target attribute ("" when absent). */
  target: string;
  /** True if the link has a download attribute. */
  download: boolean;
  /** Mouse button (0 = main). */
  button: number;
  /** Ctrl, Cmd, Shift or Alt held (opens elsewhere or saves). */
  modified: boolean;
  /** True if something already handled the click (preventDefault). */
  defaultPrevented: boolean;
};

export function startsNavigation(click: LinkClick, current: string): boolean {
  if (!click.href || click.defaultPrevented || click.button !== 0 || click.modified || click.download) return false;
  if (click.target && click.target !== "_self") return false;
  let next: URL;
  let here: URL;
  try {
    next = new URL(click.href, current);
    here = new URL(current);
  } catch {
    return false;
  }
  if (next.protocol !== "http:" && next.protocol !== "https:") return false; // mailto:, tel:, javascript:
  // Same page, maybe another #anchor: nothing loads.
  if (next.origin === here.origin && next.pathname === here.pathname && next.search === here.search) return false;
  return true;
}

const SKIP = "__tagworksNoRouteProgress";

/**
 * Call from a link's click handler that cancels the navigation for something else
 * (0011 walks to the exhibit first): the loading bar then stays hidden for this click.
 */
export function skipRouteProgress(event: { nativeEvent?: Event } | Event) {
  const native = "nativeEvent" in event && event.nativeEvent ? event.nativeEvent : (event as Event);
  (native as Event & Record<string, boolean>)[SKIP] = true;
}

export function routeProgressSkipped(event: Event) {
  return Boolean((event as Event & Record<string, boolean>)[SKIP]);
}
