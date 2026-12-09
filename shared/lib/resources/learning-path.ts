import { RESOURCES_BUSINESS_PLAN_PATH, RESOURCES_ESTIMATE_PATH, RESOURCES_PROPOSAL_PATH, calculatorPath } from "@/shared/lib/resources/catalog";
import { formPath } from "@/shared/lib/resources/forms";
import { INVOICE_BUILDER_PATH, LABOR_WORKSPACE_PATH } from "@/shared/lib/resources/tool-hub";

/**
 * /resources/guides as a learning path: the guides and free tools a new HVAC
 * owner needs, in the order they need them. /insights lists every article by
 * topic; this page is a sequence, and mixes in the tools.
 *
 * ============ ONLY PAGES THAT EXIST ============
 * A guide step names an Insights slug; the page shows it only while the
 * database says that article is published (its title and read time come
 * from the row), and otherwise falls back to the step's tool, or drops the
 * step. Tool steps point at the tool pages shipped in batches 1 and 2. The
 * minutes for a tool are the hub's own "about" estimate (tool-hub.ts).
 *
 * The order follows the start-and-grow guide: the basics, then pricing
 * (rate, service call, agreements, markup), then the month (break-even, job
 * profit), then selling the job, billing, the trucks, the team and the
 * marketing.
 *
 * The page presents it as "Build your HVAC business, step by step" (owner,
 * 2026-12-08: one page that walks through each of the tools in order).
 */

export type PathStage =
  | "Set up"
  | "Price your work"
  | "Know your numbers"
  | "Sell the job"
  | "Get paid"
  | "Run the trucks"
  | "Grow the team"
  | "Fill the schedule";

export type PathLink =
  | { readonly kind: "guide"; readonly slug: string }
  | { readonly kind: "tool"; readonly href: string; readonly title: string; readonly hubId: string };

export type PathStep = {
  readonly id: string;
  readonly stage: PathStage;
  readonly title: string;
  /** What you leave the step with. */
  readonly outcome: string;
  readonly primary: PathLink;
  readonly secondary?: PathLink;
};

export const LEARNING_PATH_STAGES: readonly PathStage[] = [
  "Set up",
  "Price your work",
  "Know your numbers",
  "Sell the job",
  "Get paid",
  "Run the trucks",
  "Grow the team",
  "Fill the schedule",
];

