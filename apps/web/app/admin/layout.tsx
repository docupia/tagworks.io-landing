import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { getSuperAdmin } from "@/lib/admin";

// Admin lives in the signed-in space, under Settings in the left menu.
export default async function Layout({ children }: { children: ReactNode }) {
  // A database problem shows the "couldn't load" screen (app/error.tsx), not a misleading 404.
  if (!(await getSuperAdmin())) notFound();
  return <AccountShell>{children}</AccountShell>;
}
