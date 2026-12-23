"use client";

import { MatchaApp } from "@/components/matcha/matcha-app";
import type { SceneProps } from "./scene-types";

/** 0015's still for the galleries: the name full of matcha (the real one fills its page). */
export function Scene0015({ locale }: SceneProps) {
  return <MatchaApp locale={locale} still />;
}
