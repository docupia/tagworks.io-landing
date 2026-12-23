"use client";

import { SurvivalKit } from "@/components/survival-kit/survival-kit";
import type { SceneProps } from "./scene-types";

/** 0016's still for the galleries: the first screen, with the container open. */
export function Scene0016({ locale }: SceneProps) {
  return <SurvivalKit locale={locale} still />;
}
