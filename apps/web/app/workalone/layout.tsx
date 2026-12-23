import type { ReactNode } from "react";
import { AccountShell } from "@/components/account/account-shell";

// Like the other apps: the app menu on the left. No account needed; the desk stays on this device.
export default function Layout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
