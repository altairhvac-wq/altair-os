/**
 * The Resource Center's own map: paths, section copy and calculator entries.
 *
 * One list drives the hub, the calculators index, the sitemap and the
 * verifier, so a calculator cannot exist in one place and be missing from
 * another. Pure (no imports).
 */

export const RESOURCES_PATH = "/resources";
export const RESOURCES_CALCULATORS_PATH = "/resources/calculators";
export const RESOURCES_TEMPLATES_PATH = "/resources/templates";
/** The flat-rate price list builder: a list tool, not one of the fixed-form calculators. */
export const RESOURCES_FLAT_RATE_PATH = "/resources/flat-rate-price-list";
/** The estimate builder: the Invoice Builder with an estimate's words. */
export const RESOURCES_ESTIMATE_PATH = "/resources/estimate-builder";
/** The good-better-best proposal builder: three options on one page (shared/lib/resources/proposal.ts). */
export const RESOURCES_PROPOSAL_PATH = "/resources/good-better-best-proposal";
/** The business plan builder: seven steps to a printed plan (shared/lib/resources/business-plan.ts). */
export const RESOURCES_BUSINESS_PLAN_PATH = "/resources/hvac-business-plan";
/** The refrigerant leak rate calculator: the two methods in the federal rules (shared/lib/resources/leak-rate.ts). */
export const RESOURCES_LEAK_RATE_PATH = "/resources/refrigerant-leak-rate-calculator";
/** SEER to SEER2 from DOE's own pairs, with the federal minimum by state (shared/lib/resources/seer2.ts). */
export const RESOURCES_SEER2_PATH = "/resources/seer-to-seer2-calculator";
/** Pressure-temperature charts, one page per refrigerant (shared/lib/resources/pt-charts.ts holds the rows). */
export const RESOURCES_PT_CHART_PATH = "/resources/pt-chart";
/** Kept here by hand so this file stays import-free; the verifier holds it to pt-charts.ts. */
export const RESOURCE_PT_CHART_IDS: readonly string[] = ["r-454b", "r-32", "r-410a"];
export function ptChartPath(id: string): string {
  return `${RESOURCES_PT_CHART_PATH}/${id}`;
}
/** Superheat and subcooling for the charted refrigerants. */
export const RESOURCES_SUPERHEAT_PATH = "/resources/superheat-subcooling-calculator";
/** The EPA Section 608 practice test, and one page of every question per section (shared/lib/resources/exam-prep/epa608.ts). */
export const RESOURCES_EPA608_PATH = "/resources/epa-608-practice-test";
/** Kept here by hand so this file stays import-free; the verifier holds it to epa608.ts. */
export const RESOURCE_EPA608_SECTIONS: readonly string[] = ["core", "type-1", "type-2", "type-3"];
export function epa608SectionPath(section: string): string {
  return `${RESOURCES_EPA608_PATH}/${section}`;
}
/** The code other websites paste to show one of the calculators (shared/lib/resources/embeds.ts). */
export const RESOURCES_EMBED_PATH = "/resources/embed";
export const RESOURCES_GUIDES_PATH = "/resources/guides";
export const RESOURCES_LIBRARY_PATH = "/resources/library";
/** Printable forms: the index, and one page per form (shared/lib/resources/forms.ts holds the list). */
export const RESOURCES_FORMS_PATH = "/resources/forms";
/** Kept here by hand so this file stays import-free; the verifier holds it to forms.ts. */
export const RESOURCE_FORM_SLUGS: readonly string[] = ["hvac-tune-up-checklist", "hvac-service-van-stocking-list", "hvac-technician-interview-questions", "hvac-marketing-calendar", "refrigerant-recovery-log", "refrigerant-service-record"];

export type ResourceCalculatorEntry = {
  slug:
    | "labor-rate"
    | "job-profitability"
    | "break-even"
    | "maintenance-agreement"
    | "technician-pay"
    | "callback-cost"
    | "service-call-fee"
    | "hiring-a-technician"
    | "truck-cost"
    | "markup-margin";
  title: string;
  /** One sentence for cards and meta descriptions. */
  description: string;
  /** The question it answers, in the owner's words. Shown on the calculators list and at the top of the tool on a phone. */
  question: string;
  /** What to have open before starting. Shown on the list and above the tool itself. */
  needs: string;
};

