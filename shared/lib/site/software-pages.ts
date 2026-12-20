import { SAAS_TRIAL_CONFIG } from "@/lib/saas-billing/catalog";
import { formatUsd, pricedPlans } from "@/shared/lib/pricing/plan-calculator";
import { calculatorPath } from "@/shared/lib/resources/catalog";
import type { CallSource } from "@/shared/lib/site/call-request";
import { INVOICE_BUILDER_PATH, LABOR_WORKSPACE_PATH } from "@/shared/lib/resources/tool-hub";
import { INVOICING_COMPARISON } from "@/shared/lib/site/comparison-pages";
import { TECH_SCREENS, type TechScreen } from "@/shared/lib/site/for-techs";
import type { SoftwarePagePath } from "@/shared/lib/site/internal-links";
import { ALTAIR_NOT_YET, type NotYetItem } from "@/shared/lib/site/not-yet";
import { SUPPORT_EMAIL } from "@/shared/lib/site/support";

/**
 * The words on the five software pages: /hvac-software,
 * /hvac-dispatch-software, /hvac-estimating-software,
 * /hvac-invoicing-software and /hvac-quickbooks-integration. Paths, titles and descriptions stay in
 * landing-pages.ts (the middleware and robots read that file at the edge).
 *
 * ============ EVERY CLAIM IS IN THE CODE ============
 * Carried over from the checks recorded in landing-pages.ts and the old
 * invoicing-page.ts (2026-11-17), and re-checked 2026-11-20:
 * - draft invoice when a job with an approved estimate is completed, office
 *   notified: lib/database/services/completion-draft-invoice.ts via
 *   app/actions/jobs.ts;
 * - estimate to invoice, invoice on a job, send, batch send, resend:
 *   app/actions/invoices.ts;
 * - pay-by-link by card on the company's own Stripe account:
 *   app/actions/invoice-payment-links.ts, lib/payments/stripe-checkout.ts;
 * - payments as cash, check, card, ACH or other, in full or in part:
 *   shared/types/invoice-payment.ts, app/actions/invoice-payments.ts;
 * - partially paid and overdue statuses, overdue sweep: shared/types/invoice.ts,
 *   lib/database/services/overdue-invoice-sweep.ts;
 * - approval link with printed name, drawn signature and authorization, the
 *   approval creating the job: shared/components/estimates/
 *   PublicEstimateApprovalForm.tsx, app/actions/estimate-public-approval.ts;
 * - assign and reassign on the board (no drag), map of today's job
 *   addresses (no GPS), unassigned queue by priority: app/actions/dispatch.ts
 *   and the sample-company dispatch screenshot;
 * - Print / Save PDF on estimates and invoices: the detail pages
 *   (window.print), visible in the sample screenshots.
 * What is not built is said out loud, from not-yet.ts.
 *
 * Prices come from the plan catalog, never typed here.
 */

export type ShotId = "estimates" | "dispatch" | "invoicing" | "reporting" | "customer-360";

export type SoftwareStep = { readonly title: string; readonly text: string; readonly shot?: ShotId };
export type SoftwareFeature = { readonly title: string; readonly text: string };
export type SoftwareFaq = { readonly id: string; readonly question: string; readonly answer: string };
export type SoftwareLink = { readonly href: string; readonly title: string; readonly text: string; readonly meta?: string };

export type SoftwarePageContent = {
  readonly path: SoftwarePagePath;
  readonly hero: {
    readonly eyebrow: string;
    readonly headline: string;
    readonly intro: string;
    readonly shot: ShotId;
    /** The demo button in the hero. */
    readonly demoLabel: string;
    /**
     * Phone-story hero (owner, 2026-12-12, invoicing page): when given, these
     * phone captures stand where `shot` would, and `points` are the three
     * check-marks under the intro. For a page whose Google showings are
     * mostly "app" searches, the first screen must say "app" and show a phone.
     */
    readonly screens?: readonly TechScreen[];
    readonly points?: readonly string[];
  };
  readonly demo: { readonly eyebrow: string; readonly heading: string; readonly intro: string; readonly anchor: string };
  /**
   * "On your phone": real captures of the phone view, for a page whose
   * searches are mostly "app" searches. The screens are for-techs.ts's own.
   */
  readonly phone?: {
    /** Anchor id; defaults to "on-your-phone". */
    readonly id?: string;
    readonly eyebrow: string;
    readonly heading: string;
    readonly text: string;
    readonly points: readonly string[];
    /** Phone captures beside the text, or one desktop screenshot (`shot`) when the phones are already in the hero. */
    readonly screens?: readonly TechScreen[];
    readonly shot?: ShotId;
  };
  /** Anchor id for the steps section (keeps an address Google already shows). */
  readonly stepsId?: string;
  /**
   * A short reference block between the steps and the features: what the
   * document this page is about has to carry, with the free tool and guide
   * that go deeper. Answers the question behind the search, not only the
   * product (owner, 2026-12-12: "every trick" to lift the invoicing page).
   */
  readonly guide?: {
    readonly eyebrow: string;
    readonly heading: string;
    readonly intro: string;
    readonly items: readonly { readonly title: string; readonly text: string }[];
    readonly links: readonly { readonly href: string; readonly label: string }[];
  };
  /** A compact side-by-side with the companies on page 1 for this page's searches, from the comparison pages' dated facts. */
  readonly compare?: {
    readonly eyebrow: string;
    readonly heading: string;
    readonly intro: string;
    readonly columns: readonly string[];
    readonly rows: readonly { readonly label: string; readonly cells: readonly string[] }[];
    readonly footnote: string;
    readonly links: readonly { readonly href: string; readonly label: string }[];
  };
  readonly stepsHeading: string;
  readonly steps: readonly SoftwareStep[];
  readonly featuresHeading: string;
  readonly features: readonly SoftwareFeature[];
  readonly notYet: readonly NotYetItem[];
  readonly scopeNote: string;
  readonly faqHeading: string;
  readonly faq: readonly SoftwareFaq[];
  readonly toolsHeading: string;
  readonly tools: readonly SoftwareLink[];
  /**
   * The 10-minute call, just above the closing section: the small step for a
   * visitor who tried the demo and is not ready to sign up. The heading asks
   * this page's own doubt. `source` names the page in the owner's email.
   */
  readonly call: { readonly source: CallSource; readonly heading: string; readonly text: string };
  /**
   * The last section. `text` does not say how long the trial is: the template
   * adds that line, because it is 14 days or the open offer's months.
   */
  readonly closing: { readonly heading: string; readonly text: string };
};

