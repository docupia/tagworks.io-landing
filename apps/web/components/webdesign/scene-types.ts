import type { Locale } from "@/lib/i18n";

/** What the stage gives every scene. Timed scenes only need `t`; interactive ones use the rest. */
export type SceneProps = {
  /** Seconds into the loop (the demo, for interactive scenes). */
  t: number;
  locale: Locale;
  /** Clock or simulation running. */
  playing?: boolean;
  /** Goes up whenever the visitor seeks; an interactive scene then returns to its demo. */
  seekCount?: number;
  /** An interactive scene calls this when the visitor takes over. */
  onLive?: () => void;
  /** A still for a gallery card: draw once, keep nothing running. */
  still?: boolean;
};
