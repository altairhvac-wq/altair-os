import Link from "next/link";
import { PhoneJumpBar, ShowMore } from "@/shared/components/marketing/phone/PhoneLayout";
import { jumpTarget, showFirst, swipeItem, swipeRow } from "@/shared/components/marketing/phone/phone-classes";
import { ArrowRight, Calculator, Check, FileText, Minus, ShieldCheck, Sparkles } from "lucide-react";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { CallRequestForm } from "@/shared/components/marketing/CallRequestForm";
import { MarketingFaqSection } from "@/shared/components/marketing/MarketingFaqSection";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { FoundingOfferStrip } from "@/shared/components/marketing/FoundingOfferBlocks";
import { GOLD_PRIMARY_BUTTON } from "@/shared/lib/site/bands";
import { FoundingOfferProvider, FreeLength, OfferSwitch, OfferWords, TrialButtonLabel } from "@/shared/components/marketing/FoundingOfferContext";
import { NextStep } from "@/shared/components/site/NextStep";
import { NEXT_STEPS } from "@/shared/lib/site/next-steps";
import { SeeAltairInActionSection } from "@/shared/components/marketing/SeeAltairInActionSection";
import { PlanFinder } from "@/shared/components/pricing/PlanFinder";
import { SAAS_PLAN_DESCRIPTIONS } from "@/shared/components/pricing/plan-descriptions";
import { PRICING_FACTS, formatUsd, pricedPlans } from "@/shared/lib/pricing/plan-calculator";
import { CONTRACT_TERMS, PRICING_FAQ, planComparisonRows, type ComparisonCell } from "@/shared/lib/pricing/pricing-page";
import { FIVE_USER_PRICE_COMPARISON } from "@/shared/lib/site/comparison-pages";
import type { FoundingOffer } from "@/shared/lib/site/founding-offer";
import { ALTAIR_NOT_YET } from "@/shared/lib/site/not-yet";

const ctaFocusClass =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C2A05A]/20";
const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]";
const h2 = "mt-2 text-[1.6rem] font-semibold tracking-tight text-[#0A0A0A] sm:text-[2rem] sm:leading-[1.15]";
const panel =
  "rounded-2xl border border-stone-200/80 bg-white shadow-[0_4px_8px_rgba(10,10,10,0.05),0_12px_32px_rgba(10,10,10,0.07)]";

function Cell({ value, featured }: { readonly value: ComparisonCell; readonly featured: boolean }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center justify-center">
        <Check aria-hidden="true" className={`h-4 w-4 ${featured ? "text-[#77591B]" : "text-stone-700"}`} />
        <span className="sr-only">Included</span>
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-flex items-center justify-center text-stone-400">
        <Minus aria-hidden="true" className="h-4 w-4" />
        <span className="sr-only">Not included</span>
      </span>
    );
  }
  return <span>{value}</span>;
}

/**
 * /pricing. Prices, limits and trial facts come from the plan catalog
 * (through shared/lib/pricing/plan-calculator.ts); the contract terms and the
 * FAQ say only what the code, the site FAQ and /terms already say
 * (shared/lib/pricing/pricing-page.ts). The plan finder is the one client
 * component; everything else is server-rendered.
 */
/**
 * `offer` is the open sign-up offer, read by the page (migration 228). While
 * one is open its panel sits between the headline and the plans, and the
 * trial buttons and the "free for" lines carry its words; with none open the
 * page reads exactly as it did.
 */
