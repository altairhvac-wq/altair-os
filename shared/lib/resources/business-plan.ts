/**
 * The HVAC business plan builder at /resources/hvac-business-plan.
 *
 * A plan an owner can hand to a bank, a partner or a spouse: what the
 * business is, who it serves, what it costs to open, what it costs to run,
 * a first-year forecast by quarter, and the money needed until it pays for
 * itself. The owner types it; nothing typed leaves the browser.
 *
 * Pure (no imports) so the verifier can load it as it is.
 *
 * ============ THE SAMPLE IS A SAMPLE ============
 * PLAN_SAMPLE is a made-up one-truck start-up, there to show what a finished
 * plan reads like. Its names are marked "(sample)" and its dollar figures
 * are invented round numbers, not a cost guide and not industry data.
 *
 * ============ THE ARITHMETIC ============
 * Monthly costs that do not move with sales = overhead rows + owner pay.
 * Each job keeps (100 - direct cost %) of its price.
 *   break-even sales a month = fixed costs / share kept
 *   break-even jobs a month  = break-even sales / average job, rounded up
 * The year is four quarters, each with its own jobs a month:
 *   sales  = jobs a month x average job x 3
 *   profit = sales x share kept - fixed costs x 3
 * The shortfall is the deepest the running total goes below zero.
 *   money needed = start-up costs + shortfall + cushion (months x fixed costs)
 *   to borrow    = money needed - cash the owner puts in, never below zero
 */

export type PlanRow = { readonly id: string; readonly label: string; readonly amount: string };

export type PlanDoc = {
  readonly company: string;
  readonly owner: string;
  readonly cityState: string;
  readonly phone: string;
  /** ISO date, yyyy-mm-dd. */
  readonly date: string;
  readonly structure: string;
  readonly license: string;
  readonly summary: string;
  readonly customers: string;
  /** One service per line. */
  readonly services: string;
  readonly different: string;
  readonly competition: string;
  readonly hourlyRate: string;
  readonly serviceCallFee: string;
  readonly pricingNotes: string;
  /** One way of finding customers per line. */
  readonly marketing: string;
  readonly team: string;
  readonly startup: readonly PlanRow[];
  readonly overhead: readonly PlanRow[];
  /** What the owner takes home a month. */
  readonly ownerPay: string;
  readonly avgTicket: string;
  /** Parts, materials and technician wages as a share of sales. */
  readonly directCostPercent: string;
  /** Jobs a month in each quarter of the first year. */
  readonly jobs: readonly [string, string, string, string];
  readonly cashOnHand: string;
  readonly cushionMonths: string;
  /** One goal per line. */
  readonly goals: string;
};

export const PLAN_QUARTERS = ["Months 1-3", "Months 4-6", "Months 7-9", "Months 10-12"] as const;

/** The start-up rows a blank plan opens with: the usual headings, no amounts. */
export const PLAN_STARTUP_LABELS: readonly string[] = [
  "Service vehicle (purchase or down payment)",
  "Hand tools, gauges and meters",
  "Recovery machine, vacuum pump and scale",
  "First truck stock of parts",
  "License, bond and insurance to open",
  "Lettering, website and cards",
  "Software, phone and office set-up",
];

/** The monthly rows a blank plan opens with. */
export const PLAN_OVERHEAD_LABELS: readonly string[] = [
  "Vehicle payment, fuel and upkeep",
  "Insurance",
  "Phone, internet and software",
  "Marketing",
  "Accounting, licenses and fees",
  "Shop or storage",
  "Other",
];

const rows = (prefix: string, labels: readonly string[], amounts: readonly string[] = []): PlanRow[] =>
  labels.map((label, index) => ({ id: `${prefix}-${index}`, label, amount: amounts[index] ?? "" }));

export const PLAN_BLANK: PlanDoc = {
  company: "",
  owner: "",
  cityState: "",
  phone: "",
  date: "",
  structure: "",
  license: "",
  summary: "",
  customers: "",
  services: "",
  different: "",
  competition: "",
  hourlyRate: "",
  serviceCallFee: "",
  pricingNotes: "",
  marketing: "",
  team: "",
  startup: rows("s", PLAN_STARTUP_LABELS),
  overhead: rows("o", PLAN_OVERHEAD_LABELS),
  ownerPay: "",
  avgTicket: "",
  directCostPercent: "",
  jobs: ["", "", "", ""],
  cashOnHand: "",
  cushionMonths: "2",
  goals: "",
};

