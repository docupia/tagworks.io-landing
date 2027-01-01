"use client";

import type { SceneProps } from "./scene-types";
import { Takoyaki } from "./takoyaki/takoyaki";

/** 0017's still for the galleries: half the plate flipped. It loads nothing from YouTube. */
export function Scene0017({ locale }: SceneProps) {
  return <Takoyaki locale={locale} still />;
}
