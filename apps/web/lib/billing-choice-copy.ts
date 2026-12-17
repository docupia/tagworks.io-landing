import type { BillingChoice } from "@/lib/auth-destinations";
import { text, type Locale } from "@/lib/i18n";
import { fill, PLANS } from "@/lib/plans";

/** "Starter yearly ($48 a year)": the plan and billing period picked on a pricing table. */
export function billingChoiceLabel(locale: Locale, choice: BillingChoice): string {
  const plan = PLANS[choice.plan];
  return choice.interval === "year"
    ? fill(text(locale, "{plan} yearly (${price} a year)", "{plan} 연간(연 ${price})"), { plan: plan.name, price: plan.annualPriceUsd ?? 0 })
    : fill(text(locale, "{plan} monthly (${price} a month)", "{plan} 월간(월 ${price})"), { plan: plan.name, price: plan.priceUsd ?? 0 });
}

/** A translated sentence with {choice} filled in by billingChoiceLabel. */
export function billingChoiceLine(locale: Locale, choice: BillingChoice, template: string): string {
  return fill(template, { choice: billingChoiceLabel(locale, choice) });
}
