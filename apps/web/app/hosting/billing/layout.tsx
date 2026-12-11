import type { ReactNode } from "react";
import { HostingShell } from "../hosting-shell";

// Same app bar as /hosting (Hosting · + Upload HTML · Settings).
export default function Layout({ children }: { children: ReactNode }) {
  return <HostingShell>{children}</HostingShell>;
}
