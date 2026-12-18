/**
 * Weather for /webdesign/0003: where the visitor is (from Vercel's IP location headers,
 * never asked or stored) and what the sky is doing there (Open-Meteo, no key needed).
 * Pure helpers here; the route is app/api/webdesign/weather/route.ts.
 */
export const WEATHER_CONDITIONS = ["clear", "partly", "cloudy", "fog", "rain", "snow", "storm"] as const;
export type WeatherCondition = (typeof WEATHER_CONDITIONS)[number];

export type SkyWeather = {
  city: string;
  condition: WeatherCondition;
  /** 0…1: how hard it rains or snows. */
  intensity: number;
  /** 0…100 */
  cloudCover: number;
  windKmh: number;
  isDay: boolean;
  temperature: number | null;
  /** "open-meteo" for real weather, "fallback" when it couldn't be fetched, "query" for ?weather= */
  source: "open-meteo" | "fallback" | "query";
};

/** Used when the location headers are missing (local development) — and as the default city. */
export const DEFAULT_PLACE = { city: "Seoul", latitude: 37.57, longitude: 126.98 };
/** How often an open page asks again. */
export const WEATHER_REFRESH_MS = 60 * 60 * 1000;

export const FALLBACK_WEATHER: SkyWeather = {
  city: DEFAULT_PLACE.city, condition: "clear", intensity: 0, cloudCover: 20, windKmh: 8, isDay: true, temperature: null, source: "fallback",
};

/** City and coordinates from Vercel's x-vercel-ip-* headers, rounded to ~10 km. */
export function placeFromHeaders(headers: Headers) {
  const latitude = Number(headers.get("x-vercel-ip-latitude"));
  const longitude = Number(headers.get("x-vercel-ip-longitude"));
  const rawCity = headers.get("x-vercel-ip-city");
  if (!headers.get("x-vercel-ip-latitude") || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return DEFAULT_PLACE;
  let city = rawCity ?? "";
  try {
    city = decodeURIComponent(city);
  } catch {
    // keep as is
  }
  return {
    city: city.trim().slice(0, 60) || headers.get("x-vercel-ip-country") || DEFAULT_PLACE.city,
    latitude: Math.round(latitude * 10) / 10,
    longitude: Math.round(longitude * 10) / 10,
  };
}

/** WMO weather code (Open-Meteo `weather_code`) → sky and how hard it falls. */
export function conditionFromCode(code: number): { condition: WeatherCondition; intensity: number } {
  if (code === 0 || code === 1) return { condition: "clear", intensity: 0 };
  if (code === 2) return { condition: "partly", intensity: 0 };
  if (code === 3) return { condition: "cloudy", intensity: 0 };
  if (code === 45 || code === 48) return { condition: "fog", intensity: 0 };
  if (code >= 51 && code <= 57) return { condition: "rain", intensity: 0.35 }; // drizzle
  if (code === 61 || code === 66 || code === 80) return { condition: "rain", intensity: 0.5 };
  if (code === 63 || code === 81) return { condition: "rain", intensity: 0.75 };
  if (code === 65 || code === 67 || code === 82) return { condition: "rain", intensity: 1 };
  if (code === 71 || code === 77 || code === 85) return { condition: "snow", intensity: 0.45 };
  if (code === 73) return { condition: "snow", intensity: 0.7 };
  if (code === 75 || code === 86) return { condition: "snow", intensity: 1 };
  if (code >= 95) return { condition: "storm", intensity: 1 };
  return { condition: "cloudy", intensity: 0 };
}

export function openMeteoUrl(latitude: number, longitude: number) {
  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,weather_code,cloud_cover,wind_speed_10m,is_day",
    wind_speed_unit: "kmh",
    timezone: "auto",
  });
  return `https://api.open-meteo.com/v1/forecast?${query}`;
}

/** Open-Meteo's answer → SkyWeather (null if it doesn't look like one). */
export function weatherFromOpenMeteo(body: unknown, city: string): SkyWeather | null {
  const current = (body as { current?: Record<string, unknown> } | null)?.current;
  if (!current || typeof current.weather_code !== "number") return null;
  const { condition, intensity } = conditionFromCode(current.weather_code);
  const number = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
  return {
    city,
    condition,
    intensity,
    cloudCover: Math.min(100, Math.max(0, number(current.cloud_cover, condition === "clear" ? 10 : 80))),
    windKmh: Math.min(150, Math.max(0, number(current.wind_speed_10m, 5))),
    isDay: current.is_day !== 0,
    temperature: typeof current.temperature_2m === "number" ? Math.round(current.temperature_2m) : null,
    source: "open-meteo",
  };
}

/** `?weather=rain&wind=40&city=Busan&night=1`: any sky on demand (for testing and recording). */
export function weatherFromQuery(query: URLSearchParams): SkyWeather | null {
  const condition = query.get("weather");
  if (!condition || !(WEATHER_CONDITIONS as readonly string[]).includes(condition)) return null;
  const wind = Number(query.get("wind"));
  const typed = condition as WeatherCondition;
  return {
    city: (query.get("city") ?? "").trim().slice(0, 60) || DEFAULT_PLACE.city,
    condition: typed,
    intensity: typed === "rain" || typed === "snow" || typed === "storm" ? 0.8 : 0,
    cloudCover: { clear: 10, partly: 45, cloudy: 90, fog: 100, rain: 95, snow: 90, storm: 100 }[typed],
    windKmh: Number.isFinite(wind) && wind >= 0 ? Math.min(150, wind) : 12,
    isDay: query.get("night") !== "1",
    temperature: null,
    source: "query",
  };
}