const TRIAL_DAYS = SAAS_TRIAL_CONFIG.durationDays;
const PLANS = pricedPlans();

function planLine(): string {
  return PLANS.map((plan) => {
    const users =
      plan.extraUserMonthlyUsd !== null
        ? `${plan.includedUsers} users, then ${formatUsd(plan.extraUserMonthlyUsd)}/month each`
        : plan.includedUsers === 1
          ? "1 user"
          : `up to ${plan.includedUsers} users`;
    return `${plan.label} ${formatUsd(plan.monthlyPriceUsd)}/month (${users})`;
  }).join(", ");
}

const PRICE_ANSWER = `${planLine()}. Every plan has every feature; plans differ only in how many users they include. Try it free for ${TRIAL_DAYS} days with no credit card.`;

const PHONE_ANSWER =
  "Altair runs in the phone's web browser on iPhone and Android, and you can add it to the home screen so it opens like an app. There is nothing to download from an app store.";

function notYet(...titles: string[]): NotYetItem[] {
  return titles.flatMap((title) => ALTAIR_NOT_YET.filter((item) => item.title === title));
}

const TOOL = {
  invoiceBuilder: {
    href: INVOICE_BUILDER_PATH,
    title: "Free HVAC invoice template",
    text: "The Invoice Builder: equipment, refrigerant, labor, parts and tax on a printable invoice. No sign-up.",
    meta: "Free tool",
  },
  laborWorkspace: {
    href: LABOR_WORKSPACE_PATH,
    title: "HVAC Labor Cost Workspace",
    text: "Your break-even and recommended hourly rate, with a flat-rate price builder.",
    meta: "Free tool",
  },
  jobProfit: {
    href: calculatorPath("job-profitability"),
    title: "Job profitability calculator",
    text: "What one job really made once labor, parts and overhead are counted.",
    meta: "Free tool",
  },
  breakEven: {
    href: calculatorPath("break-even"),
    title: "HVAC break-even calculator",
    text: "How many jobs a month it takes to cover your fixed costs.",
    meta: "Free tool",
  },
  callback: {
    href: calculatorPath("callback-cost"),
    title: "Callback cost calculator",
    text: "What free return trips cost a month and a year, and the hours they take.",
    meta: "Free tool",
  },
  techPay: {
    href: calculatorPath("technician-pay"),
    title: "Technician pay calculator",
    text: "One real week paid hourly, flat rate and commission, side by side.",
    meta: "Free tool",
  },
  agreement: {
    href: calculatorPath("maintenance-agreement"),
    title: "Maintenance agreement calculator",
    text: "Price a maintenance plan from your cost to serve it.",
    meta: "Free tool",
  },
  whatOnInvoice: {
    href: "/insights/what-to-put-on-an-hvac-invoice",
    title: "What to put on an HVAC invoice",
    text: "A line-by-line checklist, from the equipment to the payment terms.",
    meta: "Guide",
  },
  invoiceGap: {
    href: "/insights/job-completion-to-invoice-gap",
    title: "Why invoices lag behind finished jobs",
    text: "Closing the gap between work done and work billed.",
    meta: "Guide",
  },
  serviceCall: {
    href: "/insights/how-to-price-an-hvac-service-call",
    title: "How to price an HVAC service call",
    text: "A worked example that turns your labor rate into a service call fee.",
    meta: "Guide",
  },
  breakEvenGuide: {
    href: "/insights/hvac-break-even-jobs-per-month",
    title: "HVAC break-even: how many jobs a month?",
    text: "What the break-even number means and how to move it.",
    meta: "Guide",
  },
  startAndGrow: {
    href: "/insights/how-to-start-and-grow-an-hvac-company",
    title: "How to start and grow an HVAC company",
    text: "Pricing, first customers, your first hire and cash flow through the seasons.",
    meta: "Guide",
  },
} as const satisfies Record<string, SoftwareLink>;

// ------------------------------------------------------------------ invoicing

