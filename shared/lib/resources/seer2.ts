/**
 * SEER to SEER2 at /resources/seer-to-seer2-calculator.
 *
 * ============ WHAT IS OFFICIAL AND WHAT IS AN ESTIMATE ============
 * The Department of Energy publishes no general formula between SEER and
 * SEER2. What it did publish is the same set of minimum standards written
 * twice: once in SEER, EER and HSPF (the old test, appendix M) and once in
 * SEER2, EER2 and HSPF2 (the new test, appendix M1). Those pairs are
 * OFFICIAL and are listed in SEER2_PAIRS exactly as the rule gives them.
 *
 * For any other rating this file gives an ESTIMATE: the rating times the
 * ratio of DOE's own pairs for that kind of equipment. Where DOE's pairs
 * for a kind give more than one ratio, the estimate is a range. The page
 * labels it an estimate everywhere; the rated SEER2 of a real system is the
 * one on its AHRI certificate.
 *
 * ============ SOURCES (read on govinfo.gov, December 8, 2026) ============
 *   - 82 FR 1786 (January 6, 2017), the direct final rule: Table V-29 (the
 *     standards in SEER, HSPF, EER) and Table V-30 (the same standards in
 *     SEER2, HSPF2, EER2), and its note that the 15.0 SEER level applies
 *     under 45,000 Btu/h and 14.5 SEER at or above it.
 *   - 10 CFR 430.32(c)(5) and (c)(6), CFR edition revised January 1, 2026:
 *     the minimums in force and the two regions' state lists.
 *   - 82 FR 1426 (January 5, 2017), the test procedure final rule: the
 *     minimum external static pressure before (0.10, 0.15, 0.20 in. wc by
 *     size) and after (0.50 in. wc for conventional ducted systems).
 *
 * Pure (no imports) so the verifier can load it as it is.
 */

export type Seer2Metric = "SEER" | "EER" | "HSPF";

export type Seer2Pair = {
  readonly metric: Seer2Metric;
  /** The standard under the old test (SEER, EER or HSPF). */
  readonly old: number;
  /** The same standard under the new test (SEER2, EER2 or HSPF2). */
  readonly next: number;
  readonly applies: string;
};

/** DOE's own pairs, Table V-29 against Table V-30 of 82 FR 1786. */
export const SEER2_PAIRS: readonly Seer2Pair[] = [
  { metric: "SEER", old: 14, next: 13.4, applies: "Split air conditioners, national; single-package air conditioners and heat pumps" },
  { metric: "SEER", old: 15, next: 14.3, applies: "Split air conditioners under 45,000 Btu/h in the Southeast and Southwest; split heat pumps" },
  { metric: "SEER", old: 14.5, next: 13.8, applies: "Split air conditioners of 45,000 Btu/h or more in the Southeast and Southwest" },
  { metric: "SEER", old: 12, next: 11.7, applies: "Space-constrained air conditioners" },
  { metric: "SEER", old: 12, next: 11.9, applies: "Space-constrained heat pumps" },
  { metric: "SEER", old: 12, next: 12, applies: "Small-duct, high-velocity systems" },
  { metric: "EER", old: 12.2, next: 11.7, applies: "Split air conditioners under 45,000 Btu/h in the Southwest" },
  { metric: "EER", old: 10.2, next: 9.8, applies: "Split air conditioners in the Southwest at the higher SEER level" },
  { metric: "EER", old: 11.0, next: 10.6, applies: "Single-package air conditioners in the Southwest" },
  { metric: "HSPF", old: 8.8, next: 7.5, applies: "Split heat pumps" },
  { metric: "HSPF", old: 8.0, next: 6.7, applies: "Single-package heat pumps" },
  { metric: "HSPF", old: 7.4, next: 6.3, applies: "Space-constrained heat pumps" },
  { metric: "HSPF", old: 7.2, next: 6.1, applies: "Small-duct, high-velocity systems" },
];

export type Seer2Equipment = "split-ac" | "split-hp" | "package-ac" | "package-hp";

