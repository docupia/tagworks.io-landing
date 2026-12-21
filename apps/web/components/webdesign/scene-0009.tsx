"use client";

import { CollapsingPage } from "./fall/collapsing-page";
import type { SceneProps } from "./scene-types";

/** 0009's still for the galleries: the page a moment after it starts to fall (the real one fills its page). */
export function Scene0009({ locale }: SceneProps) {
  return <CollapsingPage locale={locale} still />;
}
