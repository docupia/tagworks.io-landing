"use client";

import { useEffect, useLayoutEffect, useState, type DependencyList, type RefObject } from "react";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/webdesign";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Scale that fits the 1920×1080 stage into the box (0 until measured). */
export function useFitScale(box: RefObject<HTMLElement | null>, deps: DependencyList = []) {
  const [scale, setScale] = useState(0);
  useIsoLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const fit = () => setScale(Math.min(element.clientWidth / STAGE_WIDTH, element.clientHeight / STAGE_HEIGHT));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, deps);
  return scale;
}