type Ratios = { readonly seer: readonly [number, number]; readonly eer: readonly [number, number] | null; readonly hspf: readonly [number, number] | null };

const span = (...values: readonly number[]): readonly [number, number] => [Math.min(...values), Math.max(...values)];

/** The ratios DOE's pairs give for each kind of equipment (new / old). */
export const SEER2_EQUIPMENT: readonly { readonly id: Seer2Equipment; readonly label: string; readonly heatPump: boolean; readonly ratios: Ratios }[] = [
  { id: "split-ac", label: "Split air conditioner", heatPump: false, ratios: { seer: span(13.4 / 14, 14.3 / 15, 13.8 / 14.5), eer: span(11.7 / 12.2, 9.8 / 10.2), hspf: null } },
  { id: "split-hp", label: "Split heat pump", heatPump: true, ratios: { seer: span(14.3 / 15), eer: null, hspf: span(7.5 / 8.8) } },
  { id: "package-ac", label: "Single-package air conditioner", heatPump: false, ratios: { seer: span(13.4 / 14), eer: span(10.6 / 11.0), hspf: null } },
  { id: "package-hp", label: "Single-package heat pump", heatPump: true, ratios: { seer: span(13.4 / 14), eer: null, hspf: span(6.7 / 8.0) } },
];

export type Seer2Direction = "to-new" | "to-old";
export type Seer2Estimate = {
  readonly low: number;
  readonly high: number;
  /** DOE's own pair when the rating typed is exactly one of them for this equipment; else null. */
  readonly official: number | null;
};

const OFFICIAL: Record<Seer2Equipment, Partial<Record<Seer2Metric, readonly (readonly [number, number])[]>>> = {
  "split-ac": { SEER: [[14, 13.4], [15, 14.3], [14.5, 13.8]], EER: [[12.2, 11.7], [10.2, 9.8]] },
  "split-hp": { SEER: [[15, 14.3]], HSPF: [[8.8, 7.5]] },
  "package-ac": { SEER: [[14, 13.4]], EER: [[11.0, 10.6]] },
  "package-hp": { SEER: [[14, 13.4]], HSPF: [[8.0, 6.7]] },
};

/**
 * An estimate of a rating under the other test, from DOE's own pairs for
 * that equipment. null when the rating is not a positive number or DOE gave
 * no pair for that metric on that equipment.
 */
export function estimateSeer2(equipment: Seer2Equipment, metric: Seer2Metric, value: number, direction: Seer2Direction): Seer2Estimate | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const entry = SEER2_EQUIPMENT.find((item) => item.id === equipment);
  if (!entry) return null;
  const ratios = metric === "SEER" ? entry.ratios.seer : metric === "EER" ? entry.ratios.eer : entry.ratios.hspf;
  if (!ratios) return null;
  const pairs = OFFICIAL[equipment][metric] ?? [];
  const match = pairs.find((pair) => Math.abs((direction === "to-new" ? pair[0] : pair[1]) - value) < 1e-9);
  const official = match ? (direction === "to-new" ? match[1] : match[0]) : null;
  if (direction === "to-new") return { low: value * ratios[0], high: value * ratios[1], official };
  return { low: value / ratios[1], high: value / ratios[0], official };
}

