"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isCountedSitePath, siteSections } from "@/lib/site-visits";

const sent = new Set<string>();

// Reports the visitor once per page load for the site, and once for each section
// (hosting, blog, labs) they open after that.
export function SiteVisitBeacon() {
  const pathname = usePathname() ?? "/";
  useEffect(() => {
    if (!isCountedSitePath(pathname)) return;
    const fresh = ["site", ...siteSections(pathname)].filter((key) => !sent.has(key));
    if (!fresh.length) return;
    fresh.forEach((key) => sent.add(key));
    fetch("/api/site-visits", {
      method: "POST", keepalive: true, credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname }),
    }).catch(() => {});
  }, [pathname]);
  return null;
}
