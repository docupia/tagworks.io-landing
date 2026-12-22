"use client";

import type { SceneProps } from "./scene-types";
import { TowerNav } from "./tower/tower-nav";

/** 0013's still for the galleries: the tower menu beside its frame (the real one fills its page). */
export function Scene0013({ locale }: SceneProps) {
  return <TowerNav locale={locale} still />;
}
