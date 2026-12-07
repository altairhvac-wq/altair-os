/**
 * The outside sources the free calculators and the Insights guides point to.
 *
 * ============ WHAT THIS IS, AND IS NOT ============
 * The math on a calculator page is ours and is shown on the page. These are
 * the public pages where the RULES and BENCHMARK FIGURES behind the inputs
 * come from: payroll tax rates, the mileage rate, wage data, what a tune-up
 * covers. A reader (or an AI assistant deciding whether to quote the page)
 * can follow each one and check it.
 *
 * ============ RULES FOR ADDING ONE ============
 * 1. Primary sources only: a government agency or the regulation itself.
 *    (The labor rate guide's own list, in its page file, also cites two
 *    industry sources for price ranges; that list is separate.)
 * 2. `detail` says only what the linked page says. Every entry here was
 *    opened and read on SOURCES_CHECKED; a figure in `detail` was on the
 *    page that day. Re-read the page before changing the date.
 * 3. A source is listed on a page only when that page talks about the thing
 *    the source covers.
 */

export type ReferenceSource = { readonly label: string; readonly detail: string; readonly href: string };

/** The sentence above every source list these feed. */
export const SOURCES_INTRO = "The math on this page is ours and every step is shown above. These public sources are where the rules and benchmark figures behind it come from. Each was opened and read on December 6, 2026.";

/** The day every entry below was last opened and read. */
export const SOURCES_CHECKED = { iso: "2026-12-06", label: "December 6, 2026" } as const;

const IRS_751: ReferenceSource = {
  label: "IRS Topic 751, Social Security and Medicare withholding rates",
  detail: "The employer's share of payroll tax: Social Security 6.2% on wages up to $184,500 (2026) and Medicare 1.45%.",
  href: "https://www.irs.gov/taxtopics/tc751",
};

const IRS_759: ReferenceSource = {
  label: "IRS Topic 759, Form 940 (federal unemployment tax)",
  detail: "6.0% on the first $7,000 of each employee's wages, 0.6% after the full credit for state unemployment tax.",
  href: "https://www.irs.gov/taxtopics/tc759",
};

const IRS_EMPLOYMENT_TAXES: ReferenceSource = {
  label: "IRS, Understanding employment taxes",
  detail: "What an employer withholds, pays and deposits for each employee: income tax withholding, Social Security and Medicare, and federal unemployment tax.",
  href: "https://www.irs.gov/businesses/small-businesses-self-employed/understanding-employment-taxes",
};

const BLS_HVAC_WAGES: ReferenceSource = {
  label: "U.S. Bureau of Labor Statistics, Occupational Outlook Handbook",
  detail: "Heating, Air Conditioning, and Refrigeration Mechanics and Installers: median pay $29.33 an hour, $61,010 a year (May 2025 data). A benchmark for the wage input, not a substitute for your own payroll.",
  href: "https://www.bls.gov/ooh/installation-maintenance-and-repair/heating-air-conditioning-and-refrigeration-mechanics-and-installers.htm",
};

const IRS_MILEAGE: ReferenceSource = {
  label: "IRS, Standard mileage rates",
  detail: "The business rate is 76 cents a mile from July 1 to December 31, 2026 (72.5 cents for the first half of the year). A government benchmark for what a mile in a work vehicle costs.",
  href: "https://www.irs.gov/tax-professionals/standard-mileage-rates",
};

const IRS_VEHICLE_EXPENSES: ReferenceSource = {
  label: "IRS Topic 510, Business use of car",
  detail: "The two ways to count vehicle cost for taxes: the standard mileage rate or actual expenses.",
  href: "https://www.irs.gov/taxtopics/tc510",
};

const EIA_FUEL: ReferenceSource = {
  label: "U.S. Energy Information Administration, Gasoline and diesel fuel update",
  detail: "Weekly U.S. and regional retail prices for gasoline and diesel, for the fuel line of a truck's cost.",
  href: "https://www.eia.gov/petroleum/gasdiesel/",
};

const ECFR_PIECE_RATE: ReferenceSource = {
  label: "29 CFR 778.111, Pieceworker",
  detail: "The federal overtime rule for pay by the piece or by the job: the week's total earnings divided by the hours worked give the regular rate, and each overtime hour is owed an extra half of that rate.",
  href: "https://www.ecfr.gov/current/title-29/section-778.111",
};

