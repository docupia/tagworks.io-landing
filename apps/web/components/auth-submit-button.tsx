"use client";

import { useFormStatus } from "react-dom";
import styles from "@/app/auth.module.css";

export function AuthSubmitButton({ children, pendingLabel = "Working…", className }: { children: React.ReactNode; pendingLabel?: string; className?: string }) {
  const { pending } = useFormStatus();

  return (
    <button className={className ?? styles.submit} type="submit" disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}
