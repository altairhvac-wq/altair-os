/**
 * The good-better-best proposal builder at /resources/good-better-best-proposal.
 *
 * One page a customer can read at the kitchen table: the same job priced
 * three ways, what each option includes, what every option includes, and a
 * line to sign. The owner types it; nothing typed leaves the browser.
 *
 * Pure (no imports) so the verifier can load it as it is.
 *
 * ============ THE SAMPLE IS A SAMPLE ============
 * PROPOSAL_SAMPLE is a made-up replacement job, there to show what a finished
 * proposal reads like. Its equipment, warranty lines and prices are marked
 * "(sample)" and are not a price guide.
 */

export const PROPOSAL_TIERS = ["Good", "Better", "Best"] as const;
export type ProposalTier = (typeof PROPOSAL_TIERS)[number];

export type ProposalOption = {
  /** The owner's own name for the option, e.g. "Comfort". */
  readonly name: string;
  /** The equipment, one line. */
  readonly equipment: string;
  /** What this option includes, one item per line. */
  readonly includes: string;
  readonly warranty: string;
  /** Typed text; read with `proposalPrice`. */
  readonly price: string;
};

export type ProposalDoc = {
  readonly company: string;
  readonly phone: string;
  readonly license: string;
  readonly customer: string;
  readonly address: string;
  /** ISO date, yyyy-mm-dd. */
  readonly date: string;
  readonly job: string;
  readonly options: readonly [ProposalOption, ProposalOption, ProposalOption];
  /** Index of the option the shop recommends; -1 for none. */
  readonly recommended: number;
  /** What all three include, one item per line. */
  readonly everyOption: string;
  /** Typed text: the days the prices hold. */
  readonly validDays: string;
  readonly terms: string;
};

const EMPTY_OPTION: ProposalOption = { name: "", equipment: "", includes: "", warranty: "", price: "" };

export const PROPOSAL_BLANK: ProposalDoc = {
  company: "",
  phone: "",
  license: "",
  customer: "",
  address: "",
  date: "",
  job: "",
  options: [EMPTY_OPTION, EMPTY_OPTION, EMPTY_OPTION],
  recommended: 1,
  everyOption: "",
  validDays: "30",
  terms: "",
};

export const PROPOSAL_SAMPLE: ProposalDoc = {
  company: "Example Heating & Air (sample)",
  phone: "(555) 555-0100",
  license: "HVAC-000000 (sample)",
  customer: "J. Rivera (sample)",
  address: "123 Example St (sample)",
  date: "2026-04-14",
  job: "Replace the air conditioner and furnace",
  options: [
    {
      name: "Dependable",
      equipment: "Single-stage air conditioner with an 80% furnace (sample)",
      includes: "Matched indoor coil\nNew pad and electrical disconnect\nStandard thermostat",
      warranty: "Parts: 10 years (sample)",
      price: "8400",
    },
    {
      name: "Comfort",
      equipment: "Two-stage air conditioner with a 96% two-stage furnace (sample)",
      includes: "Everything in Good\nLonger, quieter run times and more even temperatures\nProgrammable thermostat\nMedia air filter cabinet",
      warranty: "Parts: 10 years (sample)",
      price: "10900",
    },
    {
      name: "Premium",
      equipment: "Variable-speed heat pump with a 97% modulating furnace (sample)",
      includes: "Everything in Better\nThe most even temperatures of the three\nSmart thermostat\nTwo years of maintenance visits",
      warranty: "Parts: 12 years (sample)",
      price: "14200",
    },
  ],
  recommended: 1,
  everyOption: "Removal and disposal of the old equipment\nPermit and inspection where required\nStart-up, testing and a walk-through of the new system\nOne year of labor on our work",
  validDays: "30",
  terms: "Half due when the work is scheduled, the balance when the system is running. Prices include the equipment and installation described above; anything found behind walls or in the ductwork is quoted before it is done.",
};

/** A typed price as a number; null when it is empty or not a positive number. */
export function proposalPrice(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** A text box as a list: one item per line, blanks dropped. */
export function proposalLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * What each option costs over the first priced one, for the "+$2,500 over
 * Good" line. null for the base option itself, an unpriced option, or one
 * that is not above the base.
 */
export function proposalSteps(doc: ProposalDoc): readonly (number | null)[] {
  const prices = doc.options.map((option) => proposalPrice(option.price));
  const base = prices[0];
  return prices.map((price, index) => (index === 0 || price === null || base === null || price <= base ? null : price - base));
}

/** The date the prices hold until: `days` after the proposal date. null when either is missing or invalid. */
export function proposalValidUntil(dateIso: string, daysText: string): string | null {
  const days = Number(daysText.trim());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !Number.isInteger(days) || days <= 0 || days > 365) return null;
  const [year, month, day] = dateIso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-04-14" as "April 14, 2026"; the input back when it is not a date. */
export function proposalDateLabel(dateIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return dateIso;
  const [year, month, day] = dateIso.split("-").map(Number);
  if (month < 1 || month > 12) return dateIso;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** True when the proposal has enough on it to hand to a customer: a job and at least two priced options. */
export function proposalReady(doc: ProposalDoc): boolean {
  return doc.job.trim() !== "" && doc.options.filter((option) => proposalPrice(option.price) !== null).length >= 2;
}
