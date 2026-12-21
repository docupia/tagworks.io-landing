"use client";

import { TagworksDesktop } from "./os/desktop";
import type { SceneProps } from "./scene-types";

/** 0007's still for the galleries: the desktop with a few windows open (the real one fills its page). */
export function Scene0007({ locale }: SceneProps) {
  return <TagworksDesktop locale={locale} still />;
}