const INVOICING: SoftwarePageContent = {
  path: "/hvac-invoicing-software",
  // 2026-12-12 (owner): the phone story IS the hero. 475 of this page's 774 Google
  // showings in 28 days were "hvac invoicing app", "hvac invoice app" and "hvac billing
  // app", and the page opened with "software" and a desktop screenshot; the phone section
  // sat a full screen down. The first screen now says "app", shows the phone, and answers
  // the three things that searcher asks: does it run on my tech's phone, can my customer
  // pay from it, can I try it. The office screenshot moved to the section below the demo.
  hero: {
    eyebrow: "HVAC invoicing app",
    headline: "HVAC invoicing app: the tech finishes the job on their phone, the customer pays from a link.",
    intro:
      "Altair runs in the phone's web browser on iPhone and Android, with nothing to download from an app store. Marking the job complete drafts the invoice, with the customer, the address and the approved estimate already on it. The office sends it, and the customer pays by card from the link.",
    shot: "invoicing",
    screens: [TECH_SCREENS[1], TECH_SCREENS[2]],
    points: [
      "Works on the technician's own phone: add it to the home screen and it opens like an app.",
      "The customer opens the payment link on their phone and pays by card, with no account and no app.",
      "The same system on a phone, a tablet or the office computer: one sign-in, one record of the job.",
    ],
    demoLabel: "Try the invoicing demo",
  },
  demo: {
    eyebrow: "Try it, no sign-up",
    heading: "Invoice a finished job in four steps.",
    intro:
      "A sample service call, start to paid: complete the job, review the draft the estimate became, send it, then take the money from the link or record a check. Change any line and the invoice follows.",
    anchor: "invoicing-demo",
  },
  // The office side, with the desktop screenshot that used to open the page.
  phone: {
    id: "in-the-office",
    eyebrow: "In the office",
    heading: "The office gets the invoice drafted, not a pile of notes to type up.",
    text: "When the technician marks the job complete, the draft invoice is already waiting: the approved lines, the customer and the address, with the tax and the due date filled from your settings. Review it and send it, one at a time or the day's batch at once.",
    points: [
      "Every payment lands on the invoice, whether it came from the link or was a check taken at the door.",
      "Sent and partly paid invoices turn overdue on their own when the due date passes, and resending is one click.",
      "The customer's record shows their jobs, estimates, invoices and payments in one place.",
    ],
    shot: "invoicing",
  },
  guide: {
    eyebrow: "What an HVAC invoice has to carry",
    heading: "The invoice your tech sends from the app has everything on it a customer, a bookkeeper or an inspector will ask for.",
    intro: "An HVAC invoice is more than a total. These are the lines that belong on it; Altair fills most of them from the job itself.",
    items: [
      { title: "Your company and license", text: "Name, phone, address and your contractor license number, the same on every invoice, set once in Settings." },
      { title: "The customer and the service address", text: "Who is billed and where the work was done, when they are not the same place." },
      { title: "The equipment", text: "Make, model and serial of what was worked on, so the next visit and the warranty claim have it." },
      { title: "Refrigerant added", text: "Type and pounds, which EPA Section 608 asks you to keep a record of for larger systems." },
      { title: "Labor, parts and the diagnostic", text: "Each as its own line with a quantity and a rate, marked taxable or not, from your price book." },
      { title: "Tax, terms and how to pay", text: "Sales tax on the taxable lines, the due date from your terms, and the payment link or where to send a check." },
    ],
    links: [
      { href: "/insights/hvac-invoice-template", label: "Free HVAC invoice template and builder" },
      { href: "/insights/what-to-put-on-an-hvac-invoice", label: "What to put on an HVAC invoice, line by line" },
    ],
  },
  // The competitor names and facts come from comparison-pages.ts (dated, sourced) and are
  // never typed here: verify-pricing-calculator.mjs keeps product copy free of them.
  compare: {
    eyebrow: "How it compares",
    heading: INVOICING_COMPARISON.heading,
    intro: INVOICING_COMPARISON.intro,
    columns: INVOICING_COMPARISON.columns,
    rows: INVOICING_COMPARISON.rows,
    footnote: `${INVOICING_COMPARISON.footnote} Checked ${INVOICING_COMPARISON.checkedOn}.`,
    links: INVOICING_COMPARISON.links,
  },
  stepsHeading: "From the finished job to the paid invoice, in five steps.",
  steps: [
    {
      title: "The customer approves the estimate",
      text: "Build the estimate from your price book and send a link. The customer approves and signs on their phone, and the approved estimate becomes the job, so the price they agreed to travels with the work.",
      shot: "estimates",
    },
    {
      title: "The job is done, and the invoice is already drafted",
      text: "When a job with an approved estimate is marked complete, a draft invoice is created from that estimate and the office is told it is ready. No estimate? Create an invoice on any job, or convert an approved estimate yourself.",
    },
    {
      title: "Review it and send it",
      text: "Check the lines, the tax and the due date, then email the invoice to the customer. Send one when it is ready, or the day's batch at once. Print it or save it as a PDF when a customer wants paper.",
    },
    {
      title: "The customer pays from a link, or you record the payment",
      text: "With your Stripe account connected, the customer opens the link and pays by card, with no account and no app. Cash, check, card or ACH taken at the door is recorded against the invoice, in full or in part, so the balance is always right.",
      shot: "invoicing",
    },
    {
      title: "Overdue shows up on its own",
      text: "Sent and partly paid invoices turn overdue when their due date passes. The reports show what was collected, what is outstanding and what is past due, and resending an invoice is one click.",
      shot: "reporting",
    },
  ],
  featuresHeading: "Every part of HVAC invoicing and billing, feature by feature.",
  features: [
    { title: "Invoice from the job", text: "Completing a job with an approved estimate drafts the invoice from it, with the customer, address and job attached." },
    { title: "Invoice from an estimate", text: "Convert an approved estimate into its invoice, so the number the customer agreed to is the number they are billed." },
    { title: "Price-book lines", text: "Services, parts and labor with quantity, rate and amount, picked from your price book or typed, each marked taxable or not." },
    { title: "Tax, terms and due dates", text: "Sales tax from your default rate on the taxable lines, and a due date set from the payment terms you choose in Settings." },
    { title: "Your standard invoice note", text: "Warranty, terms and a thank-you set once in Settings and printed on every invoice." },
    { title: "Send one, or the day's batch", text: "Email an invoice when it is ready, send a batch at once, and resend when a customer asks." },
    { title: "Pay by link", text: "With your own Stripe account connected, the customer pays by card from the link in the email. Altair never stores card numbers." },
    { title: "Record any payment", text: "Cash, check, card, ACH or other, in full or in part. The invoice shows what is paid and what is still owed." },
    { title: "Statuses that stay current", text: "Draft, sent, partially paid, paid and overdue, with overdue applied on its own when the due date passes." },
    { title: "Money reports", text: "Collected, outstanding and overdue for the last 7, 30 or 90 days or the year to date." },
    { title: "Print or save as PDF", text: "Every invoice has a Print / Save PDF button for customers who want paper." },
    { title: "The customer's full history", text: "Each customer record shows their jobs, estimates, invoices, payments and the equipment on site." },
  ],
  notYet: notYet("QuickBooks Desktop, Xero or other accounting sync", "Automatic payment-reminder emails"),
  scopeNote:
    "Card payments run through your own Stripe account; Altair never stores card numbers. The overdue list is the reminder today, and resending an invoice is one click.",
  faqHeading: "What owners ask about invoicing in Altair.",
  faq: [
    {
      id: "what-is",
      question: "What is HVAC invoicing software?",
      answer:
        "Software that turns the work your technicians finish into a bill, sends it to the customer, takes or records the payment, and shows who still owes you. In Altair Operating System the invoice is made from the job record, so the customer, the address and the approved estimate are already on it.",
    },
    {
      id: "job-to-invoice",
      question: "How does a finished job become an invoice?",
      answer:
        "When a job with an approved estimate is marked complete, Altair creates a draft invoice from that estimate and tells the office it is ready. You can also convert an approved estimate into an invoice yourself, or create an invoice on any job. Review it, then send it.",
    },
    {
      id: "pay-online",
      question: "Can customers pay an invoice online?",
      answer:
        "Yes, once you connect your Stripe account in Settings. The customer opens the payment link and pays by card, with no account and no app. The money goes to your Stripe account, and Altair never stores card numbers.",
    },
    {
      id: "record-payments",
      question: "Can I record cash, check and partial payments?",
      answer:
        "Yes. Record a payment against the invoice as cash, check, card, ACH or other, in full or in part. The invoice shows what has been paid and what is still owed, and it is marked paid when the balance reaches zero.",
    },
    { id: "app", question: "Is there an HVAC invoicing app for my phone?", answer: PHONE_ANSWER },
    {
      id: "billing",
      question: "Is this HVAC billing software too?",
      answer:
        "Yes. Billing and invoicing are the same job here: the finished job becomes the invoice, the customer pays by card from a link or you record cash and checks against it, and the reports show what is collected, outstanding and overdue.",
    },
    {
      id: "reminders",
      question: "Does it send automatic payment reminders?",
      answer:
        "Not yet. Sent and partly paid invoices turn overdue when their due date passes, the reports show what is past due, and resending an invoice to the customer is one click.",
    },
    {
      id: "quickbooks",
      question: "Does it sync with QuickBooks?",
      answer:
        "With QuickBooks Online, yes, on every plan. Once an owner connects it in Settings, customers, price book items, invoices and payments go to your QuickBooks company as they are recorded. Expenses stay in Altair. QuickBooks Desktop is not supported yet.",
    },
    {
      id: "pdf",
      question: "Can I print an invoice or save it as a PDF?",
      answer:
        "Yes. Every invoice has a Print / Save PDF button that opens your browser's print dialog, where you can print it or save it as a PDF.",
    },
    { id: "price", question: "How much does it cost?", answer: PRICE_ANSWER },
    {
      id: "trades",
      question: "Is it only for HVAC companies?",
      answer:
        "It was built by an HVAC company owner for heating and air conditioning companies first. Plumbing, electrical and other field service trades invoice the same way.",
    },
  ],
  toolsHeading: "Get the numbers on the invoice right.",
  tools: [TOOL.invoiceBuilder, TOOL.laborWorkspace, TOOL.whatOnInvoice, TOOL.invoiceGap, TOOL.jobProfit],
  call: {
    source: "invoicing",
    heading: "Not sure it fits how you bill? Ask the person who built it.",
    text: "Ten minutes on the phone. Describe how a finished job becomes an invoice at your shop today, and you will hear where this would save time and where it would not.",
  },
  closing: {
    heading: "Bill your next finished job from it.",
    text: "Invoice from the job, send the link, record the payment. If that took less time than today, you have your answer.",
  },
};

