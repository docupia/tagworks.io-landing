import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // tagworks.io hosts accounts and billing, so no other site may frame it
  // (clickjacking). User HTML is only ever shown on the publisher domain or
  // inside a sandbox="" preview iframe, never as a tagworks.io document.
  // Step 3 of the personal-brand plan: the HTML hosting service lives under
  // /hosting/. Old screen addresses (bookmarks, e-mails, search results) keep
  // working through permanent redirects; query strings are carried over.
  // /api/*, /auth/*, /login and /signup did not move, so nothing registered
  // with PayPal, Supabase or Google changes.
  async redirects() {
    return [
      { source: "/pricing", destination: "/hosting/pricing", permanent: true },
      { source: "/login", destination: "/account/login", permanent: true },
      { source: "/signup", destination: "/account/signup", permanent: true },
      { source: "/dashboard/profile", destination: "/hosting?settings=1", permanent: true },
      { source: "/hosting/dashboard/profile", destination: "/hosting?settings=1", permanent: true },
      { source: "/dashboard", destination: "/hosting/dashboard", permanent: true },
      { source: "/dashboard/:path*", destination: "/hosting/dashboard/:path*", permanent: true },
      { source: "/pages/:path*", destination: "/hosting/pages/:path*", permanent: true },
      { source: "/billing", destination: "/hosting/billing", permanent: true },
      { source: "/affiliates", destination: "/hosting/affiliates", permanent: true },
      { source: "/contact", destination: "/hosting/contact", permanent: true },
      // Hosting's "My pages" is /hosting itself since 2026-12-10 (query such as ?notice= is kept).
      { source: "/hosting/dashboard", destination: "/hosting", permanent: true },
      // "Works" became "Labs" (2026-12-10).
      { source: "/works", destination: "/labs", permanent: true },
      { source: "/works/:path*", destination: "/labs/:path*", permanent: true },
    ];
  },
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
        // Web Design Lab samples may be framed by this site itself (0013's billboard menu),
        // and only by it. Later rules override the same header keys from the rule above.
        source: "/webdesign/:id/embed",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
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
