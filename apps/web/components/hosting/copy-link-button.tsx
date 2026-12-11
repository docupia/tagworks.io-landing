"use client";

import { useState } from "react";
import styles from "@/app/hosting/dashboard/dashboard.module.css";

/** Copies a page link; the label turns into a short confirmation for a moment. */
export function CopyLinkButton({ url, label, copiedLabel }: { url: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={styles.linkCopy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          // Clipboard blocked: the link stays visible to select by hand.
        }
      }}
    >
      {copied ? copiedLabel : label}
    </button>
  );
}
