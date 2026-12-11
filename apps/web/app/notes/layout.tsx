import type { ReactNode } from "react";
import { AccountShell } from "@/components/account/account-shell";

// Every TagWorks app sits in the signed-in space: the app menu on the left.
export default function Layout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