export const LEARNING_PATH: readonly PathStep[] = [
  {
    id: "basics",
    stage: "Set up",
    title: "Get the basics right before the first job",
    outcome: "What to confirm with your state licensing board, what to budget for, and the signs it is time to hire.",
    primary: { kind: "guide", slug: "how-to-start-and-grow-an-hvac-company" },
  },
  {
    id: "plan",
    stage: "Set up",
    title: "Write the plan before you spend the money",
    outcome: "A printed plan with your start-up costs, your break-even, a first-year forecast and the money you need to open.",
    primary: { kind: "tool", href: RESOURCES_BUSINESS_PLAN_PATH, title: "HVAC business plan template", hubId: "hvac-business-plan" },
  },
  {
    id: "rate",
    stage: "Price your work",
    title: "Work out what one billed hour has to cover",
    outcome: "Your break-even and recommended hourly rate, from wages, burden, unbilled time, overhead and margin.",
    primary: { kind: "tool", href: LABOR_WORKSPACE_PATH, title: "HVAC Labor Cost Workspace", hubId: "labor-workspace" },
    secondary: { kind: "tool", href: calculatorPath("labor-rate"), title: "Quick labor rate calculator", hubId: "labor-rate" },
  },
  {
    id: "service-call",
    stage: "Price your work",
    title: "Price the service call from that rate",
    outcome: "A diagnostic fee that covers the visit, and what a cheap or free one really costs you.",
    primary: { kind: "guide", slug: "how-to-price-an-hvac-service-call" },
  },
  {
    id: "agreement",
    stage: "Price your work",
    title: "Price a maintenance agreement",
    outcome: "An agreement price from what the visits and the member discount cost you, for steadier shoulder seasons.",
    primary: { kind: "tool", href: calculatorPath("maintenance-agreement"), title: "Maintenance agreement pricing calculator", hubId: "maintenance-agreement" },
  },
  {
    id: "markup",
    stage: "Price your work",
    title: "Check that your markup keeps the margin you need",
    outcome: "The margin your markup really keeps, and the markup that reaches the margin you want.",
    primary: { kind: "tool", href: calculatorPath("markup-margin"), title: "Markup vs margin calculator", hubId: "markup-margin" },
  },
  {
    id: "break-even",
    stage: "Know your numbers",
    title: "Find how many jobs cover the month",
    outcome: "Your break-even jobs and revenue, and the two levers that move it.",
    primary: { kind: "guide", slug: "hvac-break-even-jobs-per-month" },
    secondary: { kind: "tool", href: calculatorPath("break-even"), title: "Break-even calculator", hubId: "break-even" },
  },
  {
    id: "job-profit",
    stage: "Know your numbers",
    title: "Check what each job really made",
    outcome: "Gross and net profit on one job, and how one callback can turn it into a loss.",
    primary: { kind: "guide", slug: "job-profitability-per-job" },
    secondary: { kind: "tool", href: calculatorPath("job-profitability"), title: "Job profitability calculator", hubId: "job-profitability" },
  },
  {
    id: "proposal",
    stage: "Sell the job",
    title: "Offer three options on the bigger jobs",
    outcome: "A one-page proposal with good, better and best side by side, your recommendation and a line to sign.",
    primary: { kind: "tool", href: RESOURCES_PROPOSAL_PATH, title: "Good-better-best proposal builder", hubId: "good-better-best-proposal" },
    secondary: { kind: "tool", href: RESOURCES_ESTIMATE_PATH, title: "HVAC Estimate Builder", hubId: "estimate-builder" },
  },
  {
    id: "invoice",
    stage: "Get paid",
    title: "Put everything on the invoice",
    outcome: "A line-by-line checklist, from the equipment serial to the way to pay.",
    primary: { kind: "guide", slug: "what-to-put-on-an-hvac-invoice" },
    secondary: { kind: "tool", href: INVOICE_BUILDER_PATH, title: "HVAC Invoice Builder", hubId: "invoice-builder" },
  },
  {
    id: "invoice-gap",
    stage: "Get paid",
    title: "Close the gap between done and billed",
    outcome: "Where finished work waits to be invoiced, and the one number worth tracking.",
    primary: { kind: "guide", slug: "job-completion-to-invoice-gap" },
  },
  {
    id: "truck",
    stage: "Run the trucks",
    title: "Know what each truck costs you",
    outcome: "The cost per working day, per billed hour and per job, and what a parked day still costs.",
    primary: { kind: "tool", href: calculatorPath("truck-cost"), title: "Service truck cost calculator", hubId: "truck-cost" },
  },
  {
    id: "van-stock",
    stage: "Run the trucks",
    title: "Stock every truck the same way",
    outcome: "A stock list by category with how many to carry, and a weekly count that keeps techs out of the supply house.",
    primary: { kind: "tool", href: formPath("hvac-service-van-stocking-list"), title: "HVAC service van stocking list", hubId: "forms" },
  },
  {
    id: "tune-up",
    stage: "Run the trucks",
    title: "Leave a written report on every tune-up",
    outcome: "A one-page visit report with what was checked, the readings and what you recommend.",
    primary: { kind: "tool", href: formPath("hvac-tune-up-checklist"), title: "HVAC tune-up checklist", hubId: "forms" },
  },
  {
    id: "recovery",
    stage: "Run the trucks",
    title: "Log the refrigerant you recover",
    outcome: "The monthly record of refrigerant recovered from equipment you remove, with the items the federal rule names.",
    primary: { kind: "tool", href: formPath("refrigerant-recovery-log"), title: "Refrigerant recovery log", hubId: "forms" },
  },
  {
    id: "afford-hire",
    stage: "Grow the team",
    title: "See whether you can afford the next technician",
    outcome: "What the hire costs a month, the billed hours a week that pay for them, and the cash the first weeks take.",
    primary: { kind: "tool", href: calculatorPath("hiring-a-technician"), title: "Hiring calculator", hubId: "hiring-a-technician" },
  },
  {
    id: "interview",
    stage: "Grow the team",
    title: "Interview every candidate the same way",
    outcome: "Eight questions with what to listen for, a hands-on check and a score to compare candidates.",
    primary: { kind: "tool", href: formPath("hvac-technician-interview-questions"), title: "HVAC technician interview questions and scorecard", hubId: "forms" },
  },
  {
    id: "first-hire",
    stage: "Grow the team",
    title: "Compare pay plans before your first hire",
    outcome: "One real week paid hourly, flat rate and commission, side by side.",
    primary: { kind: "tool", href: calculatorPath("technician-pay"), title: "Technician pay calculator", hubId: "technician-pay" },
    secondary: { kind: "tool", href: calculatorPath("callback-cost"), title: "Callback cost calculator", hubId: "callback-cost" },
  },
  {
    id: "calendar",
    stage: "Fill the schedule",
    title: "Plan the year's marketing a season ahead",
    outcome: "What to promote each month, one job to do, and a short checklist to repeat every month.",
    primary: { kind: "tool", href: formPath("hvac-marketing-calendar"), title: "HVAC marketing calendar", hubId: "forms" },
  },
];
