import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { getCurrentUser } from "@/lib/current-user";
import styles from "../account.module.css";

// The signed-in space shared by every TagWorks app (/account, /account/settings,
// /account/purchases): my apps on the left (foldable), Settings at its bottom.
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=%2Faccount");
  return (
    <AccountShell>
      <div className={styles.inner}>{children}</div>
    </AccountShell>
  );
}
