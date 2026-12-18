import { FALLBACK_WEATHER, openMeteoUrl, placeFromHeaders, weatherFromOpenMeteo } from "@/lib/webdesign-weather";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/webdesign/weather — the sky over the visitor's city, for /webdesign/0003.
 * The city comes from Vercel's IP location headers; nothing is stored or logged.
 * Open-Meteo answers are cached for 30 minutes per ~10 km square.
 */
export async function GET(request: Request) {
  const place = placeFromHeaders(request.headers);
  let weather = { ...FALLBACK_WEATHER, city: place.city };
  try {
    const response = await fetch(openMeteoUrl(place.latitude, place.longitude), {
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(4000),
    });
    if (response.ok) weather = weatherFromOpenMeteo(await response.json(), place.city) ?? weather;
  } catch {
    // Keep the fallback sky: the page still works, just with sunshine.
  }
  return Response.json(weather, {
    headers: { "Cache-Control": "private, max-age=600", Vary: "x-vercel-ip-city" },
  });
}