// ------------------------------------------------------------------ estimating

const ESTIMATING: SoftwarePageContent = {
  path: "/hvac-estimating-software",
  hero: {
    eyebrow: "HVAC estimating software",
    headline: "HVAC estimating software that turns phone approvals into jobs.",
    intro:
      "The slow part of estimating is not writing the number. It is the days of chasing after you send it. Altair builds the estimate from your price book, sends a link the customer approves and signs on their phone, and turns the approved estimate into the job and then the invoice.",
    shot: "estimates",
    demoLabel: "Try the estimate demo",
  },
  demo: {
    eyebrow: "Try it, no sign-up",
    heading: "Price a repair, send it, and get it signed.",
    intro:
      "The price book is the flat-rate builder from the free Labor Cost Workspace: book hours times your labor rate plus parts with markup. Build the estimate, send it, sign it on the customer's phone and watch it become a job.",
    anchor: "estimating-demo",
  },
  stepsHeading: "From price book to approved job, in five steps.",
  steps: [
    {
      title: "Build it from your price book",
      text: "Your parts, labor and services with your prices, so estimates are built from a list instead of from memory. Write it at the desk, or let the technician build it on site from the job they are standing at.",
    },
    {
      title: "Send a link, or approve on site",
      text: "The customer opens the estimate on their phone, with no account and no app. When they are standing next to the technician, they approve on the technician's phone instead.",
    },
    {
      title: "The customer approves and signs",
      text: "A printed name, a signature drawn with a finger and a box to authorize the work. The approval is saved with the estimate.",
      shot: "estimates",
    },
    {
      title: "The approved estimate becomes the job",
      text: "The approval creates the job with the estimate attached, ready for the dispatch board. Nothing is re-entered.",
      shot: "dispatch",
    },
    {
      title: "The job becomes the invoice",
      text: "When the work is done, the approved lines become the draft invoice, and with Stripe connected the customer pays from a link.",
      shot: "invoicing",
    },
  ],
  featuresHeading: "Every part of HVAC estimating, feature by feature.",
  features: [
    { title: "Price book", text: "Your parts, labor and services with your prices, ready to pick from." },
    { title: "Office or field", text: "Build the estimate at the desk, or on site on the technician's phone." },
    { title: "Approval link", text: "The customer opens the estimate on their phone and approves it. No account, no app, no printing." },
    { title: "Signature and authorization", text: "Printed name, a drawn signature and an authorization box, saved with the approval." },
    { title: "Approve on site", text: "Hand the technician's phone to the customer and they sign there." },
    { title: "Valid-until date", text: "Each estimate shows how long it is valid, and approval links expire after a set time." },
    { title: "Becomes the job", text: "Approval creates the job with the estimate attached, ready for the board." },
    { title: "Becomes the invoice", text: "Convert the approved estimate into its invoice, or let the completed job draft it." },
    { title: "Print or save as PDF", text: "Every estimate has a Print / Save PDF button for customers who want paper." },
    { title: "Close rate in the reports", text: "The reports show your estimate close rate next to collected and outstanding money." },
  ],
  notYet: notYet("Good, better, best options on an estimate"),
  scopeNote:
    "Approval links are tied to one estimate and expire after a set time. Flat-rate prices come from the numbers you put in your price book; the free Labor Cost Workspace helps you set them.",
  faqHeading: "What owners ask about estimating in Altair.",
  faq: [
    {
      id: "what-is",
      question: "What is HVAC estimating software?",
      answer:
        "Software for pricing a job and getting the customer's yes. In Altair Operating System you build the estimate from your price book, send a link the customer approves and signs on their phone, and the approved estimate becomes the scheduled job and later the invoice.",
    },
    {
      id: "approve",
      question: "How does the customer approve an estimate?",
      answer:
        "They open the link on their phone, read the estimate, type their name, draw a signature with a finger and tick the box authorizing the work. They need no account and no app. If they are with the technician, they can approve on the technician's phone instead.",
    },
    {
      id: "field",
      question: "Can technicians build estimates in the field?",
      answer:
        "Yes. A technician can build the estimate on site from the job they are on, using the same price book as the office.",
    },
    {
      id: "flat-rate",
      question: "Can I use flat-rate pricing?",
      answer:
        "Yes. Put your flat-rate prices in the price book and estimates are built from them. To work out what those prices should be, the free Labor Cost Workspace turns your wages, overhead and margin into a labor rate and a flat-rate price for each task.",
    },
    {
      id: "after",
      question: "What happens after the customer approves?",
      answer:
        "The approval is saved with the signature, and the approved estimate becomes the job with the estimate attached, ready to schedule on the dispatch board. When the job is done, the same lines become the invoice.",
    },
    {
      id: "options",
      question: "Can I show good, better and best options?",
      answer:
        "Not yet. One estimate carries one set of line items that the customer approves. If you want to offer two choices today, send two estimates.",
    },
    { id: "app", question: "Is there an estimating app for my phone?", answer: PHONE_ANSWER },
    { id: "price", question: "How much does it cost?", answer: PRICE_ANSWER },
  ],
  toolsHeading: "Set prices worth sending.",
  tools: [TOOL.laborWorkspace, TOOL.serviceCall, TOOL.jobProfit, TOOL.agreement, TOOL.invoiceBuilder],
  call: {
    source: "estimating",
    heading: "Not sure it fits how you quote? Ask the person who built it.",
    text: "Ten minutes on the phone. Describe how a quote goes out and comes back approved at your shop today, and you will hear where this would help and where it would not.",
  },
  closing: {
    heading: "Send your next estimate from it.",
    text: "If the approval comes back faster, you have your answer.",
  },
};

