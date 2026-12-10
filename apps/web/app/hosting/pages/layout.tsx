import type { ReactNode } from "react";
import { HostingShell } from "../hosting-shell";

export default function Layout({ children }: { children: ReactNode }) {
  return <HostingShell>{children}</HostingShell>;
}
