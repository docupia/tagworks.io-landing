import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import styles from "../account.module.css";

// Signed-in account area shared by every TagWorks app (/account, /account/profile).
// The site-wide header (root layout) is the only navigation; log out lives on /account.
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=%2Faccount");
  return (
    <div className={styles.shell}>
      <div className={styles.inner}>{children}</div>
    </div>
  );
}