// ------------------------------------------------------------------ dispatch

const DISPATCH: SoftwarePageContent = {
  path: "/hvac-dispatch-software",
  hero: {
    eyebrow: "HVAC dispatch software",
    headline: "HVAC dispatch software: one board for the whole day.",
    intro:
      "Dispatch in Altair is not a separate tool bolted onto a calendar. The job on the board is the job the technician opens on their phone, the one the estimate came from, and the one the invoice will be made from.",
    shot: "dispatch",
    demoLabel: "Try the dispatch demo",
  },
  demo: {
    eyebrow: "Try it, no sign-up",
    heading: "Run a sample day: assign, move and refresh.",
    intro:
      "Three technicians, nine jobs and an unassigned queue. Pick a job and give it to someone, move one when the day changes, then check what each technician's phone shows.",
    anchor: "dispatch-demo",
  },
  stepsHeading: "How a job moves through dispatch.",
  steps: [
    {
      title: "The job lands on the board",
      text: "An approved estimate becomes a job, or the office creates one from a call. It waits in the unassigned queue, sorted by priority, until someone takes it.",
    },
    {
      title: "See the day at a glance",
      text: "Today's jobs on a timeline with one row per technician, the job addresses on a map of your service area, and the unassigned queue beside it.",
      shot: "dispatch",
    },
    {
      title: "Assign and reassign",
      text: "Put a job on a technician, take it off, or give it to someone else when the day changes. The job stays linked to the customer and the job record.",
    },
    {
      title: "The technician opens it on their phone",
      text: "Each technician sees only their own jobs, with the customer, the address and the equipment on site. A change shows the next time they open or refresh their jobs.",
    },
    {
      title: "Done means ready to bill",
      text: "When a job with an approved estimate is marked complete, the draft invoice is created from it and the office is told.",
      shot: "invoicing",
    },
  ],
  featuresHeading: "Every part of HVAC dispatch, feature by feature.",
  features: [
    { title: "The day's board", text: "Every scheduled job for the day on a timeline, one row per technician." },
    { title: "Unassigned queue", text: "Jobs waiting for a technician, sorted by priority, beside the board." },
    { title: "Assign and reassign", text: "Give a job to a technician, take it off, or move it, without retyping anything." },
    { title: "A map of the work", text: "Today's job addresses on a map of your service area, so close jobs are easy to group." },
    { title: "Today's counts", text: "Jobs today, in progress and completed at the top of the board." },
    { title: "The week's schedule", text: "A calendar of what is booked for the days ahead, next to the board for today." },
    { title: "Technician phone view", text: "Each technician's own jobs with the customer, address and equipment on site." },
    { title: "Time clock", text: "Technicians clock in and out, and shift and job hours sit next to the jobs they belong to." },
    { title: "One record", text: "The customer, the approved estimate and the invoice are the same record the board shows." },
  ],
  notYet: notYet("Drag-and-drop scheduling", "Automatic routing or live GPS", "An app in the App Store or Google Play"),
  scopeNote:
    "The board assigns and reassigns by technician. It does not route a whole day automatically; a dispatcher still decides who goes where.",
  faqHeading: "What owners ask about dispatch in Altair.",
  faq: [
    {
      id: "what-is",
      question: "What is HVAC dispatch software?",
      answer:
        "Software for deciding which technician goes to which job, and getting the job to them. In Altair Operating System the day's jobs sit on one board with a row per technician, you assign and reassign them, and each technician opens their own jobs on their phone.",
    },
    {
      id: "drag",
      question: "Can I drag jobs around the board?",
      answer:
        "Not yet. You assign, reassign or unassign a job by choosing the technician, and its booked time stays the same. Drag-and-drop scheduling is on the list of things Altair does not do yet.",
    },
    {
      id: "gps",
      question: "Does it track trucks or route the day?",
      answer:
        "No. The map shows today's job addresses so you can see which jobs sit close together, not where the trucks are, and it does not plan routes. A dispatcher decides who goes where.",
    },
    {
      id: "phone",
      question: "How do technicians see their jobs?",
      answer: `Each technician signs in on their phone and sees only their own jobs for the day, with the customer, the address and the equipment. A change on the board shows the next time they open or refresh the list. ${PHONE_ANSWER}`,
    },
    {
      id: "small",
      question: "Is it worth it for a small shop?",
      answer:
        "The board earns its keep once more than one person is in the field. A one-person shop still gets the schedule, the phone view and the job record that becomes the invoice, on the one-user plan.",
    },
    { id: "price", question: "How much does it cost?", answer: PRICE_ANSWER },
  ],
  toolsHeading: "Plan the day around the numbers.",
  tools: [TOOL.breakEven, TOOL.callback, TOOL.techPay, TOOL.breakEvenGuide, TOOL.laborWorkspace],
  call: {
    source: "dispatch",
    heading: "Not sure it fits how you run the day? Ask the person who built it.",
    text: "Ten minutes on the phone. Describe a normal day: who takes the calls, who hands out the work and how the technicians hear about it. You will hear where this would help and where it would not.",
  },
  closing: {
    heading: "Run tomorrow's board on it.",
    text: "One day of real jobs tells you more than any demo.",
  },
};

