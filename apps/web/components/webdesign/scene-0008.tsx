"use client";

import type { SceneProps } from "./scene-types";
import { TourPlayground } from "./toon/tour-playground";

/**
 * 0008 — walk around TagWorks: the 0002 character in a world as long as the site,
 * one signpost per section, under the visitor's live sky.
 */
export function Scene0008(props: SceneProps) {
  return <TourPlayground {...props} />;
}
