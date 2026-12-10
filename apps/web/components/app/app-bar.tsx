import Link from "next/link";
import type { ReactNode } from "react";
import { GearIcon } from "./app-frame";
import styles from "./app-bar.module.css";

/**
 * The same app bar as AppFrame, for an app's inner screens (e.g. Hosting's upload and
 * analytics pages): the title leads back to the app, the main action stays where it is,
 * and the gear opens the app's settings on its main screen.
 */
export function AppBar({ title, titleHref, badge, action, settingsHref, settingsLabel }: {
  title: ReactNode;
  titleHref: string;
  badge?: ReactNode;
  action?: { href: string; label: string };
  settingsHref?: string;
  settingsLabel: string;
}) {
  return (
    <div className={styles.bar}>
      {/* Inner screens have their own <h1>; the app name here is a plain line. */}
      <p className={styles.title}>
        <Link prefetch={false} className={styles.titleLink} href={titleHref}>{title}</Link>
        {badge ? <span className={styles.badge}>{badge}</span> : null}
      </p>
      {action ? (
        <Link prefetch={false} className={styles.primary} href={action.href} aria-label={action.label}>
          <span aria-hidden="true">+</span><span className={styles.primaryLabel}>{action.label}</span>
        </Link>
      ) : null}
      {settingsHref ? (
        <Link prefetch={false} className={styles.settingsButton} href={settingsHref} aria-label={settingsLabel}>
          <GearIcon />
        </Link>
      ) : null}
    </div>
  );
}