export const PLAN_SAMPLE: PlanDoc = {
  company: "Example Heating & Air (sample)",
  owner: "Alex Example (sample)",
  cityState: "Example City, ST (sample)",
  phone: "(555) 555-0100",
  date: "2027-01-04",
  structure: "Limited liability company, one owner (sample)",
  license: "Contractor license HVAC-000000 (sample); EPA Section 608 Universal",
  summary:
    "Example Heating & Air is a one-truck heating and cooling company serving homeowners in Example City. The owner has worked ten years as a service technician and holds the contractor license. The company repairs, maintains and replaces residential furnaces, air conditioners and heat pumps, and plans to add a second technician in year two.",
  customers:
    "Homeowners within 20 miles of Example City, mostly in houses more than 15 years old, where the equipment is at the age that needs repair or replacement. Landlords with a few rental houses are the second group.",
  services: "Repair of furnaces, air conditioners and heat pumps\nSpring and fall tune-ups\nMaintenance agreements with two visits a year\nReplacement of residential systems\nThermostats and indoor air quality add-ons",
  different:
    "The owner answers the phone and does the work. Every repair is quoted as a flat price before it starts, every visit ends with a written report, and calls are returned the same day.",
  competition:
    "Three larger companies advertise heavily and are booked a week out in season. Several one-truck shops do good work but are hard to reach. The opening is fast, clear service for repair calls the big companies cannot get to quickly.",
  hourlyRate: "135",
  serviceCallFee: "89",
  pricingNotes: "Repairs are sold from a flat-rate price list built on the hourly rate. Replacements are quoted as three options. Agreement customers get priority scheduling and a discount on repairs.",
  marketing: "A Google Business Profile with photos and a request for a review after every job\nA simple website with the phone number at the top\nLettered van and yard signs on replacement jobs\nA postcard to past customers before each season\nReferrals from two home inspectors and a plumber",
  team: "Year one: the owner runs every call, with a part-time bookkeeper. A second technician is hired when the schedule is full four weeks in a row. An accountant files the taxes.",
  startup: rows("s", PLAN_STARTUP_LABELS, ["18000", "6500", "2200", "4000", "2800", "1500", "500"]),
  overhead: rows("o", PLAN_OVERHEAD_LABELS, ["950", "600", "350", "800", "250", "300", "250"]),
  ownerPay: "5000",
  avgTicket: "430",
  directCostPercent: "30",
  jobs: ["15", "25", "35", "40"],
  cashOnHand: "25000",
  cushionMonths: "2",
  goals: "Month 6: 25 jobs a month and 40 five-star reviews\nMonth 12: 40 jobs a month and 60 maintenance agreements\nYear 2: hire a second technician and add a second truck\nYear 3: 250 maintenance agreements and a part-time office person",
};

