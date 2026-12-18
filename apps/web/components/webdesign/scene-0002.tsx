"use client";

import type { SceneProps } from "./scene-types";
import { ToonPlayground } from "./toon/playground";

/** 0002 — the comic-book playground: walk, run, jump, gravity and collision effects. */
export function Scene0002(props: SceneProps) {
  return <ToonPlayground {...props} />;
}