// ------------------------------------------------------------------ the whole system

const BUSINESS: SoftwarePageContent = {
  path: "/hvac-software",
  hero: {
    eyebrow: "HVAC business software",
    headline: "Software for running an HVAC company, from the first call to the paid invoice.",
    intro:
      "Altair keeps the customer, the job, the technician and the money on one record. The office and the field see the same day, and nothing is retyped into a second tool.",
    shot: "customer-360",
    demoLabel: "Follow one job through it",
  },
  demo: {
    eyebrow: "Follow one job",
    heading: "One job, five stops, one record.",
    intro:
      "Click through the life of a job in the real product, shown with a sample company. Each stop opens the page and the hands-on demo for that part of the work.",
    anchor: "journey",
  },
  // Search Console shows /hvac-software#onboarding; the trial steps keep the anchor.
  stepsId: "onboarding",
  stepsHeading: `${TRIAL_DAYS} days with the whole system. Then decide.`,
  steps: [
    { title: "Create your account", text: "Name, company, email, password. No card." },
    { title: "Confirm your email", text: "One link in your inbox opens your workspace." },
    {
      title: "Look around with sample data, or bring a real job",
      text: "Load sample customers and jobs from Settings and clear them in one step, or take one real job from estimate to paid invoice. That is the test that matters.",
    },
    {
      title: "Choose a plan, or let it end",
      text: "On the last day nothing is charged. Pick a plan and add a card to keep going; otherwise the trial ends and your records stay put.",
    },
  ],
  featuresHeading: "The whole job, in the order it happens.",
  features: [
    { title: "Leads", text: "Log every call and web inquiry as a lead with a next step, so nothing waits in a voicemail." },
    {
      title: "Requests from your own website",
      text: "Turn on the website form and requests from your site land in your leads, marked Website, with an email to you. Paste one code into Wix, Squarespace or WordPress, or share your request page link.",
    },
    { title: "Customers and their equipment", text: "One record per customer: contacts, addresses, the units on site, service history, estimates and invoices." },
    { title: "Jobs and dispatch", text: "Scope the job, put it on the board, assign the technician, and move it when the day changes." },
    { title: "A technician view for the field", text: "Technicians open the day's jobs on their phone, see the customer and the equipment, and record what they did." },
    { title: "Estimates customers approve from their phone", text: "Build the estimate, send a link, and get the approval back without chasing. Approved work becomes the job." },
    { title: "Invoices and payment links", text: "Completed work becomes the invoice with the job attached. With Stripe connected, customers pay from the link." },
    { title: "Time clock, timesheets and expenses", text: "Shift and job hours and receipts live next to the jobs they belong to. Approve each technician's timesheet for the month, ready for your payroll provider." },
    { title: "Reports", text: "Revenue, job activity and team performance from the same records your team works in, not a spreadsheet export." },
    { title: "A one-on-one setup call", text: "Every plan includes a setup call on Zoom, booked from your workspace." },
  ],
  notYet: notYet("QuickBooks Desktop, Xero or other accounting sync", "A built-in phone system", "Automatic routing or live GPS", "Importing equipment or job history"),
  scopeNote:
    "Built by an HVAC company owner, for HVAC companies first. Plumbing, electrical and other field service trades run on the same workflow.",
  faqHeading: "What owners ask before they switch.",
  faq: [
    {
      id: "what-is",
      question: "What is HVAC business software?",
      answer:
        "One system for the whole job: the lead, the customer and their equipment, the estimate, the schedule, the technician's day, the invoice and the payment, and the reports that come from all of it. Altair Operating System keeps all of it on one record.",
    },
    {
      id: "included",
      question: "What is included?",
      answer:
        "Leads, a request form for your own website, customers and equipment, estimates with phone approval, jobs and dispatch, the technician phone view, invoices and payment links, time clock, timesheets and expenses, reports and a one-on-one setup call. Every plan includes all of it.",
    },
    {
      id: "import",
      question: "Can I bring my customers over?",
      answer:
        "Yes. Customers, the price book and unpaid invoices import from the CSV or Excel files your current software, QuickBooks or a spreadsheet exports. Past jobs and equipment do not come across. The export steps for each app are at altair-op.com/switch.",
    },
    {
      id: "sample-data",
      question: "Can I look around before adding my own customers?",
      answer:
        "Yes. From Settings you can load a full set of sample customers, jobs, estimates and invoices, try everything, then clear them in one step before adding your own.",
    },
    {
      id: "website-form",
      question: "Can customers request service from my website?",
      answer:
        "Yes. An owner or admin turns on the website form in Settings, then Integrations. You get a request page link, a code to paste into Wix, Squarespace, WordPress or GoDaddy, and a plain form for any site. Each request lands in your leads, marked Website, with the page it came from, and owners and admins get an email. It has spam protection built in, and you can limit it to your own website.",
    },
    { id: "phone", question: "Is there a phone app?", answer: PHONE_ANSWER },
    {
      id: "data-out",
      question: "Can I get my data out if I leave?",
      answer: `Yes. Your data is yours. An owner or admin can download every record in the workspace as one file from Settings, during the trial or while subscribed. If your access has already ended, email ${SUPPORT_EMAIL} and we send you the file.`,
    },
    { id: "price", question: "How much does it cost?", answer: PRICE_ANSWER },
  ],
  toolsHeading: "Check your numbers before you decide anything.",
  tools: [TOOL.laborWorkspace, TOOL.invoiceBuilder, TOOL.breakEven, TOOL.jobProfit, TOOL.startAndGrow],
  call: {
    source: "software",
    heading: "Not sure it fits your shop? Ask the person who built it.",
    text: "Ten minutes on the phone. Describe one of your jobs from the first call to the payment, and you will hear where this would help and where it would not.",
  },
  closing: {
    heading: "Run one real job through it this week.",
    text: "Estimate, approval, dispatch, invoice, payment. If it holds up on a real job, it will hold up on the rest.",
  },
};

