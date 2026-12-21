"use client";

import { WalkGallery } from "./gallery3d/walk-gallery";
import type { SceneProps } from "./scene-types";

/** 0011's still for the galleries: the view from the entrance (the real one fills its page). */
export function Scene0011({ locale }: SceneProps) {
  return <WalkGallery locale={locale} still />;
}
