import type { ComponentType } from "react";
import { Scene0001 } from "./scene-0001";
import { Scene0002 } from "./scene-0002";
import { Scene0003 } from "./scene-0003";
import { Scene0004 } from "./scene-0004";
import { Scene0005 } from "./scene-0005";
import { Scene0006 } from "./scene-0006";
import { Scene0007 } from "./scene-0007";
import { Scene0008 } from "./scene-0008";
import { Scene0009 } from "./scene-0009";
import { Scene0010 } from "./scene-0010";
import { Scene0011 } from "./scene-0011";
import { Scene0012 } from "./scene-0012";
import { Scene0013 } from "./scene-0013";
import { Scene0014 } from "./scene-0014";
import { Scene0015 } from "./scene-0015";
import { Scene0016 } from "./scene-0016";
import { Scene0017 } from "./scene-0017";
import type { SceneProps } from "./scene-types";

/**
 * Scene for each experiment id. To add one: lib/webdesign.ts entry → scene-000N.tsx →
 * one line here. The stage, the previews in the galleries and the sitemap follow.
 */
export const SCENES: Record<string, ComponentType<SceneProps>> = {
  "0001": Scene0001,
  "0002": Scene0002,
  "0003": Scene0003,
  "0004": Scene0004,
  "0005": Scene0005,
  "0006": Scene0006,
  "0007": Scene0007,
  "0008": Scene0008,
  "0009": Scene0009,
  "0010": Scene0010,
  "0011": Scene0011,
  "0012": Scene0012,
  "0013": Scene0013,
  "0014": Scene0014,
  "0015": Scene0015,
  "0016": Scene0016,
  "0017": Scene0017,
};