export function PricingPageView({ offer = null }: { offer?: FoundingOffer | null }) {
  const plans = pricedPlans();
  const rows = planComparisonRows();
  const growth = plans.find((plan) => plan.planKey === "growth");
  const trialDays = PRICING_FACTS.trialDays;

  return (
    <FoundingOfferProvider offer={offer}>
    <div className="relative min-h-dvh overflow-x-clip bg-gradient-to-b from-stone-50 via-white to-stone-100/80">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C2A05A]/30 to-transparent" />

      <HomepageNav />

      <main className="relative mx-auto max-w-6xl px-4 pb-10 pt-[5.5rem] sm:px-8 sm:pb-14 sm:pt-24">
        {/* Owner, 2026-12-12: the offer sits above the headline as one strip, so the plans, the
            thing everyone came for, are on a laptop's first screen (they started 709px down). */}
        <FoundingOfferStrip standardTrialDays={trialDays} trialUsers={PRICING_FACTS.trialUsers} className="mb-6 sm:mb-8" />

        {/* ---------- hero ---------- */}
        <header className="auth-hero-enter mx-auto max-w-3xl text-center">
          <p className={eyebrow}>HVAC software pricing</p>
          <h1 className="mt-2 text-[2rem] font-semibold leading-[1.1] tracking-tight text-[#0A0A0A] sm:text-[2.5rem]">
            Every feature on every plan. You pay for the people who sign in.
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-[17px]">
            {plans.map((plan, index) => (
              <span key={plan.planKey}>
                {index > 0 ? (index === plans.length - 1 ? " or " : ", ") : ""}
                {plan.label} <strong className="font-semibold text-stone-900">{formatUsd(plan.monthlyPriceUsd)}</strong>
              </span>
            ))}{" "}
            a month.{" "}
            <OfferSwitch when="closed">Start with a {trialDays}-day free trial, no credit card, and a one-on-one setup call.</OfferSwitch>
            <OfferSwitch when="open">
              Founding shops start with <FreeLength>{trialDays} days</FreeLength> free, no credit card, and a one-on-one setup call.
            </OfferSwitch>
          </p>
          <nav aria-label="On this page" className="mt-5 hidden flex-wrap justify-center gap-2 sm:flex">
            {[
              { href: "#plan-finder", label: "Price my team" },
              { href: "#compare-plans", label: "Compare plans" },
              { href: "#terms", label: "Contract terms" },
              { href: "#faq", label: "Questions" },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={`inline-flex min-h-10 items-center rounded-full border border-stone-300 bg-white px-4 text-[13px] font-semibold text-stone-700 shadow-[0_1px_2px_rgba(20,18,14,0.06)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-px hover:border-[#C2A05A] hover:text-stone-900 hover:shadow-[0_6px_16px_-8px_rgba(120,90,30,0.45)] motion-reduce:transition-none ${ctaFocusClass}`}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </header>

        <PhoneJumpBar
            className="-mx-4 mt-6"
            items={[
              { id: "plans", label: "Plans" },
              { id: "plan-finder", label: "Price my team" },
              { id: "compare-plans", label: "Compare" },
              { id: "terms", label: "Terms" },
              { id: "not-yet", label: "Not yet" },
              { id: "faq", label: "Questions" },
            ]}
          />

        {/* ---------- the three plans (they slide sideways on a phone) ---------- */}
        <div id="plans" className={`auth-panel-enter mx-auto mt-6 grid max-w-5xl gap-5 sm:mt-8 lg:grid-cols-3 lg:gap-6 ${jumpTarget} ${swipeRow}`}>
          {plans.map((plan) => {
            const featured = plan.planKey === "growth";
            return (
              <div
                key={plan.planKey}
                className={[
                  swipeItem,
                  "relative flex flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-white via-[#FFFCF8] to-[#FAF7F2] shadow-[0_4px_8px_rgba(10,10,10,0.06),0_12px_32px_rgba(10,10,10,0.08)] ring-1",
                  featured
                    ? "border-[#C2A05A]/45 border-t-[3px] border-t-[#C2A05A]/75 ring-[#C2A05A]/28 shadow-[0_8px_24px_rgba(10,10,10,0.1),0_24px_48px_rgba(119,89,27,0.14)] lg:-mt-2 lg:mb-2"
                    : "border-stone-200/80 border-t-[3px] border-t-[#C2A05A]/40 ring-[#C2A05A]/14",
                ].join(" ")}
              >
                {featured && growth ? (
                  <div className="flex items-center justify-center gap-1.5 border-b border-[#C2A05A]/20 bg-gradient-to-r from-[#FDF9F0] via-[#FAF4E8] to-[#FDF9F0] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Made for teams of 2 to {growth.includedUsers}
                  </div>
                ) : null}

                <div className="flex flex-1 flex-col px-6 py-7 sm:px-7">
                  <h2 className="text-lg font-semibold tracking-tight text-[#0A0A0A]">{plan.label}</h2>
                  <p className="mt-2 min-h-[2.75rem] text-sm leading-relaxed text-stone-600">
                    {SAAS_PLAN_DESCRIPTIONS[plan.planKey]}
                  </p>

                  <div className="mt-6 border-t border-stone-200/70 pt-6">
                    <OfferSwitch when="closed">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono text-4xl font-semibold tracking-tight text-[#0A0A0A]">
                          {formatUsd(plan.monthlyPriceUsd)}
                        </span>
                        <span className="text-base font-medium text-stone-600">/ month</span>
                      </div>
                    </OfferSwitch>
                    {/* Owner, 2026-12-05: while the founding offer is open the plan's price is crossed out
                        and $0 stands beside it. The line under it says how long and what the price is
                        after, so the zero is never read as the price for good. */}
                    <OfferSwitch when="open">
                      <div className="flex items-baseline gap-2.5" data-offer-price={plan.planKey}>
                        <span className="font-mono text-2xl font-semibold tracking-tight text-stone-400">
                          <span className="sr-only">Normally </span>
                          <s className="decoration-[#b4533c] decoration-2">{formatUsd(plan.monthlyPriceUsd)}</s>
                        </span>
                        <span className="font-mono text-5xl font-semibold tracking-tight text-[#0A0A0A]">
                          <span className="sr-only">now </span>$0
                        </span>
                        <span className="text-base font-medium text-stone-600">/ month</span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-[#77591B]">
                        for your first <FreeLength>{trialDays} days</FreeLength>, then {formatUsd(plan.monthlyPriceUsd)}/month
                      </p>
                    </OfferSwitch>
                    <p className="mt-2 text-sm text-stone-600">
                      Or {formatUsd(plan.annualPriceUsd)}/year and save {formatUsd(plan.annualSavingsUsd)}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-[#0A0A0A]">
                      {plan.extraUserMonthlyUsd !== null
                        ? `${plan.includedUsers} users, then ${formatUsd(plan.extraUserMonthlyUsd)}/month each`
                        : plan.includedUsers === 1
                          ? "1 user"
                          : `Up to ${plan.includedUsers} users`}
                    </p>
                    <p className="mt-2 text-xs font-medium text-[#77591B]">
                      <OfferSwitch when="closed">{trialDays}-day free trial</OfferSwitch>
                      <OfferSwitch when="open">For founding shops</OfferSwitch>{" "}
                      · No credit card required to start
                    </p>
                  </div>

                  <Link
                    href="/signup"
                    data-cta={`pricing-card-${plan.planKey}`}
                    className={
                      featured
                        ? `${GOLD_PRIMARY_BUTTON} mt-6 w-full`
                        : `mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-stone-300/80 bg-white px-5 py-2.5 text-sm font-semibold text-[#0A0A0A] shadow-sm transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-px hover:border-[#C2A05A]/60 hover:shadow-[0_10px_24px_-14px_rgba(120,90,30,0.5)] active:translate-y-0 motion-reduce:transition-none ${ctaFocusClass}`
                    }
                  >
                    <TrialButtonLabel>Start Your {trialDays}-Day Free Trial</TrialButtonLabel>
                  </Link>
                  <a
                    href="#plan-finder"
                    className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-md text-center text-xs font-semibold text-[#77591B] hover:underline ${ctaFocusClass}`}
                  >
                    <Calculator aria-hidden="true" className="h-3.5 w-3.5" />
                    Price it for my team
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* ---------- what a five-person shop pays ---------- */}
        {/* Owner, 2026-12-04: show the price comparison on this page, not only as a link under the
            table. The names, prices, the date they were checked and each company's own pricing page
            live in shared/lib/site/comparison-pages.ts and are read from there, never typed here. */}
        <section aria-labelledby="five-person-heading" className="mx-auto mt-10 max-w-5xl rounded-2xl border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(20,18,14,0.04)] sm:mt-14 sm:p-7">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center">
            <div>
              <p className={eyebrow}>Against what you use now</p>
              <h2 id="five-person-heading" className="mt-2 text-xl font-semibold tracking-tight text-[#0A0A0A] sm:text-2xl">
                What a {FIVE_USER_PRICE_COMPARISON.users}-person shop pays each month
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone-600">
                Monthly list prices for {FIVE_USER_PRICE_COMPARISON.users} users, checked {FIVE_USER_PRICE_COMPARISON.checkedOn} on each
                company&apos;s own pricing page. Plans differ in what they include.{" "}
                <Link
                  href={FIVE_USER_PRICE_COMPARISON.comparisonPath}
                  className={`font-semibold text-[#77591B] underline underline-offset-2 ${ctaFocusClass}`}
                >
                  See the full comparison, with sources
                </Link>
              </p>
            </div>
            <ul className="space-y-1.5">
              {FIVE_USER_PRICE_COMPARISON.rows.map((row) => (
                <li
                  key={row.name}
                  className={`flex items-baseline justify-between gap-4 rounded-lg px-3.5 py-3 ${row.ours ? "bg-[#14120e] text-[#fff9ea]" : "bg-[#f7f2e8]"}`}
                >
                  <span className="min-w-0">
                    <span className={`block text-[15px] font-semibold ${row.ours ? "text-[#fff9ea]" : "text-stone-700"}`}>{row.name}</span>
                    <span className={`block text-xs ${row.ours ? "text-[#c9bfae]" : "text-stone-500"}`}>{row.plan} plan</span>
                  </span>
                  <span className={`shrink-0 text-lg font-semibold tabular-nums ${row.ours ? "text-[#e8d9ac]" : "text-stone-700"}`}>
                    ${row.monthlyUsd}/mo
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- plan finder + calculator ---------- */}
        <section aria-labelledby="plan-finder-heading" className="mx-auto mt-16 max-w-5xl sm:mt-20">
          <div className="mb-6 max-w-3xl">
            <p className={eyebrow}>Which plan fits you</p>
            <h2 id="plan-finder-heading" className={h2}>
              Answer three questions. See the plan and the monthly cost.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
              Every plan has the same features, so the only thing that decides your plan is how many people sign in.
              Count them below and the finder picks the least expensive plan that fits, then prices it monthly and
              yearly.
            </p>
          </div>
          <PlanFinder />
        </section>

        {/* ---------- comparison table ---------- */}
        <section id="compare-plans" aria-labelledby="compare-heading" className="mx-auto mt-16 max-w-5xl scroll-mt-24 sm:mt-20">
          <p className={eyebrow}>Compare plans</p>
          <h2 id="compare-heading" className={h2}>
            The same system on all three. The difference is seats.
          </h2>
          {/* phones: one card per plan, then the shared feature list once */}
          <div className="mt-6 space-y-3 sm:hidden">
            <div className={swipeRow}>
            {plans.map((plan, planIndex) => (
              <div
                key={plan.planKey}
                className={`${panel} p-5 ${swipeItem} ${plan.planKey === "growth" ? "border-[#C2A05A]/50 ring-1 ring-[#C2A05A]/25" : ""}`}
              >
                <p className="flex items-baseline justify-between gap-3">
                  <span className="text-base font-semibold text-[#0A0A0A]">{plan.label}</span>
                  <span className="font-mono text-lg font-semibold text-[#0A0A0A]">
                    {formatUsd(plan.monthlyPriceUsd)}
                    <span className="font-sans text-xs font-medium text-stone-500">/mo</span>
                  </span>
                </p>
                <p className="mt-1 text-sm text-stone-600">{SAAS_PLAN_DESCRIPTIONS[plan.planKey]}</p>
                <dl className="mt-3 divide-y divide-stone-100 text-sm">
                  {rows.money.slice(1).map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-3 py-2">
                      <dt className="text-stone-600"><OfferWords text={row.label} days={trialDays} /></dt>
                      <dd className="text-right font-medium text-stone-900">
                        <Cell value={row.cells[planIndex] ?? false} featured={plan.planKey === "growth"} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
            </div>
            <div className={`${panel} p-5`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Included on every plan</p>
              <ShowMore hidden={Math.max(0, rows.features.length - 6)} noun="more">
              <ul className={`mt-3 grid gap-2 text-sm text-stone-700 ${showFirst[6]}`}>
                {rows.features.map((row) => (
                  <li key={row.label} className="flex items-start gap-2">
                    <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#77591B]" />
                    {row.label}
                  </li>
                ))}
              </ul>
              </ShowMore>
            </div>
          </div>
          <div className={`mt-6 hidden overflow-x-auto sm:block ${panel}`}>
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <caption className="sr-only">Starter, Growth and Pro compared</caption>
              <thead>
                <tr className="border-b border-stone-200">
                  <th scope="col" className="sticky left-0 z-10 w-[34%] bg-white px-4 py-4 sm:px-6">
                    <span className="sr-only">Compare</span>
                  </th>
                  {plans.map((plan) => (
                    <th
                      key={plan.planKey}
                      scope="col"
                      className={`px-4 py-4 text-center align-bottom ${plan.planKey === "growth" ? "bg-[#FDF9F0]" : ""}`}
                    >
                      <span className="block text-base font-semibold text-[#0A0A0A]">{plan.label}</span>
                      <span className="mt-0.5 block font-mono text-lg font-semibold text-[#0A0A0A]">
                        {formatUsd(plan.monthlyPriceUsd)}
                        <span className="font-sans text-xs font-medium text-stone-500">/mo</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.money.map((row) => (
                  <tr key={row.label} className="border-b border-stone-100 align-top">
                    <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-3 font-medium text-stone-800 sm:px-6">
                      <OfferWords text={row.label} days={trialDays} />
                    </th>
                    {row.cells.map((cell, index) => (
                      <td
                        key={`${row.label}-${plans[index]?.planKey}`}
                        className={`px-4 py-3 text-center text-stone-700 ${plans[index]?.planKey === "growth" ? "bg-[#FDF9F0]/70" : ""}`}
                      >
                        <Cell value={cell} featured={plans[index]?.planKey === "growth"} />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-b border-stone-200 bg-stone-50">
                  <th scope="rowgroup" colSpan={plans.length + 1} className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500 sm:px-6">
                    Included on every plan
                  </th>
                </tr>
                {rows.features.map((row) => (
                  <tr key={row.label} className="border-b border-stone-100 last:border-b-0">
                    <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-2.5 font-normal text-stone-700 sm:px-6">
                      {row.label}
                    </th>
                    {row.cells.map((cell, index) => (
                      <td
                        key={`${row.label}-${plans[index]?.planKey}`}
                        className={`px-4 py-2.5 text-center ${plans[index]?.planKey === "growth" ? "bg-[#FDF9F0]/70" : ""}`}
                      >
                        <Cell value={cell} featured={plans[index]?.planKey === "growth"} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ---------- contract terms ---------- */}
        <section id="terms" aria-labelledby="terms-heading" className="mx-auto mt-16 max-w-5xl scroll-mt-24 sm:mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl">
              <p className={eyebrow}>The terms, in plain words</p>
              <h2 id="terms-heading" className={h2}>
                No contract to sign. Here is everything that applies.
              </h2>
            </div>
            <Link
              href="/terms"
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 text-[13px] font-semibold text-stone-700 hover:border-[#C2A05A] ${ctaFocusClass}`}
            >
              <FileText aria-hidden="true" className="h-4 w-4" />
              Read the full terms
            </Link>
          </div>
          <ul className={`mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${swipeRow}`}>
            {CONTRACT_TERMS.map((term) => (
              <li key={term.title} className={`${panel} p-5 ${swipeItem}`}>
                <p className="flex items-center gap-2 text-[15px] font-semibold text-[#0A0A0A]">
                  <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-[#77591B]" />
                  <OfferWords text={term.title} days={trialDays} />
                </p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600"><OfferWords text={term.text} days={trialDays} /></p>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- the call: for the visitor who has read the prices and is still not sure (2026-12-04) ---------- */}
        <section aria-labelledby="pricing-call-heading" className="mx-auto mt-16 grid max-w-5xl items-center gap-8 sm:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
          <div>
            <p className={eyebrow}>Not sure which plan fits?</p>
            <h2 id="pricing-call-heading" className="mt-2 text-[1.5rem] font-semibold tracking-tight text-[#0A0A0A] sm:text-[1.9rem]">
              Ask the person who built it.
            </h2>
            <p className="mt-3 max-w-md text-base leading-relaxed text-stone-600">
              Ten minutes on the phone. Say how many people you have and what your day looks like, and you will get a straight answer on the plan, or on whether this is the wrong software for your shop.
            </p>
          </div>
          <CallRequestForm source="pricing" />
        </section>

        {/* ---------- the honest list (shared/lib/site/not-yet.ts) ---------- */}
        <section
          id="not-yet"
          aria-labelledby="not-yet-heading"
          className={`auth-panel-enter mx-auto mt-16 max-w-5xl scroll-mt-24 px-6 py-7 sm:mt-20 sm:px-8 ${panel}`}
        >
          <p className={eyebrow}>Before you decide</p>
          <h2 id="not-yet-heading" className="mt-2 text-xl font-semibold tracking-tight text-[#0A0A0A] sm:text-2xl">
            What Altair does not do yet
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-[15px]">
            Better you read it here than find it on day three of a trial. If one of these is a must for your shop
            today, Altair is not the right fit yet.
          </p>
          <ShowMore hidden={Math.max(0, ALTAIR_NOT_YET.length - 3)} noun="more">
          <ul className={`mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2 ${showFirst[3]}`}>
            {ALTAIR_NOT_YET.map((item) => (
              <li key={item.title} className="text-sm leading-relaxed">
                <span className="block font-semibold text-[#0A0A0A]">{item.title}</span>
                <span className="block text-stone-600">Today: {item.today}</span>
              </li>
            ))}
          </ul>
          </ShowMore>
        </section>

        <div className="auth-hero-enter mx-auto mt-16 max-w-5xl">
          <SeeAltairInActionSection variant="light" />
        </div>

        <MarketingFaqSection
          variant="light"
          items={PRICING_FAQ}
          eyebrowText="Pricing questions"
          headingText="What owners ask about the price."
          introText="Straight answers from the plan list and the terms, including what happens when you leave."
          className="auth-panel-enter mt-4 !py-10"
        />

        <section className="auth-panel-enter mx-auto mt-6 max-w-2xl rounded-2xl border border-[#C2A05A]/22 bg-gradient-to-b from-[#FDF9F0] via-[#FAF7F0] to-[#F4EFE4] p-6 text-center shadow-[0_14px_44px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.96)] sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">
            Start with the complete operating system
          </p>
          <p className="mt-3 text-base leading-relaxed text-stone-700">
            Try Altair free for <FreeLength>{trialDays} days</FreeLength> with up to {PRICING_FACTS.trialUsers} users and a one-on-one setup call,
            then continue on the plan that fits your team.
          </p>
          <p className="mt-3 text-sm font-medium text-stone-600">No credit card required to start. Cancel anytime.</p>
          <Link
            href="/signup"
            data-cta="pricing-closing"
            className={`mt-6 inline-flex items-center justify-center gap-2 rounded-lg border border-[#C2A05A]/35 bg-white px-6 py-2.5 text-sm font-semibold text-[#77591B] shadow-sm transition-colors hover:border-[#C2A05A]/55 hover:bg-[#FFFCF8] ${ctaFocusClass}`}
          >
            <TrialButtonLabel>Start Your {trialDays}-Day Free Trial</TrialButtonLabel>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </section>

        <NextStep
          className="auth-panel-enter mx-auto mt-12 max-w-5xl"
          placement="pricing"
          steps={NEXT_STEPS.pricing}
          eyebrow="Not ready to pick a plan?"
          heading="See it work first, or run your numbers"
          trial={false}
        />
      </main>

      <MarketingFooter />
    </div>
    </FoundingOfferProvider>
  );
}
