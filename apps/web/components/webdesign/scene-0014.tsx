"use client";

import type { SceneProps } from "./scene-types";
import { StackedToon } from "./toon-scroll/stacked-toon";

/** 0014's still for the galleries: the pile a few cuts in (the real one fills its page). */
export function Scene0014({ locale }: SceneProps) {
  return <StackedToon locale={locale} still />;
}
