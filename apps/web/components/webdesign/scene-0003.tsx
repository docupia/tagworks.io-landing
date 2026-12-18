"use client";

import type { SceneProps } from "./scene-types";
import { ToonPlayground } from "./toon/playground";
import { useSkyWeather } from "./toon/use-sky-weather";

/**
 * 0003 — the 0002 playground under the visitor's own sky: sun, clouds, rain or snow from
 * the weather where they are, clouds drifting with the wind, city at the bottom right.
 */
export function Scene0003(props: SceneProps) {
  const sky = useSkyWeather(props.locale);
  return <ToonPlayground {...props} sky={sky} />;
}
