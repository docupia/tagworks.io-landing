"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { routeProgressSkipped, startsNavigation } from "@/lib/route-progress";
import styles from "./route-progress.module.css";

type Phase = "idle" | "loading" | "done";

/**
 * A thin bar along the top of the window while a clicked link loads, on every page.
 * It starts on the click, creeps towards the end while the next page is fetched,
 * and finishes when the address changes (or after a while, so it never hangs).
 */
export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<Phase>("idle");
  const [width, setWidth] = useState(0);
  const timers = useRef<number[]>([]);
  const started = useRef<string | null>(null);

  const clear = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  useEffect(() => {
    const start = () => {
      clear();
      started.current = window.location.href;
      setPhase("loading");
      setWidth(8);
      // Quick at first, then slower and slower towards 90%.
      let value = 8;
      const creep = () => {
        value += (90 - value) * 0.12;
        setWidth(value);
        timers.current.push(window.setTimeout(creep, 220));
      };
      timers.current.push(window.setTimeout(creep, 120));
      // A link that never lands (an error, a blocked download): give up quietly.
      timers.current.push(window.setTimeout(() => {
        clear();
        setPhase("idle");
        setWidth(0);
      }, 15000));
    };

    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (!anchor) return;
      const click = {
        href: anchor.getAttribute("href") === null ? null : anchor.href,
        target: anchor.getAttribute("target") ?? "",
        download: anchor.hasAttribute("download"),
        button: event.button,
        modified: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
        // Next's <Link> cancels the click to load the page itself, so a cancelled click still counts.
        defaultPrevented: false,
      };
      if (!startsNavigation(click, window.location.href)) return;
      // Decide once every handler has run: one may have kept the visitor here (skipRouteProgress).
      window.setTimeout(() => {
        if (!routeProgressSkipped(event)) start();
      }, 0);
    };
    // Back from another site via the browser cache: no bar left over.
    const onPageShow = () => {
      clear();
      setPhase("idle");
      setWidth(0);
    };
    // Capture phase: seen before anything can stop the click from bubbling.
    document.addEventListener("click", onClick, true);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pageshow", onPageShow);
      clear();
    };
  }, []);

  // The new page is here: run to the end, then fade out.
  useEffect(() => {
    if (started.current === null) return;
    started.current = null;
    clear();
    setPhase("done");
    setWidth(100);
    timers.current.push(window.setTimeout(() => {
      setPhase("idle");
      setWidth(0);
    }, 400));
  }, [pathname, searchParams]);

  return (
    <div className={styles.track} data-phase={phase} aria-hidden="true">
      <div className={styles.bar} style={{ transform: `scaleX(${width / 100})` }} />
    </div>
  );
}
