/**
 * Markup and margin — the pure math behind /resources/calculators/markup-margin.
 *
 * No React, no imports: the verifier (`scripts/verify-resource-center.mjs`)
 * loads this module directly and drives it with the worked example.
 *
 * ============ THE TWO WORDS ============
 * Markup and margin describe the same profit against two different numbers:
 *
 *   markup = profit / cost      (what you ADD to cost)
 *   margin = profit / price     (what you KEEP of the price)
 *
 * So the same job has two different percentages, and the margin is always
 * the smaller one:
 *
 *   price at a markup       = cost x (1 + markup)
 *   margin from a markup    = markup / (1 + markup)
 *   price for a margin      = cost / (1 - margin)
 *   markup for a margin     = margin / (1 - margin)
 *
 * The mistake this calculator is for: wanting to keep 50% and adding 50%.
 * Adding 50% keeps 33.3%.
 *
 * ============ WHAT "COST" IS HERE ============
 * Everything the job costs you directly: equipment, materials, the labor to
 * do it, permits, the subcontractor. Overhead is not in it, so the margin
 * here is a gross margin: it still has to pay for the office, the trucks and
 * the owner before any of it is profit.
 */

export type MarkupMarginInput = {
  /** Direct cost of the job: equipment, materials, labor, permits, subcontract. */
  jobCost: number;
  /** The markup added to cost today, in percent (50 = 50%). */
  markupPercent: number;
  /** The gross margin the owner wants to keep, in percent of the price. */
  targetMarginPercent: number;
  /** Jobs like this one in a year. 0 leaves the yearly figure out. */
  jobsPerYear: number;
};

export type MarkupMarginResult = {
  /** Price, profit and real margin at the markup in use today. */
  priceAtMarkup: number;
  profitAtMarkup: number;
  /** Fraction of the price (0.3333 = 33.3%). */
  marginAtMarkup: number;
  /**
   * Price, profit and markup that reach the target margin; null when no
   * target was entered or it is 100% or more (no price can reach it).
   */
  target: {
    price: number;
    profit: number;
    /** Fraction of cost (1 = 100% markup). */
    markup: number;
    /** Target price minus today's price. Negative when today's markup already beats the target. */
    gapPerJob: number;
    /** The gap over a year of these jobs; null when no job count was entered. */
    gapPerYear: number | null;
  } | null;
};

/** One replacement job. Sample values, not industry averages. */
export const MARKUP_MARGIN_DEFAULTS: MarkupMarginInput = {
  jobCost: 4000,
  markupPercent: 50,
  targetMarginPercent: 50,
  jobsPerYear: 40,
};

/** The conversion chart on the page: common markups and the margin each one keeps. */
export const MARKUP_CHART: readonly number[] = [10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 150, 200];

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/** The margin a markup keeps. Both are fractions (0.5 -> 0.3333). */
export function marginFromMarkup(markup: number): number {
  return markup / (1 + markup);
}

/** The markup that keeps a margin; null at 100% or more. Both are fractions (0.5 -> 1). */
export function markupFromMargin(margin: number): number | null {
  return margin >= 1 ? null : margin / (1 - margin);
}

export function calculateMarkupMargin(input: MarkupMarginInput): MarkupMarginResult | null {
  const cost = finite(input.jobCost);
  const markup = finite(input.markupPercent) / 100;
  const targetMargin = finite(input.targetMarginPercent) / 100;
  const jobs = Math.max(0, finite(input.jobsPerYear));

  // No cost, or a markup below zero (selling under cost on purpose): nothing to show.
  if (cost <= 0 || markup < 0) return null;

  const priceAtMarkup = cost * (1 + markup);
  const profitAtMarkup = priceAtMarkup - cost;
  const targetMarkup = targetMargin > 0 ? markupFromMargin(targetMargin) : null;

  let target: MarkupMarginResult["target"] = null;
  if (targetMarkup !== null) {
    const price = cost / (1 - targetMargin);
    const gapPerJob = price - priceAtMarkup;
    target = {
      price,
      profit: price - cost,
      markup: targetMarkup,
      gapPerJob,
      gapPerYear: jobs > 0 ? gapPerJob * jobs : null,
    };
  }

  return {
    priceAtMarkup,
    profitAtMarkup,
    marginAtMarkup: marginFromMarkup(markup),
    target,
  };
}
