/**
 * The site menu: every public page a visitor might want, grouped the way an
 * owner thinks about them, each with one line saying what it is for.
 *
 * ============ WHY ============
 * Until 2026-11-21 the top bar had six short links ("Product", "How it
 * works", ...) and every other page was reachable only from the footer; below
 * 1280 px wide the links disappeared behind the menu button. The owner: "we
 * can't find any of the other pages from it. It keeps you stuck on the
 * homepage." 76 of the 84 visits that started on the homepage (28 days to
 * 2026-11-20) left after one page.
 *
 * ============ REGROUPED 2026-12-25 ============
 * The site audit that day: 322 of the month's visits started in the HVAC Lab and 156 on the home page, yet the Lab
 * was the fourth link in the third menu, and "Free tools" mixed an owner's break-even calculator with a technician's
 * PT chart. The groups now follow why people come: Learn, Tools (for the person on the equipment), Run your shop
 * (for the owner), Software, Company. Owner: "We have a lot of avenues that we want to connect properly."
 *
 * Pure data with no imports, because the menu is a Client Component on every
 * public page: pulling in the tool hub would ship its calculators to every
 * visitor. Paths here must match the routes; scripts/verify-site-menu.mjs
 * checks each one has a page.
 *
 * Copy rule: each line says what the page shows or does, nothing it does not.
 */

export type SiteMenuLink = {
  readonly href: string;
  readonly label: string;
  readonly text: string;
  /** The job this page helps with; links that share one are shown under it as a heading. */
  readonly section?: string;
};

export type SiteMenuGroup = {
  readonly id: "learn" | "tools" | "shop" | "software" | "company";
  readonly label: string;
  /** One line under the group's name in the phone menu, where the groups open with a tap. */
  readonly summary: string;
  readonly links: readonly SiteMenuLink[];
  /** Smaller links under the main list (comparisons, "see all"). */
  readonly more?: readonly { readonly href: string; readonly label: string }[];
  /** The one highlighted box at the side of the panel. */
  readonly feature?: { readonly href: string; readonly eyebrow: string; readonly title: string; readonly text: string };
};