export const RESOURCE_CALCULATORS: readonly ResourceCalculatorEntry[] = [
  {
    slug: "labor-rate",
    title: "Quick HVAC labor rate calculator",
    description:
      "The quick version: one technician's billable rate from wage, burden, unbillable hours, overhead and your target margin.",
    question: "What do I have to charge per billable hour so a technician's time actually pays for itself?",
    needs: "A pay stub, your payroll provider's employer-cost report, and last year's Profit and Loss.",
  },
  {
    slug: "job-profitability",
    title: "Job profitability calculator",
    description:
      "See the gross profit, net profit and margin on a single job from its revenue, labor, materials, subcontract and overhead share.",
    question: "Did that job make money once labor, materials and overhead are counted?",
    needs: "One finished job's invoice, timesheets and parts receipts.",
  },
  {
    slug: "break-even",
    title: "HVAC break-even calculator",
    description:
      "Find how many jobs and how much revenue a month it takes to cover your fixed costs.",
    question: "How many jobs a month does it take before the business stops losing money?",
    needs: "Last year's Profit and Loss and your number of jobs a month.",
  },
  {
    slug: "maintenance-agreement",
    title: "Maintenance agreement pricing calculator",
    description:
      "Price a maintenance agreement from what it costs to serve: the visits, the materials, the office time and the repair discount members get.",
    question: "What should a maintenance agreement cost so the visits and the member discount are paid for?",
    needs: "Your labor rate result and what a tune-up uses in time and parts.",
  },
  {
    slug: "technician-pay",
    title: "Technician pay calculator: hourly, flat rate or commission",
    description:
      "Compare one week of technician pay three ways: hourly with overtime, flat rate by book hours, and commission on revenue.",
    question: "Would this week have paid more on hourly, flat rate or commission?",
    needs: "One week's timesheet and the revenue that technician produced.",
  },
  {
    slug: "callback-cost",
    title: "Callback cost calculator",
    description:
      "See what unpaid return trips cost a month and a year, your callback rate, and the billable hours they take off the board.",
    question: "What are free return trips really costing me every month?",
    needs: "Last month's callbacks, jobs finished, and your labor rate result.",
  },
  {
    slug: "service-call-fee",
    title: "HVAC service call fee calculator",
    description:
      "Work out a service call fee from your own labor rate, see whether today's fee covers the visit, and what a low or free call costs a year.",
    question: "What should a service call cost, and is the fee I charge now losing money?",
    needs: "Your labor rate result, the fee you charge now, and last month's service calls.",
  },
  {
    slug: "hiring-a-technician",
    title: "Hiring calculator: can I afford another technician?",
    description:
      "What another technician costs a month, the billed hours a week that pay for them, and the cash the first weeks take while their schedule fills.",
    question: "Can I afford another technician, and how many hours do they have to bill?",
    needs: "The wage you would offer, what one truck costs you a month, and your labor rate result.",
  },
  {
    slug: "truck-cost",
    title: "Service truck cost calculator",
    description:
      "What one service truck costs a month, per working day, per billed hour and per job, and what a day with it parked still costs.",
    question: "What does one truck cost me a day, and is my rate covering it?",
    needs: "The truck's loan and insurance statements, a month of fuel, and last year's repair bills.",
  },
  {
    slug: "markup-margin",
    title: "Markup vs margin calculator",
    description:
      "See the margin your markup really keeps, the price and markup that reach the margin you want, and a markup to margin chart.",
    question: "I add 50% to my cost. Why am I not keeping 50%?",
    needs: "One job's costs (equipment, materials, labor) and the markup you add today.",
  },
];

export function calculatorPath(slug: ResourceCalculatorEntry["slug"]): string {
  return `${RESOURCES_CALCULATORS_PATH}/${slug}`;
}

export function templateDownloadPath(id: string): string {
  return `${RESOURCES_TEMPLATES_PATH}/${id}`;
}

/** Every static Resource Center page, for the sitemap. */
export const RESOURCE_STATIC_PATHS: readonly string[] = [
  RESOURCES_PATH,
  RESOURCES_CALCULATORS_PATH,
  ...RESOURCE_CALCULATORS.map((calculator) => calculatorPath(calculator.slug)),
  RESOURCES_TEMPLATES_PATH,
  RESOURCES_FLAT_RATE_PATH,
  RESOURCES_ESTIMATE_PATH,
  RESOURCES_PROPOSAL_PATH,
  RESOURCES_BUSINESS_PLAN_PATH,
  RESOURCES_LEAK_RATE_PATH,
  RESOURCES_SEER2_PATH,
  RESOURCES_SUPERHEAT_PATH,
  RESOURCES_EPA608_PATH,
  ...RESOURCE_EPA608_SECTIONS.map((section) => `${RESOURCES_EPA608_PATH}/${section}`),
  ...RESOURCE_PT_CHART_IDS.map((id) => `${RESOURCES_PT_CHART_PATH}/${id}`),
  RESOURCES_EMBED_PATH,
  RESOURCES_GUIDES_PATH,
  RESOURCES_LIBRARY_PATH,
  RESOURCES_FORMS_PATH,
  ...RESOURCE_FORM_SLUGS.map((slug) => `${RESOURCES_FORMS_PATH}/${slug}`),
];

export const RESOURCES_HUB_DESCRIPTION =
  "Free HVAC business tools: a labor cost workspace, an invoice builder, pay, break-even and pricing calculators, and templates. No account needed.";

export const CALCULATOR_DISCLAIMER =
  "Estimates only. This calculator is for planning and education; it is not financial, tax or legal advice. Results depend entirely on the numbers you enter. Verify your figures and decisions with your accountant.";
