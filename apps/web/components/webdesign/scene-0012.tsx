"use client";

import { KineticShowcase } from "./kinetic/kinetic-showcase";
import type { SceneProps } from "./scene-types";

/** 0012's still for the galleries: one title caught in the middle of its handwriting. */
export function Scene0012({ locale }: SceneProps) {
  return <KineticShowcase locale={locale} still />;
}
