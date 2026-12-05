import Link from "next/link";
import { FreeLength, OfferSwitch, TrialButtonLabel } from "@/shared/components/marketing/FoundingOfferContext";
import { formatUsd } from "@/shared/lib/pricing/plan-calculator";
import { swipeItem, swipeRow } from "@/shared/components/marketing/phone/phone-classes";
import {
  SAAS_TRIAL_CONFIG,
  describePlanAccounts,
  listPublicSaasCatalogPlans,
} from "@/lib/saas-billing/catalog";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/55 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";

/** The catalog allows a plan with no listed price; none of the public ones is. */
const money = (dollars: number | null): string => (dollars === null ? "" : formatUsd(dollars));

export function HomepagePricingSection() {
  const plans = listPublicSaasCatalogPlans();

  return (
    <section
      id="pricing"
      aria-labelledby="mc-pricing-heading"
      className="relative scroll-mt-24 px-5 py-12 sm:px-8 sm:py-16"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(to_right,transparent,rgba(230,227,220,0.2),transparent)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-[72rem]">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c2a05a]">
            Simple plans for growing service businesses
          </p>
          <h2
            id="mc-pricing-heading"
            className="mt-3 text-[1.85rem] font-semibold tracking-tight text-[#fff9ea] sm:text-[2.35rem] sm:leading-[1.15]"
          >
            Run the full operation free for <FreeLength>{SAAS_TRIAL_CONFIG.durationDays} days</FreeLength>.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#c9bfae] sm:text-lg">
            Choose the plan that fits your team. Every plan starts with the same
            connected Altair experience and a one-on-one setup call.
          </p>
        </div>

        <div className={`mt-9 grid gap-4 lg:mt-11 lg:grid-cols-3 ${swipeRow}`}>
          {plans.map((plan) => {
            const featured = plan.planKey === "growth";

            return (
              <article
                key={plan.planKey}
                className={[
                  swipeItem,
                  "relative flex flex-col rounded-2xl border p-5 sm:p-6",
                  featured
                    ? "border-[rgba(194,160,90,0.5)] bg-[linear-gradient(165deg,rgba(50,42,25,0.72),rgba(14,17,13,0.96))] shadow-[0_24px_60px_-38px_rgba(194,160,90,0.55)]"
                    : "border-[rgba(230,227,220,0.12)] bg-[linear-gradient(165deg,rgba(32,37,29,0.72),rgba(14,17,13,0.92))]",
                ].join(" ")}
              >
                {featured ? (
                  <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c2a05a]">
                    Best for teams of 2 to 5
                  </p>
                ) : null}
                <h3 className="text-lg font-semibold text-[#fff9ea]">{plan.label}</h3>
                <OfferSwitch when="closed">
                  <div className="mt-5 flex items-end gap-2">
                    <span className="font-mono text-4xl font-semibold tracking-tight text-[#fff9ea]">
                      {money(plan.monthlyPriceUsd)}
                    </span>
                    <span className="pb-1 text-sm text-[#9a9080]">/ month</span>
                  </div>
                </OfferSwitch>
                {/* Owner, 2026-12-05: while the founding offer is open the price is crossed out with $0
                    beside it, and the line under it says how long and the price after. */}
                <OfferSwitch when="open">
                  <div className="mt-5 flex items-baseline gap-2.5" data-offer-price={plan.planKey}>
                    <span className="font-mono text-2xl font-semibold tracking-tight text-[#8e826f]">
                      <span className="sr-only">Normally </span>
                      <s className="decoration-[#d9765c] decoration-2">{money(plan.monthlyPriceUsd)}</s>
                    </span>
                    <span className="font-mono text-5xl font-semibold tracking-tight text-[#fff9ea]">
                      <span className="sr-only">now </span>$0
                    </span>
                    <span className="text-sm text-[#9a9080]">/ month</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#e8d9ac]">
                    for your first <FreeLength>{SAAS_TRIAL_CONFIG.durationDays} days</FreeLength>, then{" "}
                    {money(plan.monthlyPriceUsd)}/month
                  </p>
                </OfferSwitch>
                <p className="mt-2 text-sm text-[#9a9080]">
                  {money(plan.annualPriceUsd)}/year · save {money(plan.annualSavingsUsd)}
                </p>
                <p className="mt-3 text-sm font-semibold text-[#f3ebdd]">
                  {describePlanAccounts(plan)}
                </p>
                <Link
                  href="/signup"
                  className={`mt-6 inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    featured
                      ? "bg-[#a4823a] text-[#080907] hover:bg-[#c2a05a]"
                      : "border border-[rgba(230,227,220,0.18)] text-[#f3ebdd] hover:border-[rgba(230,227,220,0.32)] hover:bg-[rgba(24,28,22,0.55)]"
                  } ${focusRing}`}
                >
                  <TrialButtonLabel>Start Your 14-Day Free Trial</TrialButtonLabel>
                </Link>
              </article>
            );
          })}
        </div>

        <div className="mt-6 text-center">
          <p className="text-sm text-[#8e826f]">
            No credit card required to start. Add a card any time before your
            trial ends.
          </p>
          <Link
            href="/pricing"
            className={`mt-3 inline-flex rounded-sm text-sm font-semibold text-[#c2a05a] hover:text-[#e8d9ac] ${focusRing}`}
          >
            Compare plans and annual pricing
          </Link>
        </div>
      </div>
    </section>
  );
}
