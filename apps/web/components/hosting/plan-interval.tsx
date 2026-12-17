"use client";

import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";
import { billingQuery } from "@/lib/auth-destinations";
import { text, type Locale } from "@/lib/i18n";
import { fill, PLANS, type BillingInterval } from "@/lib/plans";
import styles from "./hosting-overview.module.css";

/**
 * Monthly/yearly choice for the plan comparison table on /labs/hosting. The chosen period
 * goes into the Starter/Pro links, through login or sign-up, to the billing screen.
 */
const IntervalContext = createContext<{ interval: BillingInterval; setInterval: (value: BillingInterval) => void }>({
  interval: "month",
  setInterval: () => {},
});

export function PlanIntervalProvider({ children }: { children: ReactNode }) {
  const [interval, setInterval] = useState<BillingInterval>("month");
  return <IntervalContext.Provider value={{ interval, setInterval }}>{children}</IntervalContext.Provider>;
}

export function PlanIntervalSwitch({ locale }: { locale: Locale }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const { interval, setInterval } = useContext(IntervalContext);
  return (
    <div className={styles.intervalSwitch} role="radiogroup" aria-label={tx("Billing period", "결제 주기")}>
      {(["month", "year"] as const).map((value) => (
        <button key={value} type="button" role="radio" aria-checked={interval === value} onClick={() => setInterval(value)}>
          {value === "month" ? tx("Monthly", "월간") : tx("Yearly", "연간")}
          {value === "year" ? <span>{tx("Save 20%", "20% 할인")}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** A price row of the table, marked while its billing period is the chosen one. */
export function IntervalRow({ value, children }: { value: BillingInterval; children: ReactNode }) {
  const { interval } = useContext(IntervalContext);
  return <tr className={interval === value ? styles.chosenRow : undefined}>{children}</tr>;
}

/** "Choose Starter" / "Choose Pro" with the chosen billing period in its link and under it. */
export function PlanChoiceLink({ locale, plan, signedIn }: { locale: Locale; plan: "starter" | "pro"; signedIn: boolean }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  const { interval } = useContext(IntervalContext);
  const query = billingQuery({ plan, interval });
  const href = signedIn ? `/hosting/billing?${query}` : `/account/login?next=/hosting/billing&${query}`;
  const price = interval === "year" ? PLANS[plan].annualPriceUsd : PLANS[plan].priceUsd;
  return (
    <>
      <Link prefetch={false} className={`${styles.tableAction} ${styles.tableActionPrimary}`} href={href}>
        {plan === "starter" ? tx("Choose Starter", "Starter 선택") : tx("Choose Pro", "Pro 선택")}
      </Link>
      <span className={styles.sub} aria-live="polite">
        {interval === "year"
          ? fill(tx("Billed yearly · ${price}", "연간 결제 · ${price}"), { price: price ?? 0 })
          : fill(tx("Billed monthly · ${price}", "월간 결제 · ${price}"), { price: price ?? 0 })}
      </span>
    </>
  );
}
