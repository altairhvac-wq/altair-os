import { SAAS_SUBSCRIPTION_CATALOG, isSaasPlanKey } from "@/lib/saas-billing/catalog";
import { monthlyAmountFromStripeItems } from "@/shared/lib/analytics/platform-metrics";

/**
 * Subscription revenue (MRR): the one rule Platform analytics and Company
 * costs both use, so the two pages can never show different numbers.
 *
 *   * A company is PAYING when it is not beta-comped, has a Stripe
 *     subscription, and that subscription is active or past due.
 *   * Its monthly amount is the latest Stripe subscription object seen in
 *     the verified webhook ledger, normalised to a month (yearly / 12, and so
 *     on). When that is missing or has an unpriced item, the plan's catalog
 *     list price is used instead and the total is flagged as estimated.
 *
 * Pure: the callers read the rows.
 */

export type MrrSubscription = {
  status: string;
  access_grant: string;
  plan_key: string;
  stripe_subscription_id: string | null;
};

export function isPayingSubscription(row: MrrSubscription | null | undefined): boolean {
  return Boolean(
    row &&
      row.access_grant !== "beta_comped" &&
      row.stripe_subscription_id &&
      (row.status === "active" || row.status === "past_due"),
  );
}

/**
 * Sums the monthly amount of every paying subscription. `latestItems` maps a
 * Stripe subscription id to the `items` of its newest subscription event.
 */
export function sumMonthlyRecurringRevenue(
  paying: readonly MrrSubscription[],
  latestItems: ReadonlyMap<string, unknown>,
): { mrrCents: number; estimated: boolean } {
  let mrrCents = 0;
  let estimated = false;
  for (const sub of paying) {
    const items = sub.stripe_subscription_id ? latestItems.get(sub.stripe_subscription_id) : undefined;
    const fromStripe = items ? monthlyAmountFromStripeItems(items) : { cents: 0, unpriced: 1 };
    if (fromStripe.cents > 0 && fromStripe.unpriced === 0) {
      mrrCents += fromStripe.cents;
      continue;
    }
    const plan = isSaasPlanKey(sub.plan_key) ? SAAS_SUBSCRIPTION_CATALOG[sub.plan_key] : null;
    if (plan?.monthlyPriceUsd) {
      mrrCents += plan.monthlyPriceUsd * 100;
      estimated = true;
    }
  }
  return { mrrCents, estimated };
}
