// The notes app installs as its own app: its own id, scope and start URL, so
// it never merges with the main site's manifest (app/manifest.ts) on a device.
export const dynamic = "force-static";

const manifest = {
  id: "/notes",
  name: "TagWorks Notes",
  short_name: "Notes",
  description: "Notes and schedule in one place. Tags that know dates.",
  start_url: "/notes",
  scope: "/notes",
  display: "standalone",
  background_color: "#ffffff",
  theme_color: "#2563eb",
  icons: [
    { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};

export function GET() {
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