/** A typed amount as a number; null when it is empty, negative or not a number. */
export function planAmount(raw: string): number | null {
  const cleaned = raw.replace(/[$,%\s]/g, "");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** A text box as a list: one item per line, blanks dropped. */
export function planLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** Whole dollars with commas; a minus sign for a loss. */
export function planUsd(value: number): string {
  // To the cent first, then half away from zero, so a loss and a gain of the same size print the same digits.
  const cents = Math.round(Math.abs(value) * 100) / 100;
  const whole = Math.round(cents);
  const body = whole.toLocaleString("en-US");
  return value < 0 && whole > 0 ? `-$${body}` : `$${body}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2027-01-04" as "January 4, 2027"; the input back when it is not a date. */
export function planDateLabel(dateIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return dateIso;
  const [year, month, day] = dateIso.split("-").map(Number);
  if (month < 1 || month > 12) return dateIso;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

const sum = (list: readonly PlanRow[]) => list.reduce((total, row) => total + (planAmount(row.amount) ?? 0), 0);

export type PlanQuarter = {
  readonly label: string;
  readonly jobsPerMonth: number;
  readonly sales: number;
  readonly directCosts: number;
  readonly grossProfit: number;
  readonly fixedCosts: number;
  readonly profit: number;
  /** Running total of profit from the first month. */
  readonly runningTotal: number;
};

export type PlanNumbers = {
  readonly startupTotal: number;
  readonly overheadMonthly: number;
  readonly ownerPay: number;
  /** Overhead plus owner pay: what a month costs before any job is done. */
  readonly fixedMonthly: number;
  /** The share of each sales dollar left after direct costs, 0 to 1; null without a usable direct cost %. */
  readonly shareKept: number | null;
  readonly breakEvenSales: number | null;
  readonly breakEvenJobs: number | null;
  /** True when an average job and at least one quarter's jobs were entered. */
  readonly hasForecast: boolean;
  readonly quarters: readonly PlanQuarter[];
  readonly yearSales: number;
  readonly yearDirectCosts: number;
  readonly yearGrossProfit: number;
  readonly yearFixedCosts: number;
  readonly yearProfit: number;
  /** Index of the quarter from which every later quarter covers its costs, or null when the year never gets there. */
  readonly firstProfitableQuarter: number | null;
  /** The deepest the running total goes below zero. */
  readonly shortfall: number;
  readonly cushionMonths: number;
  readonly cushion: number;
  readonly moneyNeeded: number;
  readonly cashOnHand: number;
  readonly toBorrow: number;
};

export function calculatePlan(doc: PlanDoc): PlanNumbers {
  const startupTotal = sum(doc.startup);
  const overheadMonthly = sum(doc.overhead);
  const ownerPay = planAmount(doc.ownerPay) ?? 0;
  const fixedMonthly = overheadMonthly + ownerPay;

  const ticket = planAmount(doc.avgTicket);
  const directPercent = planAmount(doc.directCostPercent);
  // A blank direct cost is not read as "no direct cost": the forecast waits for it.
  const usableShare = directPercent !== null && directPercent < 100 ? 1 - directPercent / 100 : null;

  const breakEvenSales = usableShare !== null && fixedMonthly > 0 ? fixedMonthly / usableShare : null;
  const breakEvenJobs = breakEvenSales !== null && ticket !== null && ticket > 0 ? Math.ceil(breakEvenSales / ticket - 1e-9) : null;

  const jobs = doc.jobs.map((value) => planAmount(value) ?? 0);
  const hasForecast = ticket !== null && ticket > 0 && jobs.some((value) => value > 0) && usableShare !== null;

  let running = 0;
  const quarters: PlanQuarter[] = PLAN_QUARTERS.map((label, index) => {
    const sales = hasForecast ? jobs[index] * (ticket ?? 0) * 3 : 0;
    const grossProfit = sales * (usableShare ?? 0);
    const fixedCosts = fixedMonthly * 3;
    const profit = grossProfit - fixedCosts;
    running += profit;
    return { label, jobsPerMonth: jobs[index], sales, directCosts: sales - grossProfit, grossProfit, fixedCosts, profit, runningTotal: running };
  });

  const total = (pick: (quarter: PlanQuarter) => number) => quarters.reduce((value, quarter) => value + pick(quarter), 0);
  // "Covers its costs from" means it stays covered: a good first quarter followed by losses does not count.
  const firstProfitable = hasForecast ? quarters.findIndex((_, index) => quarters.slice(index).every((quarter) => quarter.profit >= 0)) : -1;
  const shortfall = hasForecast ? Math.max(0, -Math.min(...quarters.map((quarter) => quarter.runningTotal))) : 0;

  const cushionRaw = planAmount(doc.cushionMonths) ?? 0;
  const cushionMonths = Math.min(12, cushionRaw);
  const cushion = cushionMonths * fixedMonthly;
  const moneyNeeded = startupTotal + shortfall + cushion;
  const cashOnHand = planAmount(doc.cashOnHand) ?? 0;

  return {
    startupTotal,
    overheadMonthly,
    ownerPay,
    fixedMonthly,
    shareKept: usableShare,
    breakEvenSales,
    breakEvenJobs,
    hasForecast,
    quarters,
    yearSales: total((quarter) => quarter.sales),
    yearDirectCosts: total((quarter) => quarter.directCosts),
    yearGrossProfit: total((quarter) => quarter.grossProfit),
    yearFixedCosts: total((quarter) => quarter.fixedCosts),
    yearProfit: total((quarter) => quarter.profit),
    firstProfitableQuarter: firstProfitable >= 0 ? firstProfitable : null,
    shortfall,
    cushionMonths,
    cushion,
    moneyNeeded,
    cashOnHand,
    toBorrow: Math.max(0, moneyNeeded - cashOnHand),
  };
}

/** The sections of the builder, in order; `done` says whether a section has its key answers. */
export const PLAN_STEPS = [
  { id: "business", label: "Your business" },
  { id: "customers", label: "Customers and services" },
  { id: "pricing", label: "Pricing and marketing" },
  { id: "startup", label: "Start-up costs" },
  { id: "monthly", label: "Monthly costs" },
  { id: "forecast", label: "First-year sales" },
  { id: "money", label: "Money and goals" },
] as const;

export type PlanStepId = (typeof PLAN_STEPS)[number]["id"];

const filled = (...values: readonly string[]) => values.every((value) => value.trim() !== "");

export function planStepDone(doc: PlanDoc, step: PlanStepId): boolean {
  switch (step) {
    case "business":
      return filled(doc.company, doc.owner, doc.summary);
    case "customers":
      return filled(doc.customers, doc.services);
    case "pricing":
      return filled(doc.marketing) && (planAmount(doc.hourlyRate) ?? 0) > 0;
    case "startup":
      return sum(doc.startup) > 0;
    case "monthly":
      return sum(doc.overhead) > 0;
    case "forecast":
      return calculatePlan(doc).hasForecast;
    case "money":
      return filled(doc.goals);
  }
}

/** How many of the seven sections have their key answers. */
export function planProgress(doc: PlanDoc): number {
  return PLAN_STEPS.filter((step) => planStepDone(doc, step.id)).length;
}

/** One plain sentence on what the forecast says, for the plan and the builder. Empty without a forecast. */
export function planVerdict(numbers: PlanNumbers): string {
  if (!numbers.hasForecast) return "";
  const first = numbers.firstProfitableQuarter;
  const year = numbers.yearProfit >= 0 ? `The first year ends ${planUsd(numbers.yearProfit)} ahead after owner pay.` : `The first year ends ${planUsd(-numbers.yearProfit)} short after owner pay.`;
  if (first === null) return `The business is not yet covering its costs at the end of the first year at these numbers. ${year}`;
  if (first === 0) return `The business covers its costs from the first quarter. ${year}`;
  return `The business starts covering its costs in ${PLAN_QUARTERS[first].toLowerCase()}. ${year}`;
}
