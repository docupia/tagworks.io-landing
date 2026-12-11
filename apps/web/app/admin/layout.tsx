import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { getSuperAdmin } from "@/lib/admin";

// Admin lives in the signed-in space, under Settings in the left menu.
export default async function Layout({ children }: { children: ReactNode }) {
  if (!(await getSuperAdmin().catch(() => null))) notFound();
  return <AccountShell>{children}</AccountShell>;
}
