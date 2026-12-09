/**
 * The refrigerant leak rate calculator at /resources/refrigerant-leak-rate-calculator.
 *
 * ============ WHERE THE METHOD COMES FROM ============
 * The two calculation methods are the ones the federal rules define, read in
 * the Code of Federal Regulations (annual edition revised as of July 1, 2025,
 * on govinfo.gov) on December 8, 2026:
 *   - 40 CFR 82.152, "Leak rate" (appliances with ozone-depleting refrigerant);
 *   - 40 CFR 84.102, "Leak rate" (appliances with HFC refrigerant).
 * Both sections give the same two methods, word for word in the steps:
 *
 *   Annualizing method
 *     step 1: pounds added to return to a full charge / pounds at full charge
 *     step 2: (the shorter of days since refrigerant was last added, or 365) / 365
 *     step 3: step 1 / step 2
 *     step 4: x 100
 *
 *   Rolling average method
 *     step 1: pounds added over the previous 365 days (or since the last
 *             successful follow-up verification test, if that is under a year)
 *     step 2: step 1 / pounds at full charge
 *     step 3: x 100
 *
 * ============ WHERE THE THRESHOLDS COME FROM ============
 *   - 40 CFR 84.106(a): applies to appliances with a full charge of 15 or
 *     more pounds of an HFC refrigerant (or a substitute with a GWP above
 *     53), as of January 1, 2026; not to the residential and light commercial
 *     air conditioning and heat pump subsector.
 *   - 40 CFR 82.157(a): applies to appliances with a full charge of 50 or
 *     more pounds of a class I or class II (ozone-depleting) refrigerant.
 *   - 84.106(c)(2) and 82.157(c)(2), the same three rates: 20 percent for
 *     commercial refrigeration, 30 percent for industrial process
 *     refrigeration, 10 percent for comfort cooling and other appliances.
 *   - "Over the applicable leak rate" is the trigger, so a rate exactly at
 *     the threshold is not over it.
 *
 * Nothing here is a number of ours. Pure (no imports) so the verifier can
 * load it as it is.
 */

export type LeakMethod = "annualizing" | "rolling";
export type LeakAppliance = "comfort" | "commercial" | "industrial";
export type LeakRefrigerant = "hfc" | "ods";

export const LEAK_APPLIANCES: readonly { readonly id: LeakAppliance; readonly label: string; readonly threshold: number; readonly means: string }[] = [
  { id: "comfort", label: "Comfort cooling or other", threshold: 10, means: "Air conditioning for occupied buildings: chillers, commercial split systems, packaged rooftop units. Also any covered appliance that is not one of the other two kinds." },
  { id: "commercial", label: "Commercial refrigeration", threshold: 20, means: "Retail food and cold storage: supermarkets, convenience stores, restaurants, cold storage warehouses." },
  { id: "industrial", label: "Industrial process refrigeration", threshold: 30, means: "Custom equipment tied to a process: chemical, pharmaceutical, manufacturing, industrial ice machines, ice rinks." },
];

export const LEAK_REFRIGERANTS: readonly { readonly id: LeakRefrigerant; readonly label: string; readonly minCharge: number; readonly rule: string; readonly examples: string }[] = [
  { id: "hfc", label: "HFC or HFC blend", minCharge: 15, rule: "40 CFR 84.106", examples: "R-410A, R-134a, R-404A, R-407C, R-32, R-454B" },
  { id: "ods", label: "HCFC or CFC (ozone-depleting)", minCharge: 50, rule: "40 CFR 82.157", examples: "R-22, R-123, R-12" },
];

export type LeakRateInput = {
  readonly method: LeakMethod;
  /** Pounds the appliance normally holds at full charge. */
  readonly fullCharge: number;
  /** Annualizing: pounds added to return to full charge. Rolling average: pounds added over the previous 365 days. */
  readonly added: number;
  /** Annualizing only: days since refrigerant was last added. 0 or blank is read as 365, the rule's first-time value. */
  readonly days: number;
};