/**
 * /hvac-quickbooks-integration. Every claim is in docs/product/QUICKBOOKS_ONLINE.md
 * and the code it names (re-checked 2026-11-28, the day it went live):
 * - Connect on Intuit's page, owner or admin only: app/actions/quickbooks.ts
 *   (assertIntegrationsManagementAccess), QuickBooksPanel "Connect QuickBooks";
 * - the three questions and "Start sending": QuickBooksSetupForm;
 * - customers matched by email, then name, before one is created; items and
 *   customers created on first use: lib/accounting/engine.ts;
 * - invoices once they leave draft, edits and voids follow; payments linked,
 *   into the account picked at setup: engine.ts, docs;
 * - QuickBooks' total compared with Altair's, differences to "Needs
 *   attention": engine.ts, QuickBooksPanel;
 * - sent right after the change, plus the daily job: lib/accounting/run.ts,
 *   app/api/cron/accounting-sync;
 * - "In QuickBooks · sent ..." on the invoice: InvoiceQuickBooksLabel;
 * - keys encrypted, deleted at disconnect, what is in QuickBooks stays:
 *   lib/accounting/connection.ts;
 * - card processing fees are not sent (no fee line in payloads.ts).
 */
const QUICKBOOKS: SoftwarePageContent = {
  path: "/hvac-quickbooks-integration",
  hero: {
    eyebrow: "QuickBooks Online, on every plan",
    headline: "HVAC software that sends your invoices to QuickBooks Online.",
    intro:
      "Your bookkeeper should not be retyping invoices. Connect your QuickBooks Online company to Altair Operating System once, answer three questions, and from then on every customer, invoice and payment you record in Altair reaches your books on its own. Altair only sends. It never changes anything you made in QuickBooks.",
    shot: "invoicing",
    demoLabel: "Try the QuickBooks demo",
  },
  demo: {
    eyebrow: "Try it, no sign-up",
    heading: "Connect once. Then just send invoices.",
    intro:
      "Connect a sample company, answer the same three questions the product asks, send an invoice and record the payment. The right side lists what reaches QuickBooks at each step.",
    anchor: "quickbooks-demo",
  },
  stepsHeading: "From Connect to your books, in five steps.",
  steps: [
    {
      title: "Press Connect QuickBooks",
      text: "An owner or admin opens Settings, then Integrations, and presses Connect QuickBooks. You sign in on Intuit's own page and choose your company. Altair never sees your QuickBooks password.",
    },
    {
      title: "Answer three questions",
      text: "Where should Altair start: from today, or from today plus the invoices still unpaid? Which income account should your work count toward? Where should payments land? Nothing is sent until you press Start sending.",
    },
    {
      title: "Work the way you already do",
      text: "Send invoices and record payments in Altair as usual. Each one goes to QuickBooks right away, with the customer and the price book items it needs. A customer already in QuickBooks is matched by email, then by name, so you do not get a second copy.",
      shot: "invoicing",
    },
    {
      title: "See it on the invoice",
      text: "Each invoice shows In QuickBooks with the time it was sent. An edit updates the same invoice in QuickBooks, a void voids it, and a payment is applied to it, so the balance matches in both places.",
    },
    {
      title: "Anything QuickBooks refuses is listed in plain words",
      text: "If QuickBooks turns something down, or its total differs from Altair's (usually sales tax), the record goes on a Needs attention list with the reason. Fix it, then send it again with one button. Money is never changed quietly.",
    },
  ],
  featuresHeading: "What reaches QuickBooks Online, and how.",
  features: [
    { title: "Customers, without duplicates", text: "Matched to an existing QuickBooks customer by email, then by name, before a new one is made." },
    { title: "Price book items", text: "Created in QuickBooks the first time an invoice uses them, under the income account you chose." },
    { title: "Invoices", text: "Sent once they leave draft. Edits and voids in Altair follow to the same invoice in QuickBooks." },
    { title: "Payments", text: "Cash, check and card payments, applied to their invoice and placed in the account you picked." },
    { title: "Sales tax checked", text: "QuickBooks' total is compared with Altair's after every invoice. A difference is flagged, not hidden." },
    { title: "Right away, and every day", text: "Records go as soon as they change. A daily run catches anything that could not go the first time." },
    { title: "Start where you like", text: "From today, or from today plus your unpaid invoices, so nothing your bookkeeper already entered is sent twice." },
    { title: "One way, and safe", text: "Altair only sends. It never edits or deletes a record somebody made in QuickBooks." },
    { title: "Keys kept locked", text: "The connection key is encrypted. Disconnect, and it is deleted at once. What is already in QuickBooks stays there." },
    { title: "On every plan", text: "No add-on and no higher tier. Every plan includes the QuickBooks Online connection." },
  ],
  notYet: notYet("QuickBooks Desktop, Xero or other accounting sync"),
  scopeNote:
    "One way, from Altair to QuickBooks Online. Expenses, timesheets and card processing fees stay in Altair; record fees in QuickBooks as you do today. QuickBooks Desktop is not supported.",
  faqHeading: "QuickBooks questions, answered.",
  faq: [
    {
      id: "desktop",
      question: "Does it work with QuickBooks Desktop?",
      answer: "No. It works with QuickBooks Online only. QuickBooks Desktop is not supported yet.",
    },
    {
      id: "cost",
      question: "Does the QuickBooks connection cost extra?",
      answer: `No. Every plan includes it. ${PRICE_ANSWER}`,
    },
    {
      id: "duplicates",
      question: "Will it create duplicate customers in QuickBooks?",
      answer:
        "It looks first. A customer already in QuickBooks is matched by email address, then by name, and Altair links to it instead of making a new one.",
    },
    {
      id: "already-entered",
      question: "My bookkeeper already entered our open invoices. Will they be sent twice?",
      answer:
        "Not if you choose From today only when you connect. Then only invoices and payments from that day on are sent. Choose From today, plus invoices still unpaid if your open invoices are not in QuickBooks yet.",
    },
    {
      id: "sales-tax",
      question: "What happens with sales tax?",
      answer:
        "Altair sends the tax on each invoice and checks that QuickBooks reached the same total. If QuickBooks works it out differently, the invoice goes on the Needs attention list with both numbers, so you can fix it rather than find it at tax time.",
    },
    {
      id: "changes",
      question: "Can Altair change or delete things in my QuickBooks?",
      answer:
        "It only touches what it sent: an edit or void in Altair updates the matching invoice. It never edits or deletes a record somebody made in QuickBooks.",
    },
    {
      id: "who",
      question: "Who can connect QuickBooks?",
      answer:
        "The owner or an admin of the Altair company, signed in to QuickBooks as an admin of the QuickBooks company. Technicians do not see the connection.",
    },
    {
      id: "disconnect",
      question: "What happens if I disconnect?",
      answer:
        "Sending stops at once, and Altair's access key to your QuickBooks is cancelled and deleted. Everything already in QuickBooks stays there. You can connect again whenever you like.",
    },
  ],
  toolsHeading: "Get the numbers right before they reach the books.",
  tools: [TOOL.invoiceBuilder, TOOL.whatOnInvoice, TOOL.invoiceGap, TOOL.jobProfit, TOOL.breakEven],
  call: {
    source: "quickbooks",
    heading: "Not sure it fits your books? Ask the person who built it.",
    text: "Ten minutes on the phone. Describe how invoices and payments reach QuickBooks at your shop today, and you will hear what would come across on its own and what would not.",
  },
  closing: {
    heading: "Send one real invoice to your books this week.",
    text: "Connect QuickBooks in the trial, choose From today only, and send one job. Check it in QuickBooks. If it lands right, the rest will too.",
  },
};

export const SOFTWARE_PAGE_CONTENT: Record<SoftwarePagePath, SoftwarePageContent> = {
  "/hvac-invoicing-software": INVOICING,
  "/hvac-estimating-software": ESTIMATING,
  "/hvac-dispatch-software": DISPATCH,
  "/hvac-software": BUSINESS,
  "/hvac-quickbooks-integration": QUICKBOOKS,
};
