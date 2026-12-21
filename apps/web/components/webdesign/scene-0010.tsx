"use client";

import type { SceneProps } from "./scene-types";
import { AdTower } from "./tower/ad-tower";

/** 0010's still for the galleries: the tower at rest (the real one fills its page). */
export function Scene0010({ locale }: SceneProps) {
  return <AdTower locale={locale} still />;
}