export const SITE_MENU: readonly SiteMenuGroup[] = [
  {
    id: "learn",
    label: "Learn",
    summary: "Free lessons, a troubleshooting simulator and practice exams.",
    links: [
      { href: "/school", label: "HVAC School", text: "Free lessons in seven levels, from heat and volts to chillers." },
      { href: "/hvac-lab", label: "HVAC Lab", text: "Troubleshoot a furnace, an AC, a heat pump, a mini split, a gas pack, a boiler, a rooftop unit, a walk-in, a chiller or an air handler in your browser, with a meter. 282 problems." },
      { href: "/resources/epa-608-practice-test", label: "EPA 608 practice test", text: "Core and Types I, II and III, with the rule quoted under each answer." },
      { href: "/utah/practice-exam", label: "Utah practice exam", text: "Free timed practice for the HVAC and Business and Law exams." },
      { href: "/utah/hvac-license", label: "Utah HVAC license (H100)", text: "The new H100: experience, gas certificate and the open-book exam." },
      { href: "/utah/contractor-license", label: "Utah contractor license", text: "DOPL step by step: the course, exam, insurance and renewal." },
    ],
    more: [{ href: "/utah", label: "Everything for Utah" }],
    feature: {
      href: "/hvac-lab",
      eyebrow: "Free simulator",
      title: "Take a service call",
      text: "Pick a unit, put your meter anywhere and find out why it isn't working.",
    },
  },
  {
    id: "tools",
    // "Field Tools" since 2026-12-27 (owner: "Yes, rename it", from the home page brief): plain "Tools"
    // sat beside "Run your shop", whose links are tools too. The footer column carries the same name.
    label: "Field Tools",
    summary: "Field calculators, PT charts and the tools worth buying.",
    links: [
      { section: "On the job", href: "/resources/superheat-subcooling-calculator", label: "Superheat and subcooling", text: "R-410A, R-454B and R-32, from your gauge and clamp readings." },
      { section: "On the job", href: "/resources/pt-chart/r-454b", label: "R-454B PT chart", text: "Liquid and vapor pressures, with a lookup and a one-page print." },
      { section: "On the job", href: "/resources/pt-chart/r-410a", label: "R-410A PT chart", text: "Liquid and vapor pressures, with a lookup and a one-page print." },
      { section: "On the job", href: "/resources/pt-chart/r-32", label: "R-32 PT chart", text: "Liquid and vapor pressures, with a lookup and a one-page print." },
      { section: "On the job", href: "/resources/refrigerant-leak-rate-calculator", label: "Refrigerant leak rate", text: "Both EPA methods, the rate that applies, and every step shown." },
      { section: "On the job", href: "/resources/seer-to-seer2-calculator", label: "SEER to SEER2", text: "The Department of Energy's own pairs, and the minimum for your state." },
      { section: "Tools to buy", href: "/tools", label: "Tool store", text: "HVAC tools we can explain: what each is for, what it won't do, and where to buy it." },
      { section: "Tools to buy", href: "/tools/guides/hvac-apprentice-tool-list", label: "Apprentice tool list", text: "What to buy in your first month, and what can wait." },
      { section: "Tools to buy", href: "/tools/guides/hvac-school-tool-list", label: "School tool list", text: "What to bring to class, and what to leave in the store." },
      { section: "Tools to buy", href: "/tools/bag", label: "Build your bag", text: "Every tool a tech carries, with where to save and where to spend." },
    ],
    feature: {
      href: "/tools",
      eyebrow: "Tool store",
      title: "What to buy first, and what to skip",
      text: "Tell it what work you do. It answers with six tools at most, in the order to buy them.",
    },
  },
  {
    id: "shop",
    label: "Run your shop",
    summary: "Pricing, pay, invoices and plans for owners. No account.",
    links: [
      { section: "Price your work", href: "/price-the-call", label: "Price the Call", text: "A pricing game: what five real calls cost your shop, from your numbers." },
      { section: "Price your work", href: "/insights/how-to-calculate-hvac-labor-rate", label: "Labor rate calculator", text: "What a billed hour has to cover for your whole crew." },
      { section: "Price your work", href: "/resources/flat-rate-price-list", label: "Flat-rate price list", text: "One price per task from your labor rate, printed as a sheet for the truck." },
      { section: "Price your work", href: "/resources/calculators/service-call-fee", label: "Service call fee", text: "What to charge at the door, and what a low or free call costs a year." },
      { section: "Price your work", href: "/resources/calculators/maintenance-agreement", label: "Maintenance agreement pricing", text: "What a plan should cost so the visits and discount are paid for." },
      { section: "Price your work", href: "/resources/calculators/markup-margin", label: "Markup vs margin", text: "The margin your markup really keeps, and the markup you need." },
      { section: "Pay your team", href: "/resources/calculators/technician-pay", label: "Technician pay", text: "Would a week pay more hourly, flat rate or commission?" },
      { section: "Pay your team", href: "/resources/calculators/hiring-a-technician", label: "Hiring a technician", text: "What another tech costs a month, and the billed hours that pay for them." },
      { section: "Pay your team", href: "/resources/calculators/callback-cost", label: "Callback cost", text: "What free return trips are costing you every month." },
      { section: "Get paid", href: "/insights/hvac-invoice-template", label: "Invoice builder", text: "A complete HVAC invoice you can print or save as a PDF." },
      { section: "Get paid", href: "/resources/good-better-best-proposal", label: "Proposal builder", text: "Three options on one page, with a line to sign." },
      { section: "Get paid", href: "/resources/estimate-builder", label: "Estimate builder", text: "A complete HVAC estimate with a scope of work, a deposit and a valid-until date." },
      { section: "Get paid", href: "/resources/forms", label: "Printable forms", text: "Tune-up checklist, van stocking list, interview scorecard, refrigerant records." },
      { section: "Get paid", href: "/resources/templates", label: "Templates", text: "Estimate, pricing worksheet, agreement and checklist: PDF, Excel, Word." },
      { section: "Plan the business", href: "/resources/hvac-business-plan", label: "Business plan template", text: "Seven steps to a printed plan with your break-even and the money you need." },
      { section: "Plan the business", href: "/resources/calculators/break-even", label: "Break-even", text: "How many jobs a month before the business stops losing money." },
      { section: "Plan the business", href: "/resources/calculators/job-profitability", label: "Job profitability", text: "Did a job make money once labor, parts and overhead count?" },
      { section: "Plan the business", href: "/resources/calculators/truck-cost", label: "Truck cost", text: "What one service truck costs per day, per billed hour and per job." },
      { section: "Guides", href: "/insights", label: "Guides", text: "Pricing, invoicing and running an HVAC shop, with worked numbers." },
      { section: "Guides", href: "/resources/guides", label: "Build your business", text: "Every guide and tool a new owner needs, in order, with a checklist." },
      { section: "Guides", href: "/resources/library", label: "Videos and articles", text: "Guides and short videos on running an HVAC business." },
      { section: "Guides", href: "/utah/hvac-labor-rates", label: "Utah HVAC labor rates", text: "What techs earn across Utah, and what a shop has to charge." },
    ],
    more: [{ href: "/resources", label: "All free tools" }],
    feature: {
      href: "/insights/how-to-calculate-hvac-labor-rate",
      eyebrow: "Start here",
      title: "Find your real labor rate",
      text: "Every other tool is priced from it. About 10 minutes with a pay stub and last year's Profit and Loss.",
    },
  },
  {
    id: "software",
    label: "Software",
    summary: "Dispatch, estimates, invoicing and the technician's phone.",
    links: [
      { href: "/software", label: "Altair Operating System", text: "The whole product on one page, with a tour and a sample company to try." },
      { href: "/hvac-software", label: "HVAC business software", text: "Calls, jobs, estimates, invoices and payments on one record." },
      { href: "/hvac-dispatch-software", label: "Dispatch", text: "Today's board, the job map and the technician's phone." },
      { href: "/hvac-estimating-software", label: "Estimates", text: "Price-book estimates customers sign on their phone." },
      { href: "/hvac-invoicing-software", label: "Invoicing and payments", text: "From finished job to paid, by card, cash or check." },
      { href: "/hvac-quickbooks-integration", label: "QuickBooks Online", text: "Customers, invoices and payments reach your books on their own." },
      { href: "/for-techs", label: "For technicians", text: "What a tech sees and does on their phone." },
      { href: "/how-it-works", label: "How it works", text: "One job from first call to paid, in a 2:27 video." },
    ],
    more: [
      // Pricing left the top bar for this menu when the bar took "HVAC Lab" and "Store" (premium redesign, 2026-12-27).
      { href: "/pricing", label: "Pricing" },
      { href: "/servicetitan-alternative", label: "Compare: ServiceTitan" },
      { href: "/jobber-housecall-pro-alternatives", label: "Compare: Jobber and Housecall Pro" },
      { href: "/switch", label: "Switch from another app" },
    ],
    feature: {
      href: "/software#home-try-heading",
      eyebrow: "No account needed",
      title: "Try it right now",
      text: "Build an estimate, run the dispatch board and invoice a job with a sample company.",
    },
  },
  {
    id: "company",
    label: "Company",
    summary: "Who builds it, how to reach us, and the contractor directory.",
    links: [
      { href: "/about", label: "About", text: "Who builds it, and why: an HVAC company owner." },
      { href: "/contact", label: "Contact", text: "Questions before you try it, answered by the founder." },
      // "Talk to the tech" left the top bar for this menu in the premium redesign (2026-12-27).
      { href: "/talk", label: "Talk to the tech who built it", text: "Book a call with the founder, before or after you sign up." },
      { href: "/directory", label: "Contractor directory", text: "Find HVAC and trade companies near you." },
      { href: "/directory/list", label: "List your business free", text: "A link to your website. A person checks every listing." },
      { href: "/affiliates", label: "Affiliate program", text: "A share of what each shop you refer pays, for 12 months." },
      { href: "/app", label: "Get the apps", text: "The HVAC Lab and the shop software, on your computer or phone." },
    ],
  },
] as const;

/** The plain links beside the menus. */
export const SITE_MENU_PRICING = { href: "/pricing", label: "Pricing" } as const;

export function siteMenuGroupForPath(pathname: string): SiteMenuGroup["id"] | null {
  for (const group of SITE_MENU) {
    const paths = [...group.links.map((link) => link.href), ...(group.more ?? []).map((link) => link.href)];
    if (paths.some((href) => href !== "/" && (pathname === href || pathname.startsWith(`${href}/`)))) return group.id;
  }
  if (pathname.startsWith("/insights/") || pathname.startsWith("/resources/")) return "shop";
  return null;
}
