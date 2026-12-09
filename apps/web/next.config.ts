import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // tagworks.io hosts accounts and billing, so no other site may frame it
  // (clickjacking). User HTML is only ever shown on the publisher domain or
  // inside a sandbox="" preview iframe, never as a tagworks.io document.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Notes PWA worker: always revalidated, and allowed to control /notes itself
        // (a worker in /notes/ may otherwise only control /notes/...).
        source: "/notes/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/notes" },
        ],
      },
    ];
  },
};

export default nextConfig;