const SBA_BREAK_EVEN: ReferenceSource = {
  label: "U.S. Small Business Administration, Break-even point",
  detail: "The break-even point defined: where total cost and total revenue are equal, with no loss or gain, and how fixed and variable costs enter the calculation.",
  href: "https://www.sba.gov/breakevenpointcalculator",
};

const ENERGY_STAR_MAINTENANCE: ReferenceSource = {
  label: "ENERGY STAR, Maintenance checklist",
  detail: "The U.S. government's list of what a typical heating and cooling check-up includes, and its advice to have a contractor do pre-season check-ups: cooling in the spring, heating in the fall.",
  href: "https://www.energystar.gov/saveathome/heating-cooling/maintenance-checklist",
};

const EPA_608: ReferenceSource = {
  label: "U.S. EPA, Section 608 technician certification",
  detail: "Under 40 CFR Part 82, Subpart F, technicians who maintain, service, repair or dispose of equipment that could release refrigerants must be certified.",
  href: "https://www.epa.gov/section608/section-608-technician-certification-0",
};

const SBA_LICENSES: ReferenceSource = {
  label: "U.S. Small Business Administration, Apply for licenses and permits",
  detail: "Licence and permit requirements depend on the business activity and location, and vary by state, county and city.",
  href: "https://www.sba.gov/business-guide/launch-your-business/apply-licenses-permits",
};

const SBA_INSURANCE: ReferenceSource = {
  label: "U.S. Small Business Administration, Get business insurance",
  detail: "The insurance a business with employees must carry (workers' compensation, unemployment and disability), and the common optional kinds, general liability among them.",
  href: "https://www.sba.gov/business-guide/launch-your-business/get-business-insurance",
};

const IRS_RECORDS: ReferenceSource = {
  label: "IRS, What kind of records should I keep",
  detail: "Invoices are among the supporting documents a business should keep to show the amounts and sources of its income.",
  href: "https://www.irs.gov/businesses/small-businesses-self-employed/what-kind-of-records-should-i-keep",
};

/** Sources for each quick calculator, keyed by its slug in the catalog. */
export const CALCULATOR_SOURCES: Readonly<Record<string, readonly ReferenceSource[]>> = {
  "labor-rate": [IRS_751, IRS_759, BLS_HVAC_WAGES],
  "job-profitability": [IRS_751, IRS_759, BLS_HVAC_WAGES],
  "break-even": [SBA_BREAK_EVEN],
  "maintenance-agreement": [ENERGY_STAR_MAINTENANCE, BLS_HVAC_WAGES],
  "technician-pay": [ECFR_PIECE_RATE, BLS_HVAC_WAGES],
  "callback-cost": [IRS_MILEAGE, BLS_HVAC_WAGES],
  "service-call-fee": [IRS_MILEAGE, BLS_HVAC_WAGES],
  "hiring-a-technician": [IRS_EMPLOYMENT_TAXES, IRS_751, IRS_759, BLS_HVAC_WAGES],
  "truck-cost": [IRS_MILEAGE, IRS_VEHICLE_EXPENSES, EIA_FUEL],
};

/** Sources for each Insights guide stored in the database, keyed by its slug. */
export const ARTICLE_SOURCES: Readonly<Record<string, readonly ReferenceSource[]>> = {
  "how-to-price-an-hvac-service-call": [IRS_MILEAGE, BLS_HVAC_WAGES],
  "how-to-start-and-grow-an-hvac-company": [SBA_LICENSES, EPA_608, SBA_INSURANCE, IRS_EMPLOYMENT_TAXES],
  "hvac-break-even-jobs-per-month": [SBA_BREAK_EVEN],
  "job-completion-to-invoice-gap": [IRS_RECORDS],
  "job-profitability-per-job": [IRS_751, IRS_759],
  "what-to-put-on-an-hvac-invoice": [IRS_RECORDS, EPA_608],
};

/** Sources for the two builders that sit under /resources. */
export const BUILDER_SOURCES = {
  "estimate-builder": [SBA_LICENSES],
  "flat-rate-price-list": [IRS_751, IRS_759, BLS_HVAC_WAGES],
} as const satisfies Record<string, readonly ReferenceSource[]>;

