"use client";

import { useEffect, useMemo, useState } from "react";
import { text, type Locale } from "@/lib/i18n";
import { FALLBACK_WEATHER, WEATHER_REFRESH_MS, weatherFromQuery, type SkyWeather, type WeatherCondition } from "@/lib/webdesign-weather";

/**
 * The weather where the visitor is (0003, 0006): asked once, then about once an hour while the
 * page stays open, and again when a background tab comes back after an hour.
 * `?weather=rain&wind=40&city=…&night=1` shows any sky without asking.
 * Returns the weather (a sunny fallback until it arrives) and a line for the city tag.
 */
export function useSkyWeather(locale: Locale) {
  const [weather, setWeather] = useState<SkyWeather | null>(null);

  useEffect(() => {
    const fixed = weatherFromQuery(new URLSearchParams(window.location.search));
    if (fixed) {
      setWeather(fixed);
      return;
    }
    let cancelled = false;
    let fetchedAt = 0;
    const load = async () => {
      fetchedAt = Date.now();
      try {
        const response = await fetch("/api/webdesign/weather", { cache: "no-store" });
        const next = response.ok ? ((await response.json()) as SkyWeather) : FALLBACK_WEATHER;
        if (!cancelled) setWeather(next);
      } catch {
        if (!cancelled) setWeather((current) => current ?? FALLBACK_WEATHER);
      }
    };
    void load();
    const timer = window.setInterval(load, WEATHER_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - fetchedAt >= WEATHER_REFRESH_MS) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return useMemo(() => {
    const tx = (english: string, korean: string) => text(locale, english, korean);
    if (!weather) return { weather: FALLBACK_WEATHER, line: tx("Finding your sky…", "하늘을 찾는 중…"), ready: false };
    const names: Record<WeatherCondition, string> = {
      clear: tx("Clear", "맑음"),
      partly: tx("Partly cloudy", "구름 조금"),
      cloudy: tx("Cloudy", "흐림"),
      fog: tx("Fog", "안개"),
      rain: tx("Rain", "비"),
      snow: tx("Snow", "눈"),
      storm: tx("Thunderstorm", "뇌우"),
    };
    const parts = [weather.city];
    if (weather.temperature !== null) parts.push(`${weather.temperature}°`);
    parts.push(names[weather.condition]);
    if (weather.windKmh >= 20) parts.push(tx("Windy", "바람"));
    return { weather, line: parts.join(" · "), ready: true };
  }, [locale, weather]);
}
