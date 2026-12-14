import type { ReactNode } from "react";
import { AccountShell } from "@/components/account/account-shell";

// Like Notes and Bamboo Echo: the app sits in the signed-in space, with the app menu on the left.
export default function Layout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