export type LeakRateResult = {
  /** Percent of the full charge lost in a year at this rate. */
  readonly rate: number;
  /** Pounds added / full charge. */
  readonly share: number;
  /** Annualizing only: the days used (capped at 365), else null. */
  readonly daysUsed: number | null;
  /** Annualizing only: days used / 365, else null. */
  readonly yearShare: number | null;
  /** Pounds a year at this rate. */
  readonly poundsPerYear: number;
};

/** null when the full charge is missing, or the pounds added are negative. */
export function calculateLeakRate(input: LeakRateInput): LeakRateResult | null {
  const { fullCharge, added } = input;
  if (!(fullCharge > 0) || !(added >= 0) || !Number.isFinite(fullCharge) || !Number.isFinite(added)) return null;
  const share = added / fullCharge;
  if (input.method === "rolling") {
    return { rate: share * 100, share, daysUsed: null, yearShare: null, poundsPerYear: added };
  }
  const days = Number.isFinite(input.days) && input.days >= 1 ? Math.min(365, input.days) : 365;
  const yearShare = days / 365;
  const rate = (share / yearShare) * 100;
  return { rate, share, daysUsed: days, yearShare, poundsPerYear: (rate / 100) * fullCharge };
}

export type LeakAssessment = {
  /** The applicable leak rate for this kind of appliance, in percent. */
  readonly threshold: number;
  /** The full charge the rule starts at for this refrigerant, in pounds. */
  readonly minCharge: number;
  /** The section the leak repair requirement is in. */
  readonly rule: string;
  /** True when the full charge is at or above the rule's size and no exclusion was ticked. */
  readonly covered: boolean;
  /** Why it is not covered, in plain words; empty when it is. */
  readonly notCoveredWhy: string;
  /** True when the rate is over the applicable rate. Meaningful only when covered. */
  readonly over: boolean;
};

export function assessLeakRate(rate: number, fullCharge: number, appliance: LeakAppliance, refrigerant: LeakRefrigerant, residentialLight: boolean): LeakAssessment {
  const kind = LEAK_APPLIANCES.find((entry) => entry.id === appliance) ?? LEAK_APPLIANCES[0];
  const gas = LEAK_REFRIGERANTS.find((entry) => entry.id === refrigerant) ?? LEAK_REFRIGERANTS[0];
  let notCoveredWhy = "";
  if (fullCharge < gas.minCharge) {
    notCoveredWhy = `The leak repair section for this refrigerant (${gas.rule}) starts at a full charge of ${gas.minCharge} pounds.`;
  } else if (refrigerant === "hfc" && residentialLight) {
    notCoveredWhy = "40 CFR 84.106 does not apply to appliances in the residential and light commercial air conditioning and heat pump subsector.";
  }
  return {
    threshold: kind.threshold,
    minCharge: gas.minCharge,
    rule: gas.rule,
    covered: notCoveredWhy === "",
    notCoveredWhy,
    over: rate > kind.threshold,
  };
}

/** The pounds added that would put this appliance exactly at its applicable rate, for the same period. */
export function poundsAtThreshold(fullCharge: number, threshold: number, method: LeakMethod, days: number): number {
  const full = fullCharge > 0 ? fullCharge : 0;
  if (method === "rolling") return (threshold / 100) * full;
  const used = Number.isFinite(days) && days >= 1 ? Math.min(365, days) : 365;
  return (threshold / 100) * full * (used / 365);
}

/** One decimal place, the way a service record states it. */
export function leakPercent(rate: number): string {
  // The nudge keeps a rate that is 18.75 on paper (and 18.749999 in floating point) printing as 18.8.
  return `${(Math.round((rate + 1e-9) * 10) / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** A made-up example, shown when the page opens. */
export const LEAK_RATE_EXAMPLE = {
  method: "annualizing" as LeakMethod,
  fullCharge: 120,
  added: 9,
  days: 146,
  appliance: "comfort" as LeakAppliance,
  refrigerant: "hfc" as LeakRefrigerant,
};