/** One decimal, as ratings are stated. */
export function rating(value: number): string {
  return (Math.round((value + 1e-9) * 10) / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** "13.3" or "13.3 to 13.4": a range collapses when both ends print the same. */
export function ratingRange(estimate: Seer2Estimate): string {
  const low = rating(estimate.low);
  const high = rating(estimate.high);
  return low === high ? low : `${low} to ${high}`;
}

/* ------------------------------------------------------------ the minimums */

export type Seer2Region = "north" | "southeast" | "southwest";

/** 10 CFR 430.32(c)(6), footnotes: the states in each region. Every other state is "north". */
export const SEER2_SOUTHEAST: readonly string[] = ["Alabama", "Arkansas", "Delaware", "Florida", "Georgia", "Hawaii", "Kentucky", "Louisiana", "Maryland", "Mississippi", "North Carolina", "Oklahoma", "Puerto Rico", "South Carolina", "Tennessee", "Texas", "Virginia", "District of Columbia", "U.S. territories"];
export const SEER2_SOUTHWEST: readonly string[] = ["Arizona", "California", "Nevada", "New Mexico"];
const NORTH: readonly string[] = [
  "Alaska", "Colorado", "Connecticut", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Maine", "Massachusetts", "Michigan", "Minnesota", "Missouri", "Montana", "Nebraska", "New Hampshire", "New Jersey", "New York", "North Dakota", "Ohio", "Oregon",
  "Pennsylvania", "Rhode Island", "South Dakota", "Utah", "Vermont", "Washington", "West Virginia", "Wisconsin", "Wyoming",
];

export const SEER2_PLACES: readonly string[] = [...NORTH, ...SEER2_SOUTHEAST, ...SEER2_SOUTHWEST].sort((a, b) => a.localeCompare(b));

export function seer2Region(place: string): Seer2Region {
  if (SEER2_SOUTHEAST.includes(place)) return "southeast";
  if (SEER2_SOUTHWEST.includes(place)) return "southwest";
  return "north";
}

export const SEER2_REGION_LABEL: Record<Seer2Region, string> = { north: "North", southeast: "Southeast", southwest: "Southwest" };

export type Seer2Minimum = {
  readonly seer2: number;
  readonly hspf2: number | null;
  /** Southwest only. `eer2High` applies at a certified SEER2 of 15.2 or more. */
  readonly eer2: number | null;
  readonly eer2High: number | null;
  /** True when the minimum is by where the system is installed, not when it was made. */
  readonly regional: boolean;
};

/** The minimums of 10 CFR 430.32(c)(5) and (c)(6) for the four common kinds of equipment. */
export function seer2Minimum(equipment: Seer2Equipment, region: Seer2Region, btuh45kOrMore: boolean): Seer2Minimum {
  if (equipment === "split-hp") return { seer2: 14.3, hspf2: 7.5, eer2: null, eer2High: null, regional: false };
  if (equipment === "package-hp") return { seer2: 13.4, hspf2: 6.7, eer2: null, eer2High: null, regional: false };
  if (equipment === "package-ac") return { seer2: 13.4, hspf2: null, eer2: region === "southwest" ? 10.6 : null, eer2High: null, regional: region === "southwest" };
  if (region === "north") return { seer2: 13.4, hspf2: null, eer2: null, eer2High: null, regional: false };
  const seer2 = btuh45kOrMore ? 13.8 : 14.3;
  if (region === "southeast") return { seer2, hspf2: null, eer2: null, eer2High: null, regional: true };
  return { seer2, hspf2: null, eer2: btuh45kOrMore ? 11.2 : 11.7, eer2High: 9.8, regional: true };
}

/** The full table of 430.32(c)(5), for the page. */
export const SEER2_NATIONAL_TABLE: readonly { readonly product: string; readonly seer2: string; readonly hspf2: string }[] = [
  { product: "Split air conditioners, under 45,000 Btu/h", seer2: "13.4", hspf2: "" },
  { product: "Split air conditioners, 45,000 Btu/h or more", seer2: "13.4", hspf2: "" },
  { product: "Split heat pumps", seer2: "14.3", hspf2: "7.5" },
  { product: "Single-package air conditioners", seer2: "13.4", hspf2: "" },
  { product: "Single-package heat pumps", seer2: "13.4", hspf2: "6.7" },
  { product: "Small-duct, high-velocity systems", seer2: "12", hspf2: "6.1" },
  { product: "Space-constrained air conditioners", seer2: "11.7", hspf2: "" },
  { product: "Space-constrained heat pumps", seer2: "11.9", hspf2: "6.3" },
];

export const SEER2_EXAMPLE = { equipment: "split-ac" as Seer2Equipment, seer: 16, place: "Utah" };
