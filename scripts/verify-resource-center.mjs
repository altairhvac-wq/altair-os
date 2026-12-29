/**
 * The Contractor Business Resource Center (/resources), phase 1.
 *
 * Static and offline: the pure math, template and feed-parser modules are
 * loaded and driven with worked examples, and the route, perimeter and nav
 * wiring are read as source. Nothing here opens a socket or touches a
 * database.
 *
 * ==================== WHAT IS ASSERTED ====================
 *   each calculator reproduces a hand-worked example to the cent
 *   impossible inputs return "fix your inputs", not Infinity or NaN
 *   the pricing worksheet's example adds up (direct + overhead + margin = price)
 *   every template has a safe id, a matching filename and a content type
 *   CSV cells with commas or quotes are escaped (RFC 4180)
 *   the feed parser keeps valid entries, decodes entities, and drops
 *     entries whose video id could smuggle a path or scheme
 *   every "In Altair OS" note names a module marked Production in ALTair_BRAIN.md
 *   /resources is public in middleware, allowed in robots, listed in the sitemap,
 *     and linked from the public nav and footer
 *   every calculator shows the shared disclaimer, and no resource file
 *     renders raw HTML
 *
 * Run: node scripts/verify-resource-center.mjs
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { loadPureModule } from "./lib/load-pure-module.mjs";

let failures = 0;
let checks = 0;
function check(name, condition, detail) {
  checks += 1;
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.error(`  FAIL  ${name}`, detail === undefined ? "" : detail);
  }
}
const near = (a, b, eps = 0.005) => typeof a === "number" && Math.abs(a - b) < eps;
const read = (p) => readFileSync(p, "utf8");

const LIB = "shared/lib/resources";
const FILES = {
  labor: `${LIB}/labor-rate.ts`,
  job: `${LIB}/job-profitability.ts`,
  breakEven: `${LIB}/break-even.ts`,
  agreement: `${LIB}/maintenance-agreement.ts`,
  techPay: `${LIB}/technician-pay.ts`,
  callback: `${LIB}/callback-cost.ts`,
  serviceCall: `${LIB}/service-call-fee.ts`,
  newHire: `${LIB}/new-hire.ts`,
  truck: `${LIB}/truck-cost.ts`,
  markup: `${LIB}/markup-margin.ts`,
  flatRate: `${LIB}/flat-rate-list.ts`,
  invoiceMath: `${LIB}/invoice-builder.ts`,
  embeds: `${LIB}/embeds.ts`,
  summaries: `${LIB}/calculator-summaries.ts`,
  emailList: `${LIB}/email-list.ts`,
  emailRoute: "app/api/resources/email-results/route.ts",
  emailForm: "shared/components/resources/ResultsEmailForm.tsx",
  subscribers: "lib/resources/subscribers.ts",
  subscriberActions: "app/actions/resource-subscribers.ts",
  templates: `${LIB}/templates.ts`,
  feed: `${LIB}/youtube-feed.ts`,
  features: `${LIB}/feature-links.ts`,
  catalog: `${LIB}/catalog.ts`,
  route: "app/(marketing)/resources/templates/[id]/route.ts",
  hub: "app/(marketing)/resources/page.tsx",
  frame: "shared/components/resources/CalculatorFrame.tsx",
  middleware: "lib/supabase/middleware.ts",
  robots: "app/robots.ts",
  sitemap: "app/sitemap.ts",
  nav: "shared/components/homepage/HomepageNav.tsx",
  footer: "shared/components/marketing/MarketingFooter.tsx",
  brain: "docs/product/ALTair_BRAIN.md",
};

for (const path of Object.values(FILES)) check(`${path} exists`, existsSync(path));
if (failures > 0) {
  console.error("\nMissing source; later checks would be vacuous.");
  process.exit(1);
}

// ------------------------------------------------------------ calculators
console.log("\nLabor rate");
const labor = await loadPureModule(FILES.labor, "res-labor");
{
  // $30 wage, 25% burden, 30 billable + 10 non-billable h/wk,
  // $6,000/mo overhead, 20% target margin.
  //   loaded      = 30 x 1.25                  = 37.50
  //   labor/wk    = 37.50 x 40                 = 1,500.00
  //   overhead/wk = 6,000 x 12 / 52            = 1,384.62
  //   cost/bill h = (1,500 + 1,384.62) / 30    = 96.15
  //   rate        = 96.15 / (1 - 0.20)         = 120.19  -> $121 rounded up
  const r = labor.calculateLaborRate(labor.LABOR_RATE_DEFAULTS);
  check("defaults are the worked example", JSON.stringify(labor.LABOR_RATE_DEFAULTS) ===
    JSON.stringify({ hourlyWage: 30, burdenRate: 0.25, nonBillableHoursPerWeek: 10, billableHoursPerWeek: 30, monthlyOverhead: 6000, targetNetMargin: 0.2 }));
  check("loaded hourly cost 37.50", near(r.loadedHourlyCost, 37.5), r?.loadedHourlyCost);
  check("weekly labor cost 1500.00", near(r.weeklyLaborCost, 1500), r?.weeklyLaborCost);
  check("weekly overhead 1384.62", near(r.weeklyOverhead, 1384.615), r?.weeklyOverhead);
  check("cost per billable hour 96.15", near(r.costPerBillableHour, 96.154), r?.costPerBillableHour);
  check("billable rate 120.19", near(r.billableHourlyRate, 120.192), r?.billableHourlyRate);
  check("rounded rate 121", r.billableHourlyRateRounded === 121, r?.billableHourlyRateRounded);
  check("0 billable hours -> null", labor.calculateLaborRate({ ...labor.LABOR_RATE_DEFAULTS, billableHoursPerWeek: 0 }) === null);
  check("100% margin -> null", labor.calculateLaborRate({ ...labor.LABOR_RATE_DEFAULTS, targetNetMargin: 1 }) === null);
  check("NaN input does not produce NaN", Number.isFinite(labor.calculateLaborRate({ ...labor.LABOR_RATE_DEFAULTS, hourlyWage: Number.NaN }).billableHourlyRate));
}

console.log("\nJob profitability");
const job = await loadPureModule(FILES.job, "res-job");
{
  // $2,500 revenue; 6 h x $45 loaded; $900 materials; $0 sub; 25% overhead.
  //   labor 270; direct 1,170; gross 1,330 (53.2%); overhead 625; net 705 (28.2%)
  const r = job.calculateJobProfitability(job.JOB_PROFITABILITY_DEFAULTS);
  check("labor cost 270", near(r.laborCost, 270));
  check("direct cost 1170", near(r.directCost, 1170));
  check("gross profit 1330", near(r.grossProfit, 1330));
  check("gross margin 53.2%", near(r.grossMargin, 0.532, 1e-6));
  check("overhead 625", near(r.overheadAllocated, 625));
  check("net profit 705", near(r.netProfit, 705));
  check("net margin 28.2%", near(r.netMargin, 0.282, 1e-6));
  const zero = job.calculateJobProfitability({ ...job.JOB_PROFITABILITY_DEFAULTS, revenue: 0 });
  check("zero revenue -> margins null, not NaN", zero.grossMargin === null && zero.netMargin === null);
  const loss = job.calculateJobProfitability({ ...job.JOB_PROFITABILITY_DEFAULTS, materialsCost: 2400 });
  check("losing job reports a negative net profit", loss.netProfit < 0);
}

console.log("\nBreak-even");
const be = await loadPureModule(FILES.breakEven, "res-be");
{
  // $18,000 fixed; $650 average job; 35% variable.
  //   contribution 422.50; jobs 42.60 -> 43; revenue 27,692.31; ~9.83 jobs/wk
  const r = be.calculateBreakEven(be.BREAK_EVEN_DEFAULTS);
  check("contribution per job 422.50", near(r.contributionPerJob, 422.5));
  check("break-even jobs exact 42.60", near(r.breakEvenJobsExact, 42.6036, 1e-3));
  check("break-even jobs rounded up 43", r.breakEvenJobs === 43);
  check("break-even revenue 27692.31", near(r.breakEvenRevenue, 27692.3077));
  check("jobs per week 9.83", near(r.breakEvenJobsPerWeek, 9.8316, 1e-3), r.breakEvenJobsPerWeek);
  check("100% variable -> null", be.calculateBreakEven({ ...be.BREAK_EVEN_DEFAULTS, variableCostRate: 1 }) === null);
  check("$0 job -> null", be.calculateBreakEven({ ...be.BREAK_EVEN_DEFAULTS, averageJobRevenue: 0 }) === null);
}

console.log("\nMaintenance agreement");
const agr = await loadPureModule(FILES.agreement, "res-agr");
{
  // 2 visits x (1.5 h x $96 + $15) = 318; office 20; 15% of $300 repairs = 45.
  //   cost to serve 383; at a 20% margin 478.75 a year, 39.90 a month, 95.75 left.
  const r = agr.calculateMaintenanceAgreement(agr.MAINTENANCE_AGREEMENT_DEFAULTS);
  check("cost per visit 159.00", near(r.costPerVisit, 159));
  check("visits per year at cost 318.00", near(r.visitCostPerYear, 318));
  check("repair discount given 45.00", near(r.repairDiscountGiven, 45));
  check("cost to serve 383.00", near(r.costToServePerYear, 383));
  check("annual price 478.75", near(r.annualPrice, 478.75));
  check("monthly price 39.90", near(r.monthlyPrice, 39.8958));
  check("left per agreement 95.75", near(r.profitPerAgreement, 95.75));
  check("price minus cost is the margin share of price", near(r.profitPerAgreement / r.annualPrice, 0.2, 1e-9));
  check("0 visits -> null", agr.calculateMaintenanceAgreement({ ...agr.MAINTENANCE_AGREEMENT_DEFAULTS, visitsPerYear: 0 }) === null);
  check("100% margin -> null", agr.calculateMaintenanceAgreement({ ...agr.MAINTENANCE_AGREEMENT_DEFAULTS, targetNetMargin: 1 }) === null);
  check("discount above 100% -> null", agr.calculateMaintenanceAgreement({ ...agr.MAINTENANCE_AGREEMENT_DEFAULTS, repairDiscountRate: 1.2 }) === null);
  check("NaN input does not produce NaN", Number.isFinite(agr.calculateMaintenanceAgreement({ ...agr.MAINTENANCE_AGREEMENT_DEFAULTS, materialsPerVisit: Number.NaN }).annualPrice));
}

console.log("\nTechnician pay");
const pay = await loadPureModule(FILES.techPay, "res-pay");
{
  // $30/h, 45 h on the clock: 40 x 30 + 5 x 45 = 1,425.
  //   flat rate 38 book h x $34 = 1,292; commission 12% of $7,500 = 900.
  //   to match hourly: 1,425 / 34 = 41.91 book hours; 1,425 / 0.12 = $11,875.
  const r = pay.calculateTechnicianPay(pay.TECHNICIAN_PAY_DEFAULTS);
  check("overtime threshold is 40 h at time and a half", pay.OVERTIME_THRESHOLD_HOURS === 40 && pay.OVERTIME_MULTIPLIER === 1.5);
  check("regular 40 h, overtime 5 h", r.regularHours === 40 && r.overtimeHours === 5);
  check("hourly pay 1425.00", near(r.hourlyPay, 1425));
  check("flat rate pay 1292.00", near(r.flatRatePay, 1292));
  check("commission pay 900.00", near(r.commissionPay, 900));
  check("hourly per clock hour 31.67", near(r.effectiveHourly.hourly, 31.6667));
  check("flat rate per clock hour 28.71", near(r.effectiveHourly["flat-rate"], 28.7111));
  check("commission per clock hour 20.00", near(r.effectiveHourly.commission, 20));
  check("highest is hourly", r.highest === "hourly");
  check("book hours to match hourly 41.91", near(r.bookHoursToMatchHourly, 41.9118));
  check("revenue to match hourly 11875.00", near(r.revenueToMatchHourly, 11875));
  const busy = pay.calculateTechnicianPay({ ...pay.TECHNICIAN_PAY_DEFAULTS, bookHours: 50 });
  check("a busy flat-rate week wins", busy.highest === "flat-rate" && near(busy.flatRatePay, 1700));
  const none = pay.calculateTechnicianPay({ ...pay.TECHNICIAN_PAY_DEFAULTS, hoursOnClock: 0 });
  check("0 hours -> per-hour figures null, not Infinity", none.effectiveHourly.hourly === null && none.effectiveHourly.commission === null);
  check("0% commission -> no revenue target, not Infinity", pay.calculateTechnicianPay({ ...pay.TECHNICIAN_PAY_DEFAULTS, commissionRate: 0 }).revenueToMatchHourly === null);
  check("more than 168 hours -> null", pay.calculateTechnicianPay({ ...pay.TECHNICIAN_PAY_DEFAULTS, hoursOnClock: 169 }) === null);
  check("commission above 100% -> null", pay.calculateTechnicianPay({ ...pay.TECHNICIAN_PAY_DEFAULTS, commissionRate: 1.5 }) === null);
}

console.log("\nCallback cost");
const cb = await loadPureModule(FILES.callback, "res-cb");
{
  // 6 callbacks in 120 jobs = 5%. Each: 1.5 h x $96 + $25 parts = 169.
  //   1,014 a month, 12,168 a year; 9 hours lost, which would bill 9 x $121 = 1,089.
  const r = cb.calculateCallbackCost(cb.CALLBACK_COST_DEFAULTS);
  check("callback rate 5%", near(r.callbackRate, 0.05, 1e-9));
  check("cost per callback 169.00", near(r.costPerCallback, 169));
  check("cost per month 1014.00", near(r.costPerMonth, 1014));
  check("cost per year 12168.00", near(r.costPerYear, 12168));
  check("hours lost per month 9", near(r.hoursLostPerMonth, 9));
  check("revenue those hours would bill 1089.00", near(r.revenueNotBilledPerMonth, 1089));
  check("more callbacks than jobs -> null", cb.calculateCallbackCost({ ...cb.CALLBACK_COST_DEFAULTS, callbacksPerMonth: 200 }) === null);
  check("0 jobs -> rate null, not NaN", cb.calculateCallbackCost({ ...cb.CALLBACK_COST_DEFAULTS, callbacksPerMonth: 0, jobsPerMonth: 0 })?.callbackRate === null);
}

console.log("\nService call fee");
const scf = await loadPureModule(FILES.serviceCall, "res-scf");
{
  // $121 rate, $96.15 of cost, 1 hour, a $49 fee, 80 calls with 25% ending in no repair.
  //   fee at rate 121.00; floor 96.15; short 47.15; 20 visits; 943.00 a month, 11,316.00 a year.
  const r = scf.calculateServiceCallFee(scf.SERVICE_CALL_FEE_DEFAULTS);
  check("fee at rate 121.00", near(r.feeAtRate, 121));
  check("cost floor 96.15", near(r.costFloor, 96.15));
  check("a $49 fee is below cost", r.status === "below-cost");
  check("short of cost 47.15", near(r.shortOfCostPerVisit, 47.15));
  check("short of rate 72.00", near(r.shortOfRatePerVisit, 72));
  check("20 visits with no repair", near(r.noRepairVisitsPerMonth, 20));
  check("lost per month 943.00", near(r.lostPerMonth, 943));
  check("lost per year 11,316.00", near(r.lostPerYear, 11316));
  const covers = scf.calculateServiceCallFee({ ...scf.SERVICE_CALL_FEE_DEFAULTS, currentFee: 100 });
  check("a $100 fee covers cost but is under the rate, and loses nothing", covers.status === "below-rate" && covers.lostPerMonth === 0 && near(covers.shortOfRatePerVisit, 21));
  const atRate = scf.calculateServiceCallFee({ ...scf.SERVICE_CALL_FEE_DEFAULTS, currentFee: 121 });
  check("a fee equal to the rate is at rate", atRate.status === "at-rate" && atRate.shortOfRatePerVisit === 0);
  const free = scf.calculateServiceCallFee({ ...scf.SERVICE_CALL_FEE_DEFAULTS, currentFee: 0 });
  check("a free call loses the whole floor per visit", near(free.shortOfCostPerVisit, 96.15) && near(free.lostPerMonth, 1923));
  check("no rate -> null", scf.calculateServiceCallFee({ ...scf.SERVICE_CALL_FEE_DEFAULTS, billableRate: 0 }) === null);
  check("no hours -> null", scf.calculateServiceCallFee({ ...scf.SERVICE_CALL_FEE_DEFAULTS, hoursCovered: 0 }) === null);
  check("a share over 100% is capped", near(scf.calculateServiceCallFee({ ...scf.SERVICE_CALL_FEE_DEFAULTS, noRepairPercent: 250 }).noRepairVisitsPerMonth, 80));
  check("a negative fee counts as 0", near(scf.calculateServiceCallFee({ ...scf.SERVICE_CALL_FEE_DEFAULTS, currentFee: -20 }).shortOfCostPerVisit, 96.15));
}

console.log("\nHiring a technician");
const hire = await loadPureModule(FILES.newHire, "res-hire");
{
  // $28 x 1.25 x 40 = 1,400 a week of pay, plus a $1,200 truck x 12 / 52 = 276.92: 1,676.92 a week, 7,266.67 a month.
  //   Break-even 1,676.92 / 121 = 13.86 billed hours. At 28 billed: 3,388 a week, 1,711.08 left, 7,414.67 a month.
  //   8-week ramp bills 423.50 more each week: weeks 1-3 are short 1,253.42 + 829.92 + 406.42 = 2,489.77; week 4 is the first above cost.
  const r = hire.calculateNewHire(hire.NEW_HIRE_DEFAULTS);
  check("cost a week 1,676.92", near(r.weeklyCost, 1676.92, 0.005));
  check("cost a month 7,266.67", near(r.monthlyCost, 7266.67, 0.005));
  check("cost a year 87,200.00", near(r.yearlyCost, 87200, 0.005));
  check("break-even 13.86 billed hours", near(r.breakEvenHoursPerWeek, 13.859, 0.001));
  check("break-even is 34.6% of paid hours", near(r.breakEvenShare, 0.3465, 0.0001));
  check("bills 3,388 a week", near(r.weeklyRevenue, 3388));
  check("left over 7,414.67 a month", near(r.monthlyLeftOver, 7414.67, 0.005));
  check("left over 88,976 a year", near(r.yearlyLeftOver, 88976, 0.01));
  check("the hire pays", r.pays === true);
  check("cash to carry 2,489.77", near(r.cashToCarry, 2489.77, 0.005));
  check("first week in the black is week 4", r.firstWeekInTheBlack === 4);
  const slow = hire.calculateNewHire({ ...hire.NEW_HIRE_DEFAULTS, billedHoursPerWeek: 10 });
  check("10 billed hours loses money every week of the ramp", slow.pays === false && slow.monthlyLeftOver < 0 && slow.firstWeekInTheBlack === null);
  const noRamp = hire.calculateNewHire({ ...hire.NEW_HIRE_DEFAULTS, rampWeeks: 0 });
  check("no ramp -> no cash to carry", noRamp.cashToCarry === 0 && noRamp.firstWeekInTheBlack === null);
  const helper = hire.calculateNewHire({ ...hire.NEW_HIRE_DEFAULTS, hourlyWage: 18, truckPerMonth: 0, billedHoursPerWeek: 15 });
  check("an $18 helper with no truck: 900 a week, 7.44 hours to break even", near(helper.weeklyCost, 900) && near(helper.breakEvenHoursPerWeek, 7.438, 0.001));
  check("no wage -> null", hire.calculateNewHire({ ...hire.NEW_HIRE_DEFAULTS, hourlyWage: 0 }) === null);
  check("no rate -> null", hire.calculateNewHire({ ...hire.NEW_HIRE_DEFAULTS, billableRate: 0 }) === null);
  check("more billed than paid hours -> null", hire.calculateNewHire({ ...hire.NEW_HIRE_DEFAULTS, billedHoursPerWeek: 45 }) === null);
  check("a negative truck cost counts as 0", near(hire.calculateNewHire({ ...hire.NEW_HIRE_DEFAULTS, truckPerMonth: -500 }).weeklyCost, 1400));
}

console.log("\nTruck cost");
const truck = await loadPureModule(FILES.truck, "res-truck");
{
  // 650 + 180 + 450 + 150 + 600 / 12 = 1,480 a month, 17,760 a year. Over 21 days: 70.48 a day,
  //   11.75 a billed hour at 6 hours, 23.49 a job at 3 jobs. Parked: (650 + 180 + 50) / 21 = 41.90.
  const r = truck.calculateTruckCost(truck.TRUCK_COST_DEFAULTS);
  check("cost per month 1,480.00", near(r.perMonth, 1480));
  check("cost per year 17,760.00", near(r.perYear, 17760));
  check("cost per working day 70.48", near(r.perWorkingDay, 70.476, 0.001));
  check("cost per billed hour 11.75", near(r.perBilledHour, 11.746, 0.001));
  check("cost per job 23.49", near(r.perJob, 23.492, 0.001));
  check("a parked day 41.90", near(r.parkedDay, 41.905, 0.001));
  const paidOff = truck.calculateTruckCost({ ...truck.TRUCK_COST_DEFAULTS, paymentPerMonth: 0 });
  check("a paid-off truck: 830 a month, parked day 10.95", near(paidOff.perMonth, 830) && near(paidOff.parkedDay, 10.952, 0.001));
  const noUse = truck.calculateTruckCost({ ...truck.TRUCK_COST_DEFAULTS, billedHoursPerDay: 0, jobsPerDay: 0 });
  check("no hours or jobs -> those two are null, the day still has a cost", noUse.perBilledHour === null && noUse.perJob === null && near(noUse.perWorkingDay, 70.476, 0.001));
  check("no working days -> null", truck.calculateTruckCost({ ...truck.TRUCK_COST_DEFAULTS, workingDaysPerMonth: 0 }) === null);
  check("more than 31 working days -> null", truck.calculateTruckCost({ ...truck.TRUCK_COST_DEFAULTS, workingDaysPerMonth: 40 }) === null);
  check("no costs at all -> null", truck.calculateTruckCost({ paymentPerMonth: 0, insurancePerMonth: 0, fuelPerMonth: 0, maintenancePerMonth: 0, otherPerYear: 0, workingDaysPerMonth: 21, billedHoursPerDay: 6, jobsPerDay: 3 }) === null);
  check("a negative cost counts as 0", near(truck.calculateTruckCost({ ...truck.TRUCK_COST_DEFAULTS, fuelPerMonth: -450 }).perMonth, 1030));
}

console.log("\nMarkup and margin");
const markup = await loadPureModule(FILES.markup, "res-markup");
{
  // $4,000 of cost marked up 50%: price 6,000, 2,000 left, a 33.3% margin.
  // A 50% margin needs 4,000 / 0.5 = 8,000, a 100% markup: 2,000 a job short, 80,000 over 40 jobs.
  const r = markup.calculateMarkupMargin(markup.MARKUP_MARGIN_DEFAULTS);
  check("price at a 50% markup 6,000.00", near(r.priceAtMarkup, 6000));
  check("left after job costs 2,000.00", near(r.profitAtMarkup, 2000));
  check("a 50% markup keeps a 33.3% margin", near(r.marginAtMarkup, 1 / 3, 0.0001));
  check("price for a 50% margin 8,000.00, a 100% markup", near(r.target.price, 8000) && near(r.target.markup, 1));
  check("2,000 a job short, 80,000 over 40 jobs", near(r.target.gapPerJob, 2000) && near(r.target.gapPerYear, 80000));
  check("25% markup -> 20% margin; 100% -> 50%", near(markup.marginFromMarkup(0.25), 0.2) && near(markup.marginFromMarkup(1), 0.5));
  check("40% margin needs a 66.7% markup; 100% margin has none", near(markup.markupFromMargin(0.4), 2 / 3, 0.0001) && markup.markupFromMargin(1) === null);
  const over = markup.calculateMarkupMargin({ ...markup.MARKUP_MARGIN_DEFAULTS, markupPercent: 150 });
  check("a markup past the target shows a negative gap, never a shortfall", over.target.gapPerJob < 0 && near(over.priceAtMarkup, 10000));
  const noTarget = markup.calculateMarkupMargin({ ...markup.MARKUP_MARGIN_DEFAULTS, targetMarginPercent: 0 });
  check("no target margin -> the markup side still answers, target is null", noTarget.target === null && near(noTarget.priceAtMarkup, 6000));
  check("a 100% target margin -> target is null", markup.calculateMarkupMargin({ ...markup.MARKUP_MARGIN_DEFAULTS, targetMarginPercent: 100 }).target === null);
  check("no jobs a year -> the yearly figure is null", markup.calculateMarkupMargin({ ...markup.MARKUP_MARGIN_DEFAULTS, jobsPerYear: 0 }).target.gapPerYear === null);
  check("no cost -> null; a negative markup -> null", markup.calculateMarkupMargin({ ...markup.MARKUP_MARGIN_DEFAULTS, jobCost: 0 }) === null && markup.calculateMarkupMargin({ ...markup.MARKUP_MARGIN_DEFAULTS, markupPercent: -10 }) === null);
  check("the chart covers the common markups in order", markup.MARKUP_CHART.length >= 10 && markup.MARKUP_CHART.every((v, i, a) => i === 0 || v > a[i - 1]) && [25, 50, 100].every((v) => markup.MARKUP_CHART.includes(v)));
}

console.log("\nFlat-rate price list");
const flat = await loadPureModule(FILES.flatRate, "res-flat");
{
  // Replace run capacitor: 0.75 h x $121 = 90.75 labor; $18 part doubled = 36.00; 126.75.
  //   Listed at $127 ($1 steps) or $130 ($5 steps). After hours: 90.75 x 1.5 + 36 = 172.125 -> 172.13, $173, $175.
  const task = flat.FLAT_RATE_SAMPLE_TASKS[0];
  const exact = flat.priceListLine(task, 121, 1.5, "exact");
  check("capacitor labor 90.75", near(exact.labor, 90.75));
  check("capacitor part 36.00", near(exact.part, 36));
  check("capacitor price 126.75", near(exact.standard, 126.75));
  check("capacitor after hours 172.13", near(exact.afterHours, 172.13, 0.005));
  check("rounds up to the next dollar: 127 and 173", flat.priceListLine(task, 121, 1.5, "dollar").standard === 127 && flat.priceListLine(task, 121, 1.5, "dollar").afterHours === 173);
  check("rounds up to the next $5: 130 and 175", flat.priceListLine(task, 121, 1.5, "five").standard === 130 && flat.priceListLine(task, 121, 1.5, "five").afterHours === 175);
  check("a whole-dollar price is not pushed up a step", flat.roundPriceUp(127, "dollar") === 127 && flat.roundPriceUp(130, "five") === 130);
  check("0.1 + 0.2 style sums do not round 127 up to 128", flat.roundPriceUp(126.99999999999, "dollar") === 127 && flat.roundPriceUp(100.00000000001, "dollar") === 100);
  check("never rounds down", flat.roundPriceUp(126.01, "dollar") === 127 && flat.roundPriceUp(125.01, "five") === 130);
  check("a multiplier under 1 is treated as 1", near(flat.priceListLine(task, 121, 0.5, "exact").afterHours, 126.75));
  check("the after-hours multiplier leaves the part alone", near(flat.priceListLine({ bookHours: 0, partCost: 50, markupPercent: 100 }, 121, 2, "exact").afterHours, 100));
  check("negative hours and costs count as 0", flat.priceListLine({ bookHours: -1, partCost: -5, markupPercent: -10 }, 121, 1.5, "exact").standard === 0);
  check("100% markup is a 50% margin", near(flat.markupToMargin(100), 0.5));
  check("50% markup is a 33.3% margin", near(flat.markupToMargin(50), 1 / 3, 1e-9));
  check("the sample list has eight named tasks", flat.FLAT_RATE_SAMPLE_TASKS.length === 8 && flat.FLAT_RATE_SAMPLE_TASKS.every((t) => t.name.length > 3));
  check("the builder page exists", existsSync("app/(marketing)/resources/flat-rate-price-list/page.tsx"));
}

console.log("\nEstimate builder");
{
  // The sample estimate (shared/components/resources/invoice/doc-words.ts): 1.5 h and 0.5 h of labor at $121
  //   (181.50 + 60.50, not taxed), a $224 motor and a $36 capacitor (taxed at 7%): subtotal 502.00, tax 18.20, total 520.20.
  const inv = await loadPureModule(FILES.invoiceMath, "res-inv");
  const words = read("shared/components/resources/invoice/doc-words.ts");
  const lines = [
    { id: "l1", kind: "labor", description: "Labor", partNumber: "", qty: "1.5", price: "121", taxable: false },
    { id: "l2", kind: "part", description: "Motor", partNumber: "", qty: "1", price: "224", taxable: true },
    { id: "l3", kind: "part", description: "Capacitor", partNumber: "", qty: "1", price: "36", taxable: true },
    { id: "l4", kind: "labor", description: "Labor", partNumber: "", qty: "0.5", price: "121", taxable: false },
  ];
  const t = inv.calculateInvoiceTotals({ lines, taxRate: "7", discountMode: "amount", discount: "", discountReducesTax: false, amountPaid: "" });
  check("sample estimate subtotal 502.00", t.subtotalCents === 50200, t.subtotalCents);
  check("sample estimate tax 18.20 on 260.00 of parts", t.taxCents === 1820 && t.taxBaseCents === 26000, [t.taxCents, t.taxBaseCents]);
  check("sample estimate total 520.20", t.totalCents === 52020, t.totalCents);
  check("a 50% deposit on it is 260.10", inv.depositRequestCents(t.totalCents, "50") === 26010);
  check("the sample in doc-words.ts uses those four lines", ['qty: "1.5", price: "121"', 'qty: "1", price: "224"', 'qty: "1", price: "36"', 'qty: "0.5", price: "121"'].every((part) => words.includes(part)));
  check("an estimate never counts a payment", /amountPaid: doc === "estimate" \? "" : state\.amountPaid/.test(read("shared/components/resources/invoice/InvoicePaper.tsx")));
  check("the invoice builder still defaults to an invoice", /doc = "invoice"/.test(read("shared/components/resources/invoice/InvoiceBuilder.tsx")));
  check("the estimate page exists", existsSync("app/(marketing)/resources/estimate-builder/page.tsx"));
}

console.log("\nEmbeddable calculators");
{
  const emb = await loadPureModule(FILES.embeds, "res-emb");
  check("three calculators can be embedded", emb.EMBED_TOOLS.length === 3, emb.EMBED_TOOLS.map((t) => t.id));
  check("every embed lives under /embed/", emb.EMBED_TOOLS.every((t) => emb.embedPath(t.id) === `/embed/${t.id}`));
  check("every embed links back to a full tool that has a page", emb.EMBED_TOOLS.every((t) => existsSync(`app/(marketing)${t.fullPath}/page.tsx`)));
  const snippet = emb.embedSnippet(emb.EMBED_TOOLS[0], "https://www.altair-op.com");
  check("the snippet frames the embed page", snippet.includes('<iframe src="https://www.altair-op.com/embed/labor-rate"'));
  check("the snippet carries a brand-name, nofollow link back to the full tool (Google's widget-link rule)", snippet.includes('HVAC labor rate calculator by <a href="https://www.altair-op.com/resources/calculators/labor-rate" rel="nofollow">Altair Operating System</a>'));
  check("the snippet has no script in it", !/<script|javascript:|onload=/i.test(snippet));
  check("an unknown tool is not found", emb.findEmbedTool("../login") === null && emb.findEmbedTool("pricing") === null);
  check("the embed route and the code page exist", existsSync("app/embed/[tool]/page.tsx") && existsSync("app/(marketing)/resources/embed/page.tsx"));
  check("analytics is off inside a frame", /if \(window\.self !== window\.top\) return false;/.test(read("shared/lib/analytics/client.ts")));
}

// ------------------------------------------------- summaries + email results
console.log("\nResult summaries (page and email share them)");
const sums = await loadPureModule(FILES.summaries, "res-sum");
const list = await loadPureModule(FILES.emailList, "res-list");
{
  const slugs = Object.keys(sums.CALCULATOR_FIELD_KEYS);
  check("a summary exists for all ten calculators", slugs.length === 10, slugs);
  const example = {
    "labor-rate": { hourlyWage: "30", burdenPercent: "25", billableHoursPerWeek: "30", nonBillableHoursPerWeek: "10", monthlyOverhead: "6000", targetMarginPercent: "20" },
    "job-profitability": { revenue: "2500", laborHours: "6", loadedLaborRate: "45", materialsCost: "900", subcontractCost: "0", overheadPercent: "25" },
    "break-even": { fixedMonthlyCosts: "18000", averageJobRevenue: "650", variableCostPercent: "35" },
    "maintenance-agreement": { visitsPerYear: "2", hoursPerVisit: "1.5", costPerBillableHour: "96", materialsPerVisit: "15", officeCostPerYear: "20", expectedRepairSpendPerYear: "300", repairDiscountPercent: "15", targetMarginPercent: "20" },
    "technician-pay": { hourlyWage: "30", hoursOnClock: "45", bookHours: "38", payPerBookHour: "34", revenueProduced: "7500", commissionPercent: "12" },
    "callback-cost": { callbacksPerMonth: "6", jobsPerMonth: "120", hoursPerCallback: "1.5", costPerBillableHour: "96", partsPerCallback: "25", billableRate: "121" },
    "service-call-fee": { billableRate: "121", costPerBillableHour: "96.15", hoursCovered: "1", currentFee: "49", callsPerMonth: "80", noRepairPercent: "25" },
    "hiring-a-technician": { hourlyWage: "28", burdenPercent: "25", paidHoursPerWeek: "40", truckPerMonth: "1200", billableRate: "121", billedHoursPerWeek: "28", rampWeeks: "8" },
    "markup-margin": { jobCost: "4000", markupPercent: "50", targetMarginPercent: "50", jobsPerYear: "40" },
    "truck-cost": { paymentPerMonth: "650", insurancePerMonth: "180", fuelPerMonth: "450", maintenancePerMonth: "150", otherPerYear: "600", workingDaysPerMonth: "21", billedHoursPerDay: "6", jobsPerDay: "3" },
  };
  const headline = {
    "labor-rate": "$120.19",
    "job-profitability": "$705.00",
    "break-even": "43",
    "maintenance-agreement": "$39.90",
    "technician-pay": "Hourly: $1,425.00",
    "callback-cost": "$1,014.00",
    "service-call-fee": "$121.00",
    "hiring-a-technician": "13.9",
    "truck-cost": "$70.48",
    "markup-margin": "33.3%",
  };
  for (const slug of slugs) {
    const picked = sums.pickCalculatorValues(slug, example[slug]);
    check(`${slug}: example values are accepted`, picked !== null && Object.keys(picked).length === sums.CALCULATOR_FIELD_KEYS[slug].length);
    const s = sums.summarizeCalculator(slug, picked ?? {});
    check(`${slug}: headline is the worked example (${headline[slug]})`, s?.headlineValue === headline[slug], s?.headlineValue);
    check(`${slug}: summary has working lines`, Array.isArray(s?.lines) && s.lines.length >= 3);
    check(`${slug}: has a page`, existsSync(`app/(marketing)/resources/calculators/${slug}/page.tsx`));
  }
  check("a missing field is refused", sums.pickCalculatorValues("break-even", { fixedMonthlyCosts: "1", averageJobRevenue: "2" }) === null);
  check("text in a number field is refused", sums.pickCalculatorValues("break-even", { fixedMonthlyCosts: "1", averageJobRevenue: "<b>2</b>", variableCostPercent: "3" }) === null);
  check("a non-string value is refused", sums.pickCalculatorValues("break-even", { fixedMonthlyCosts: 1, averageJobRevenue: "2", variableCostPercent: "3" }) === null);
  check("extra keys are dropped", !("note" in (sums.pickCalculatorValues("break-even", { ...example["break-even"], note: "hello" }) ?? { note: 1 })));
  check("inputs with no answer -> null summary", sums.summarizeCalculator("break-even", { fixedMonthlyCosts: "1", averageJobRevenue: "0", variableCostPercent: "3" }) === null);

  check("email: ordinary address accepted and lower-cased", list.normalizeListEmail("  Owner@Example.COM ") === "owner@example.com");
  for (const bad of ["", "a@b", "no at sign.com", "two@@example.com", "a b@example.com", "x@example.com, y@example.com", "<x@example.com>", 42, null]) {
    check(`email: ${JSON.stringify(bad)} refused`, list.normalizeListEmail(bad) === null);
  }
  check("the opt-in sentence says how often and how to stop", /month/i.test(list.RESOURCE_LIST_CONSENT_TEXT) && /unsubscribe/i.test(list.RESOURCE_LIST_CONSENT_TEXT));

  const route = read(FILES.emailRoute);
  check("email route recomputes the result on the server", /summarizeCalculator\(/.test(route) && /pickCalculatorValues\(/.test(route));
  check("email route never reads a result from the request", !/body\.(headline|result|lines|summary)/.test(route));
  check("email route is rate limited by address and by inbox", /enforcePublicRateLimit\(\s*"public\.resource_email"/.test(route) && /\bip:/.test(route) && /\bemail\b/.test(route));
  check("email route refuses cross-site posts", /isSameOrigin/.test(route));
  check("email route has a size limit and a honeypot", /MAX_BODY/.test(route) && /website/.test(route));
  check("email route stores an address only when the box was ticked", /subscribe === true/.test(route));
  const form = read(FILES.emailForm);
  check("the opt-in box starts unticked", /useState\(false\)/.test(form) && form.includes("RESOURCE_LIST_CONSENT_TEXT"));
  const subs = read(FILES.subscribers);
  check("subscriber service is server-only and uses the service role", /import "server-only"/.test(subs) && /createServiceRoleClient/.test(subs));
  check("links are compared in constant time", /timingSafeEqual/.test(subs));
  const actions = read(FILES.subscriberActions);
  check("confirm and unsubscribe happen on a button press, not on opening the link", /"use server"/.test(actions) && /confirmResourceSubscriptionAction/.test(actions) && /unsubscribeResourceSubscriptionAction/.test(actions));
  check("the link page acts only through a form posted to a server action", /<form action=\{action\}>/.test(read("shared/components/resources/SubscriberLinkPage.tsx")));
  for (const page of ["confirm", "unsubscribe"]) {
    const src = read(`app/(marketing)/resources/email/${page}/page.tsx`);
    check(`/resources/email/${page} is noindex`, /index: false/.test(src));
    check(`/resources/email/${page} changes nothing when the link is opened`, /<SubscriberLinkPage/.test(src) && !/(confirm|unsubscribe)Subscriber\(/.test(src));
  }
}

// -------------------------------------------------------------- templates
console.log("\nTemplates");
const tpl = await loadPureModule(FILES.templates, "res-tpl");
{
  const ids = tpl.RESOURCE_TEMPLATES.map((t) => t.id);
  check("four templates", ids.length === 4, ids);
  check("ids are unique", new Set(ids).size === ids.length);
  for (const t of tpl.RESOURCE_TEMPLATES) {
    check(`${t.id}: id is a safe slug`, /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.id));
    check(`${t.id}: filename matches format`, new RegExp(`^[a-z0-9-]+\\.${t.format}$`).test(t.filename), t.filename);
    check(`${t.id}: has a content type`, typeof tpl.TEMPLATE_CONTENT_TYPES[t.format] === "string");
    const body = t.render();
    check(`${t.id}: renders substantial content`, typeof body === "string" && body.length > 500, body.length);
    check(`${t.id}: no raw HTML in content`, !/<\s*(script|iframe|html|a\s)/i.test(body));
    check(`${t.id}: lookup by id`, tpl.findResourceTemplate(t.id) === t);
  }
  check("unknown id -> null", tpl.findResourceTemplate("../../etc/passwd") === null);
  check("csv: comma cell is quoted", tpl.csvCell("a,b") === '"a,b"');
  check('csv: quote is doubled', tpl.csvCell('say "hi"') === '"say ""hi"""');
  check("csv: plain cell untouched", tpl.csvCell(12.5) === "12.5");
  const agreement = tpl.findResourceTemplate("maintenance-agreement-outline").render();
  check("agreement says it is not legal advice", /not\*\* legal advice|not legal advice/i.test(agreement));
  check("agreement tells the reader to have an attorney review it", /attorney/i.test(agreement) && /review/i.test(agreement));

  const ex = tpl.pricingWorksheetExample();
  check("worksheet: loaded hourly 37.50", near(ex.loadedHourly, 37.5));
  check("worksheet: direct cost 325.50", near(ex.directCost, 325.5));
  check("worksheet: price 542.50", near(ex.price, 542.5));
  check("worksheet: direct + overhead + margin = price", near(ex.directCost + ex.overheadDollars + ex.marginDollars, ex.price, 1e-9));
  check("worksheet: gross margin 40%", near(ex.grossMargin, 0.4, 1e-9));
  check("worksheet: effective labor rate 109.83", near(ex.effectiveRate, 109.833));
  const sheet = tpl.findResourceTemplate("pricing-worksheet").render();
  check("worksheet CSV shows the computed price", sheet.includes("542.50"));
}

// ------------------------------------------------------------ feed parser
console.log("\nYouTube feed parser");
const feed = await loadPureModule(FILES.feed, "res-feed");
{
  check("two channels", feed.YOUTUBE_CHANNELS.length === 2);
  check("channel ids as specified",
    feed.YOUTUBE_CHANNELS.some((c) => c.channelId === "UCdSTEVXGmwaFg2lm8wHmBtg" && c.label === "Altair HVAC Exploration") &&
    feed.YOUTUBE_CHANNELS.some((c) => c.channelId === "UCXdZpFi6MNVU1w4kSs1Tcww" && c.label === "Altair Operating System"));
  check("feed URL", feed.youtubeFeedUrl("UCdSTEVXGmwaFg2lm8wHmBtg") === "https://www.youtube.com/feeds/videos.xml?channel_id=UCdSTEVXGmwaFg2lm8wHmBtg");
  const sample = `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015">
    <title>Channel</title>
    <entry><id>yt:video:abcDEF12345</id><yt:videoId>abcDEF12345</yt:videoId>
      <title>Capacitor &amp; Contactor: What&#39;s the &quot;Difference&quot;?</title>
      <published>2026-10-01T12:00:00+00:00</published></entry>
    <entry><yt:videoId>javascript:x</yt:videoId><title>Bad id</title></entry>
    <entry><yt:videoId>ZZZ_-yyy987</yt:videoId><title><![CDATA[Pricing <b>basics</b>]]></title>
      <published>not a date</published></entry>
    <entry><yt:videoId>noTitle1234</yt:videoId></entry>
  </feed>`;
  const channel = feed.YOUTUBE_CHANNELS[0];
  const videos = feed.parseYouTubeFeed(sample, channel);
  check("keeps the two valid entries", videos.length === 2, videos.map((v) => v.videoId));
  check("decodes entities", videos[0]?.title === `Capacitor & Contactor: What's the "Difference"?`, videos[0]?.title);
  check("labels each item with its channel", videos.every((v) => v.channelLabel === "Altair HVAC Exploration"));
  check("builds a watch URL from the id only", videos[0]?.url === "https://www.youtube.com/watch?v=abcDEF12345");
  check("feed-level <title> is not an item", !videos.some((v) => v.title === "Channel"));
  check("CDATA title kept as text", videos[1]?.title === "Pricing <b>basics</b>");
  check("unparseable date becomes empty", videos[1]?.publishedAt === "");
  check("garbage feed -> empty list, no throw", feed.parseYouTubeFeed("<html>oops", channel).length === 0);
  check("item cap honoured", feed.parseYouTubeFeed(sample, channel, 1).length === 1);
}

// ----------------------------------------------------- feature honesty
console.log("\nIn Altair OS notes");
const features = await loadPureModule(FILES.features, "res-feat");
{
  const brain = read(FILES.brain);
  const heading = { "price-book": "Price Book", estimates: "Estimates", invoices: "Invoices", dispatch: "Dispatch", reports: "Reports", "time-clock": "Time Clock / Labor" };
  for (const [key, link] of Object.entries(features.ALTAIR_FEATURE_LINKS)) {
    const h = heading[key];
    const at = h ? brain.indexOf(`### ${h}\n`) >= 0 ? brain.indexOf(`### ${h}\n`) : brain.indexOf(`### ${h}\r\n`) : -1;
    const status = at >= 0 ? brain.slice(at, at + 300) : "";
    check(`${key}: ALTair_BRAIN.md marks "${h}" Production`, /\*\*Status:\*\* Production/.test(status));
    check(`${key}: note makes no outcome claim`, !/\b(increase|boost|guarantee|save|grow|double|\d+%)\b/i.test(link.note), link.note);
    check(`${key}: links to a public page`, link.href.startsWith("/") && !link.href.startsWith("//"));
  }
  const tplKeys = tpl.RESOURCE_TEMPLATES.map((t) => t.featureKey);
  check("every template feature key has a note", tplKeys.every((k) => k in features.ALTAIR_FEATURE_LINKS));
}

// ------------------------------------------------- "Keep these numbers"
console.log("\nKeep these numbers: every note is something the product does");
{
  const saved = await loadPureModule(`${LIB}/saved-numbers.ts`, "res-saved");
  const slugs = (await loadPureModule(FILES.catalog, "res-cat-saved")).RESOURCE_CALCULATORS.map((calculator) => calculator.slug);
  const notes = { ...saved.SAVED_NUMBERS_NOTES, "flat-rate": saved.FLAT_RATE_SAVED_NUMBERS_NOTE };
  check("every note belongs to a real calculator", Object.keys(saved.SAVED_NUMBERS_NOTES).every((slug) => slugs.includes(slug)), Object.keys(saved.SAVED_NUMBERS_NOTES));
  for (const [slug, note] of Object.entries(notes)) {
    check(`${slug}: uses the product's full name, once, and never "Altair OS"`, (note.match(/Altair Operating System/g) ?? []).length === 1 && !/Altair OS\b/.test(note), note);
    check(`${slug}: no outcome claim, no price, nothing called free`, !/\b(increase|boost|guarantee|grow|double|more profit|free|\d+%)\b/i.test(note) && !/\$/.test(note), note);
    check(`${slug}: short enough to read in one breath (under 320 characters)`, note.length < 320, note.length);
  }
  // Each note is held to the code that makes it true. If the feature goes, the check fails and the note has to go too.
  const src = (path) => (existsSync(path) ? read(path) : "");
  const starter = src("shared/lib/business-numbers/starter-price-list.ts");
  const setupQueries = src("lib/database/queries/business-setup.ts");
  const home = src("app/(admin)/(home)/page.tsx");
  const jobSection = src("shared/components/jobs/JobProfitabilitySection.tsx");
  const planning = src("shared/lib/business-numbers/planning.ts");
  const planningView = src("shared/components/settings/business-numbers/PlanningView.tsx");
  check("labor-rate: the product has a labor price book item, prices the list from the rate, and lists old beside new", /LABOR_SETUP_KEY = "labor_hour"/.test(starter) && /export async function listOutOfDateRateItems/.test(setupQueries) && /export async function repriceRateItems/.test(setupQueries));
  check("service-call-fee: the product keeps a Service call item that follows the fee", /SERVICE_CALL_SETUP_KEY = "service_call"/.test(starter) && /export async function saveServiceCallItem/.test(setupQueries));
  check("break-even: the dashboard counts the month's jobs against the target", /<MonthlyTargetCard/.test(home) && /computeMonthlyTargetProgress\(/.test(home));
  check("job-profitability: a job shows its profit after labor and shop costs under gross profit", /After labor and shop costs \(an estimate\)/.test(jobSection));
  check("hiring, pay and truck: the three plans exist in the product and start from the saved numbers", /export function hirePlanStart/.test(planning) && /export function payPlanStart/.test(planning) && /export function truckPlanStart/.test(planning));
  check("truck-cost: the truck's monthly cost goes into the hire in one press", /Use it for this hire/.test(planningView));
  check("flat-rate: the guided setup builds a priced starter list into the price book", /export function priceStarterLine/.test(starter) && /export async function saveSetupPriceList/.test(setupQueries));
  const frame = read("shared/components/resources/CalculatorFrame.tsx");
  check("the note sits under the calculator, above the next steps, and only where there is one", frame.indexOf("<SavedNumbersNote") > frame.indexOf("{CALCULATOR_DISCLAIMER} Values marked") && frame.indexOf("<SavedNumbersNote") < frame.indexOf("<NextStep") && /\{savedNumbers \? <SavedNumbersNote/.test(frame));
  check("the price list builder carries its note too", /<SavedNumbersNote[^>]*text=\{FLAT_RATE_SAVED_NUMBERS_NOTE\}/.test(read("app/(marketing)/resources/flat-rate-price-list/page.tsx")));
  check("the note is left out of a printed worksheet and links to a public page", /print:hidden/.test(read("shared/components/resources/SavedNumbersNote.tsx")) && /href=\{savedNumbersPage\.href\}/.test(frame));
  const softwarePaths = ["/hvac-software", "/hvac-dispatch-software", "/hvac-estimating-software", "/hvac-invoicing-software"];
  check("every note has its own link, to one of the public software pages", JSON.stringify(Object.keys(saved.SAVED_NUMBERS_LINKS).sort()) === JSON.stringify(Object.keys(saved.SAVED_NUMBERS_NOTES).sort()) && Object.values(saved.SAVED_NUMBERS_LINKS).every((href) => softwarePaths.includes(href)), saved.SAVED_NUMBERS_LINKS);
}

// ------------------------------------------------------- perimeter + nav
console.log("\nPerimeter, crawl and nav wiring");
const catalog = await loadPureModule(FILES.catalog, "res-cat");
{
  const mw = read(FILES.middleware);
  check("middleware declares the /resources prefix", /RESOURCES_ROUTE_PREFIX = "\/resources"/.test(mw));
  check("middleware isPublicRoute includes isResourcesRoute", /function isPublicRoute[\s\S]*?isResourcesRoute\(pathname\)/.test(mw));
  check("middleware matches children, not lookalikes", mw.includes("pathname.startsWith(`${RESOURCES_ROUTE_PREFIX}/`)"));
  check("robots allows /resources", /"\/resources"/.test(read(FILES.robots)));
  const sm = read(FILES.sitemap);
  check("sitemap lists the Resource Center paths", sm.includes("RESOURCE_STATIC_PATHS"));
  check("catalog lists hub, index, 10 calculators, templates, the price list, the estimate builder, the proposal builder, the business plan, the leak rate calculator, the SEER2 calculator, the superheat calculator, each PT chart, the embed page, guides, library, the forms index and each form", catalog.RESOURCE_STATIC_PATHS.length === 25 + catalog.RESOURCE_EPA608_SECTIONS.length + catalog.RESOURCE_PT_CHART_IDS.length + catalog.RESOURCE_FORM_SLUGS.length, catalog.RESOURCE_STATIC_PATHS);
  for (const path of catalog.RESOURCE_STATIC_PATHS) {
    // Each printable form is served by the one [slug] page.
    const file = catalog.RESOURCE_FORM_SLUGS.some((slug) => path === `${catalog.RESOURCES_FORMS_PATH}/${slug}`)
      ? "app/(marketing)/resources/forms/[slug]/page.tsx"
      : catalog.RESOURCE_EPA608_SECTIONS.some((section) => path === catalog.epa608SectionPath(section))
        ? "app/(marketing)/resources/epa-608-practice-test/[section]/page.tsx"
        : catalog.RESOURCE_PT_CHART_IDS.some((id) => path === catalog.ptChartPath(id))
        ? "app/(marketing)/resources/pt-chart/[refrigerant]/page.tsx"
        : `app/(marketing)${path}/page.tsx`;
    check(`${path} has a page`, existsSync(file), file);
  }
  // Since 2026-12-25 the owner's tools sit in the "Run your shop" menu and the technician's in "Field Tools" (the site audit
  // that day: one "Free tools" menu mixed the two). "Run your shop" still ends with "All free tools",
  // and the footer keeps "All Free Tools".
  const menu = read("shared/lib/site/site-menu.ts");
  check("public menu has a Run your shop group for the owner's tools", /id: "shop",\s*label: "Run your shop"/.test(menu));
  // Renamed from "Tools" on 2026-12-27 (owner: "Yes, rename it"); the footer column has to carry the same name.
  check("public menu has a Field Tools group for the technician's tools", /id: "tools",[\s\S]{0,400}?label: "Field Tools"/.test(menu) && !/label: "Tools"/.test(menu));
  check("the footer column has the menu group's name", /title: "Field Tools"/.test(read("shared/components/marketing/MarketingFooter.tsx")) && !/title: "Tools"/.test(read("shared/components/marketing/MarketingFooter.tsx")));
  check("public menu links the hub as All free tools", /href: "\/resources", label: "All free tools"/.test(menu));
  check("top bar renders the site menu", /SITE_MENU/.test(read(FILES.nav)));
  // 2026-12-27: a longer menu name broke the bar's names onto two lines at 1024 and 1280 px wide.
  check("no name in the top bar may wrap onto a second line", /"inline-flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap /.test(read(FILES.nav)) && (read(FILES.nav).match(/whitespace-nowrap/g) ?? []).length >= 3);
  check("footer links the hub", /href: "\/resources", label: "All Free Tools"/.test(read(FILES.footer)));

  const route = read(FILES.route);
  check("download route rejects unknown ids (dynamicParams = false)", /export const dynamicParams = false/.test(route));
  check("download route sets Content-Disposition from the constant", /filename="\$\{template\.filename\}"/.test(route));
  check("download route sets nosniff", /X-Content-Type-Options/.test(route));

  const frame = read(FILES.frame);
  check("calculator frame renders the shared disclaimer", frame.includes("CALCULATOR_DISCLAIMER"));
  check("disclaimer names accountant and not-advice", /not financial, tax or legal advice/.test(read(FILES.catalog)) && /accountant/.test(read(FILES.catalog)));
  check("catalog and summaries name the same calculators", JSON.stringify(catalog.RESOURCE_CALCULATORS.map((c) => c.slug).sort()) === JSON.stringify(Object.keys(sums.CALCULATOR_FIELD_KEYS).sort()));
  for (const slug of catalog.RESOURCE_CALCULATORS.map((c) => c.slug)) {
    const page = read(`app/(marketing)/resources/calculators/${slug}/page.tsx`);
    check(`${slug} page uses CalculatorFrame with assumptions and how-to`, /<CalculatorFrame/.test(page) && /assumptions=/.test(page) && /howToUse=/.test(page) && /formula=/.test(page));
  }

  // No raw HTML anywhere in the Resource Center beyond the shared JSON-LD serializer.
  const roots = ["app/(marketing)/resources", "shared/components/resources", "shared/lib/resources", "lib/resources"];
  const walk = (dir) => readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  const sources = roots.flatMap(walk).filter((p) => /\.(ts|tsx)$/.test(p));
  const offenders = sources.filter((p) => read(p).includes("dangerouslySetInnerHTML"));
  check("no dangerouslySetInnerHTML in Resource Center sources", offenders.length === 0, offenders);
  // Two files may mention a frame, and only for this site's own embed pages: the "put a calculator on
  // your website" page previews /embed/<id>, and embeds.ts holds the code other sites paste.
  const OWN_EMBED_FILES = ["app/(marketing)/resources/embed/page.tsx", "shared/lib/resources/embeds.ts"];
  // A School lesson plays on its own page (owner, 2026-12-15): one component, YouTube's no-cookie
  // player, and only after the visitor presses play, so no page loads YouTube on its own.
  const LESSON_PLAYER = "shared/components/resources/school/LessonVideo.tsx";
  // The big video at the top of /school: the same rule, one frame after a press.
  const FEATURED_PLAYER = "shared/components/resources/school/FeaturedLesson.tsx";
  // A free tool's own business-channel video, below the tool (owner, 2026-12-19): the same rule.
  const TOOL_PLAYER = "shared/components/resources/ToolVideo.tsx";
  // A tool maker's own video, standing in for a store picture until there is a photo (owner, 2026-12-28): the same rule.
  const STORE_PLAYER = "shared/components/resources/store/VideoPicture.tsx";
  const iframes = sources.filter((p) => /<iframe/i.test(read(p)) && ![...OWN_EMBED_FILES, LESSON_PLAYER, FEATURED_PLAYER, TOOL_PLAYER, STORE_PLAYER].includes(p.split("\\").join("/")));
  check("no other iframes (other videos are links to YouTube)", iframes.length === 0, iframes);
  const player = read(LESSON_PLAYER);
  check(
    "the lesson player loads only after a press, from YouTube's no-cookie address",
    (player.match(/<iframe/g) ?? []).length === 1 &&
      /\{playing \? \(\s*<iframe/.test(player) &&
      /useState<[^>]*>\(null\)/.test(player) &&
      player.includes("https://www.youtube-nocookie.com/embed/"),
  );
  const featured = read(FEATURED_PLAYER);
  check(
    "the School's top video loads only after a press, from YouTube's no-cookie address",
    (featured.match(/<iframe/g) ?? []).length === 1 &&
      /\{playing \? \(\s*<iframe/.test(featured) &&
      /useState\(false\)/.test(featured) &&
      featured.includes("https://www.youtube-nocookie.com/embed/"),
  );
  const toolPlayer = read(TOOL_PLAYER);
  check(
    "a tool's video loads only after a press, from YouTube's no-cookie address",
    (toolPlayer.match(/<iframe/g) ?? []).length === 1 &&
      /\{playing \? \(\s*<iframe/.test(toolPlayer) &&
      /useState\(false\)/.test(toolPlayer) &&
      toolPlayer.includes("https://www.youtube-nocookie.com/embed/"),
  );
  const storePlayer = read(STORE_PLAYER);
  check(
    "a store picture's video loads only after a press, from YouTube's no-cookie address",
    (storePlayer.match(/<iframe/g) ?? []).length === 1 &&
      /\{open \? \(\s*<iframe/.test(storePlayer) &&
      /useState\(false\)/.test(storePlayer) &&
      storePlayer.includes("https://www.youtube-nocookie.com/embed/"),
  );
  check(
    "the only frames are this site's own embed pages",
    /<iframe src=\{embedPath\(tool\.id\)\}/.test(read(OWN_EMBED_FILES[0])) &&
      (read(OWN_EMBED_FILES[0]).match(/<iframe/g) ?? []).length === 1 &&
      /<iframe src="\$\{origin\}\$\{embedPath\(tool\.id\)\}"/.test(read(OWN_EMBED_FILES[1])) &&
      !/youtube|ytimg|vimeo/i.test(read(OWN_EMBED_FILES[0]) + read(OWN_EMBED_FILES[1])),
  );
}

// ------------------------------------------- batch 2: files, carry, metadata
console.log("\nEditable template files (site upgrade batch 2)");
{
  const files = await loadPureModule(`${LIB}/template-files.ts`, "res-files");
  const names = files.TEMPLATE_FILES.map((f) => f.name);
  const inv = await loadPureModule(`${LIB}/invoice-template.ts`, "res-invoice-template");
  const invoiceNames = Object.values(inv.INVOICE_TEMPLATE_FILE_NAMES);
  check("a blank and an example file per template, plus the invoice in Word and Excel", names.length === tpl.RESOURCE_TEMPLATES.length * 2 + 4 + files.FORM_FILES.length && invoiceNames.length === 4 && invoiceNames.every((n) => names.includes(n)), names);
  {
    // The builder's sample service call: 119 + 0.5 x 121 + 36 + 2 x 85 = 385.50;
    // 7% tax on the two taxable lines (206.00) = 14.42; less the $10 discount = 389.92.
    const t = inv.invoiceTemplateTotals(inv.INVOICE_TEMPLATE_EXAMPLE);
    check("invoice example: subtotal 385.50, taxable 206.00", near(t.subtotal, 385.5) && near(t.taxableSubtotal, 206));
    check("invoice example: tax 14.42, total and balance due 389.92", near(t.tax, 14.42) && near(t.total, 389.92) && near(t.balanceDue, 389.92));
    const blank = inv.invoiceTemplateTotals(inv.INVOICE_TEMPLATE_BLANK);
    check("blank invoice totals are zero", blank.subtotal === 0 && blank.total === 0 && blank.balanceDue === 0);
    check("blank and example carry the same fields in the same order", ["company", "details", "customer", "equipment", "work", "closing"].every((k) => JSON.stringify(inv.INVOICE_TEMPLATE_BLANK[k].map((r) => r.label)) === JSON.stringify(inv.INVOICE_TEMPLATE_EXAMPLE[k].map((r) => r.label))));
    const state = read("shared/components/resources/invoice/invoice-state.ts");
    check("example matches the Invoice Builder's sample (number, customer, lines)", ["1042", "Pat Sample", "Diagnostic service call", "CAP-4554", "Example Heating & Cooling Co."].every((s) => state.includes(s) && JSON.stringify(inv.INVOICE_TEMPLATE_EXAMPLE).includes(s)));
    for (const name of [inv.INVOICE_TEMPLATE_FILE_NAMES.docx, inv.INVOICE_TEMPLATE_FILE_NAMES.docxExample]) {
      const bytes = files.TEMPLATE_FILES.find((f) => f.name === name).build();
      const text = new TextDecoder().decode(bytes);
      const tables = text.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g) ?? [];
      check(`${name}: seven tables, every row as wide as its grid`, tables.length === 7 && tables.every((t) => { const cols = (t.match(/<w:gridCol /g) ?? []).length; return (t.match(/<w:tr>[\s\S]*?<\/w:tr>/g) ?? []).every((r) => (r.match(/<w:tc>/g) ?? []).length === cols); }));
      check(`${name}: each table is followed by a paragraph`, !/<\/w:tbl><w:(tbl|sectPr)/.test(text));
    }
    const sheet = new TextDecoder().decode(files.TEMPLATE_FILES.find((f) => f.name === inv.INVOICE_TEMPLATE_FILE_NAMES.xlsxExample).build());
    check("invoice spreadsheet adds up by formula (SUM, SUMIF, ROUND)", /<f>SUM\(F\d+:F\d+\)<\/f>/.test(sheet) && /SUMIF\(E\d+:E\d+,&quot;Y&quot;,F\d+:F\d+\)/.test(sheet) && /ROUND\(F\d+\*F\d+,2\)/.test(sheet));
    check("invoice spreadsheet's cached total is 389.92", /<v>389\.92<\/v>/.test(sheet));
    const page = read("app/(articles)/insights/hvac-invoice-template/page.tsx");
    check("invoice page offers the files above the builder", /<InvoiceTemplateDownloads \/>\s*<InvoiceBuilder \/>/.test(page));
  }
  check("file names are unique safe slugs", new Set(names).size === names.length && names.every((n) => /^[a-z0-9-]+\.(xlsx|docx)$/.test(n)), names);
  for (const file of files.TEMPLATE_FILES) {
    const bytes = file.build();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    check(`${file.name}: a zip (local header first, end record last)`, view.getUint32(0, true) === 0x04034b50 && view.getUint32(bytes.length - 22, true) === 0x06054b50);
    const text = new TextDecoder().decode(bytes);
    check(`${file.name}: carries its main part`, text.includes(file.ext === "xlsx" ? "xl/workbook.xml" : "word/document.xml"));
    check(`${file.name}: no raw HTML`, !/<\s*(script|iframe|html)\b/i.test(text));
  }
  const ooxml = await loadPureModule(`${LIB}/ooxml.ts`, "res-ooxml");
  check("crc32 matches the standard check value", ooxml.crc32(new TextEncoder().encode("123456789")) === 0xcbf43926);
  check("column names run A..Z, AA", ooxml.colName(0) === "A" && ooxml.colName(25) === "Z" && ooxml.colName(26) === "AA");
  check("XML text is escaped", ooxml.escapeXml(`<a & "b">`) === "&lt;a &amp; &quot;b&quot;&gt;");
  const route = read("app/(marketing)/resources/templates/download/[file]/route.ts");
  check("file route rejects unknown names (dynamicParams = false)", /export const dynamicParams = false/.test(route));
  check("file route sets nosniff and an attachment name from the list", /X-Content-Type-Options/.test(route) && /filename="\$\{file\.name\}"/.test(route));
  const ex = tpl.ESTIMATE_EXAMPLE;
  check("estimate example subtotal is 607.00", near(tpl.estimateTotals(ex).subtotal, 607));
}

console.log("\nGood-better-best proposal builder");
{
  const prop = await loadPureModule(`${LIB}/proposal.ts`, "res-proposal");
  const sample = prop.PROPOSAL_SAMPLE;
  check("three tiers, three options in the sample and the blank", prop.PROPOSAL_TIERS.length === 3 && sample.options.length === 3 && prop.PROPOSAL_BLANK.options.length === 3);
  check("prices read with $ and commas; blank, zero and words are no price", prop.proposalPrice("$8,400") === 8400 && prop.proposalPrice(" 10900 ") === 10900 && prop.proposalPrice("") === null && prop.proposalPrice("0") === null && prop.proposalPrice("call us") === null);
  check("sample steps: Better is 2,500 and Best 5,800 over Good; Good has none", JSON.stringify(prop.proposalSteps(sample)) === JSON.stringify([null, 2500, 5800]));
  const flat = { ...sample, options: [sample.options[0], { ...sample.options[1], price: "8400" }, { ...sample.options[2], price: "" }] };
  check("an option priced at or under Good, or unpriced, shows no step", JSON.stringify(prop.proposalSteps(flat)) === JSON.stringify([null, null, null]));
  check("prices hold 30 days from April 14 -> May 14; across a year end too", prop.proposalValidUntil("2026-04-14", "30") === "2026-05-14" && prop.proposalValidUntil("2026-12-08", "30") === "2027-01-07");
  check("no date, no days, zero or more than a year -> no valid-until date", [["", "30"], ["2026-04-14", ""], ["2026-04-14", "0"], ["2026-04-14", "400"], ["April 14", "30"]].every(([d, n]) => prop.proposalValidUntil(d, n) === null));
  check("dates read as words", prop.proposalDateLabel("2026-04-14") === "April 14, 2026" && prop.proposalDateLabel("soon") === "soon");
  check("a text box becomes a list, blanks dropped", JSON.stringify(prop.proposalLines(" a \n\n b\r\nc ")) === JSON.stringify(["a", "b", "c"]));
  check("ready needs a job and two priced options", prop.proposalReady(sample) && !prop.proposalReady(prop.PROPOSAL_BLANK) && !prop.proposalReady({ ...sample, job: " " }) && !prop.proposalReady(flat) === false);
  check("the sample marks itself as made up and never says \"Altair OS\"", /\(sample\)/.test(sample.company) && /\(sample\)/.test(sample.customer) && sample.options.every((o) => /\(sample\)/.test(o.equipment)) && !/Altair OS\b/.test(JSON.stringify(sample)));
  const builder = read("shared/components/resources/proposal/ProposalBuilder.tsx");
  check("the proposal stays in the browser (no fetch, no beacon)", !/fetch\(|sendBeacon|XMLHttpRequest/.test(builder) && /writeStorage\(/.test(builder));
  const page = read("app/(marketing)/resources/good-better-best-proposal/page.tsx");
  const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
  const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
  check(`title <= 60 (${title.length}), description <= 155 (${description.length}), one FAQPage`, title.length > 0 && title.length <= 60 && description.length > 0 && description.length <= 155 && (page.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
}

console.log("\nHVAC business plan builder");
{
  const plan = await loadPureModule(`${LIB}/business-plan.ts`, "res-plan");
  const n = plan.calculatePlan(plan.PLAN_SAMPLE);
  check("sample start-up costs total 35,500 and monthly costs 3,500 + 5,000 owner pay", n.startupTotal === 35500 && n.overheadMonthly === 3500 && n.ownerPay === 5000 && n.fixedMonthly === 8500);
  check("sample break-even: 8,500 / 0.70 = 12,142.86 in sales, 29 jobs at 430", near(n.breakEvenSales, 12142.857) && n.breakEvenJobs === 29);
  check("sample quarter 1: 15 jobs x 430 x 3 = 19,350 sales, 13,545 kept, an 11,955 loss", near(n.quarters[0].sales, 19350) && near(n.quarters[0].grossProfit, 13545) && near(n.quarters[0].profit, -11955));
  check("sample running total: -11,955, -14,880, -8,775, +1,845", [-11955, -14880, -8775, 1845].every((value, index) => near(n.quarters[index].runningTotal, value)));
  check("sample year: 148,350 in sales, 1,845 ahead; first profitable quarter is the third", near(n.yearSales, 148350) && near(n.yearProfit, 1845) && n.firstProfitableQuarter === 2);
  check("sample money needed: 35,500 + 14,880 shortfall + 17,000 cushion = 67,380; 42,380 to borrow after 25,000", near(n.shortfall, 14880) && near(n.cushion, 17000) && near(n.moneyNeeded, 67380) && near(n.toBorrow, 42380));
  check("a break-even of exactly 29 jobs is 29, not 30", plan.calculatePlan({ ...plan.PLAN_SAMPLE, avgTicket: "500", directCostPercent: "50", ownerPay: "3750" }).breakEvenJobs === 29);
  const blank = plan.calculatePlan(plan.PLAN_BLANK);
  check("a blank plan has no forecast, no break-even and needs no money", !blank.hasForecast && blank.breakEvenJobs === null && blank.moneyNeeded === 0 && blank.toBorrow === 0 && blank.shortfall === 0);
  const noDirect = plan.calculatePlan({ ...plan.PLAN_SAMPLE, directCostPercent: "" });
  check("a blank job-cost share is not read as zero: no forecast, no break-even", !noDirect.hasForecast && noDirect.breakEvenSales === null && noDirect.shortfall === 0);
  const silly = plan.calculatePlan({ ...plan.PLAN_SAMPLE, directCostPercent: "100" });
  check("job costs of 100% or more give no break-even instead of dividing by zero", silly.breakEvenSales === null && !silly.hasForecast);
  const rich = plan.calculatePlan({ ...plan.PLAN_SAMPLE, cashOnHand: "500000" });
  check("more cash than the plan needs borrows nothing, never a negative", rich.toBorrow === 0);
  const fade = plan.calculatePlan({ ...plan.PLAN_SAMPLE, jobs: ["60", "", "", ""] });
  check("a good first quarter followed by losses is not 'covering its costs'", fade.firstProfitableQuarter === null && /not yet covering/.test(plan.planVerdict(fade)));
  const fast = plan.calculatePlan({ ...plan.PLAN_SAMPLE, jobs: ["60", "60", "60", "60"] });
  check("a plan that makes money from month one has no shortfall", fast.shortfall === 0 && fast.firstProfitableQuarter === 0);
  check("amounts read with $ and commas; blank, negative and words are no amount", plan.planAmount("$18,000") === 18000 && plan.planAmount("30%") === 30 && plan.planAmount("") === null && plan.planAmount("-5") === null && plan.planAmount("lots") === null);
  check("dollars print whole with commas and a minus for a loss", plan.planUsd(12142.857) === "$12,143" && plan.planUsd(-15300) === "-$15,300" && plan.planUsd(0) === "$0" && plan.planUsd(-12112.5) === "-$12,113" && plan.planUsd(31237.499999999996) === "$31,238" && plan.planUsd(-0.2) === "$0");
  check("seven steps; the sample fills all seven and the blank none", plan.PLAN_STEPS.length === 7 && plan.planProgress(plan.PLAN_SAMPLE) === 7 && plan.planProgress(plan.PLAN_BLANK) === 0);
  check("the verdict names the quarter the business starts covering its costs", /months 7-9/.test(plan.planVerdict(n)) && plan.planVerdict(blank) === "");
  check("the sample marks itself as made up and never says \"Altair OS\"", /\(sample\)/.test(plan.PLAN_SAMPLE.company) && /\(sample\)/.test(plan.PLAN_SAMPLE.owner) && !/Altair OS\b/.test(JSON.stringify(plan.PLAN_SAMPLE)));
  check("a blank plan opens with the usual cost headings and no amounts", plan.PLAN_BLANK.startup.length === 7 && plan.PLAN_BLANK.overhead.length === 7 && [...plan.PLAN_BLANK.startup, ...plan.PLAN_BLANK.overhead].every((row) => row.label !== "" && row.amount === ""));
  const builder = read("shared/components/resources/plan/PlanBuilder.tsx");
  check("the plan stays in the browser (no fetch, no beacon); the Word file is written in the page", !/fetch\(|sendBeacon|XMLHttpRequest/.test(builder) && /writeStorage\(/.test(builder) && /buildDocx\(/.test(builder));
  const page = read("app/(marketing)/resources/hvac-business-plan/page.tsx");
  const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
  const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
  check(`title <= 60 (${title.length}), description <= 155 (${description.length}), one FAQPage`, title.length > 0 && title.length <= 60 && description.length > 0 && description.length <= 155 && (page.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
  check("the page quotes no dollar figure for starting a company and cites the SBA for the section names", !/\$\d/.test(page) && /sba\.gov/.test(page) && /not financial, tax or legal advice/.test(page));
}

console.log("\nRefrigerant leak rate calculator");
{
  const leak = await loadPureModule(`${LIB}/leak-rate.ts`, "res-leak");
  const ex = leak.LEAK_RATE_EXAMPLE;
  const r = leak.calculateLeakRate({ method: "annualizing", fullCharge: ex.fullCharge, added: ex.added, days: ex.days });
  check("annualizing example: 9 / 120 = 0.075; 146 / 365 = 0.4; 0.075 / 0.4 x 100 = 18.75%", near(r.share, 0.075) && near(r.yearShare, 0.4) && near(r.rate, 18.75) && r.daysUsed === 146);
  check("annualizing: more than 365 days is capped at 365; blank or zero days is read as 365", near(leak.calculateLeakRate({ method: "annualizing", fullCharge: 100, added: 12, days: 500 }).rate, 12) && near(leak.calculateLeakRate({ method: "annualizing", fullCharge: 100, added: 12, days: 0 }).rate, 12) && near(leak.calculateLeakRate({ method: "annualizing", fullCharge: 100, added: 12, days: Number.NaN }).rate, 12));
  check("annualizing: 5 lb into 100 lb after 73 days (a fifth of a year) is 25%", near(leak.calculateLeakRate({ method: "annualizing", fullCharge: 100, added: 5, days: 73 }).rate, 25));
  check("rolling average: 15 lb over the past year into 120 lb is 12.5%, whatever the days field says", near(leak.calculateLeakRate({ method: "rolling", fullCharge: 120, added: 15, days: 30 }).rate, 12.5));
  check("no full charge or negative pounds -> no result; zero pounds added is 0%", leak.calculateLeakRate({ method: "rolling", fullCharge: 0, added: 5, days: 0 }) === null && leak.calculateLeakRate({ method: "rolling", fullCharge: 50, added: -1, days: 0 }) === null && leak.calculateLeakRate({ method: "rolling", fullCharge: 50, added: 0, days: 0 }).rate === 0);
  check("the three rates are 10, 20 and 30 percent (84.106(c)(2), 82.157(c)(2))", JSON.stringify(leak.LEAK_APPLIANCES.map((a) => [a.id, a.threshold])) === JSON.stringify([["comfort", 10], ["commercial", 20], ["industrial", 30]]));
  check("the rules start at 15 lb for HFCs (84.106(a)) and 50 lb for ozone-depleting refrigerant (82.157(a))", JSON.stringify(leak.LEAK_REFRIGERANTS.map((g) => [g.id, g.minCharge, g.rule])) === JSON.stringify([["hfc", 15, "40 CFR 84.106"], ["ods", 50, "40 CFR 82.157"]]));
  const a = (rate, charge, kind, gas, res = false) => leak.assessLeakRate(rate, charge, kind, gas, res);
  check("over means over: exactly 10% on comfort cooling is not over, 10.01% is", !a(10, 120, "comfort", "hfc").over && a(10.01, 120, "comfort", "hfc").over && a(10, 120, "comfort", "hfc").covered);
  check("18.75% is over for comfort cooling, under for commercial (20%) and industrial (30%)", a(18.75, 120, "comfort", "hfc").over && !a(18.75, 120, "commercial", "hfc").over && !a(18.75, 120, "industrial", "hfc").over);
  check("HFC: 14.9 lb is not covered, 15 lb is; a residential or light commercial unit is not covered at any size", !a(50, 14.9, "comfort", "hfc").covered && a(50, 15, "comfort", "hfc").covered && !a(50, 40, "comfort", "hfc", true).covered && /residential and light commercial/.test(a(50, 40, "comfort", "hfc", true).notCoveredWhy));
  check("ozone-depleting: 49 lb is not covered, 50 lb is, and the residential switch does not apply to it", !a(50, 49, "comfort", "ods").covered && a(50, 50, "comfort", "ods").covered && a(50, 60, "comfort", "ods", true).covered);
  check("pounds at the threshold: 10% of 120 lb over 146 days is 4.8 lb; over a year (rolling) 12 lb", near(leak.poundsAtThreshold(120, 10, "annualizing", 146), 4.8) && near(leak.poundsAtThreshold(120, 10, "rolling", 0), 12) && near(leak.calculateLeakRate({ method: "annualizing", fullCharge: 120, added: 4.8, days: 146 }).rate, 10));
  check("the rate prints to one decimal", leak.leakPercent(18.75) === "18.8%" && leak.leakPercent(r.rate) === "18.8%" && leak.leakPercent(10) === "10.0%" && leak.leakPercent(0) === "0.0%");
  const tool = read("shared/components/resources/field/LeakRateCalculator.tsx");
  check("the calculator stays in the browser and says it is not legal advice", !/fetch\(|sendBeacon|XMLHttpRequest/.test(tool) && /not legal advice/.test(tool));
  const page = read("app/(marketing)/resources/refrigerant-leak-rate-calculator/page.tsx");
  const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
  const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
  check(`title <= 60 (${title.length}), description <= 155 (${description.length}), one FAQPage`, title.length > 0 && title.length <= 60 && description.length > 0 && description.length <= 155 && (page.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
  check("the page cites the four CFR sections on govinfo.gov, EPA's page, the date read and the edition", ["sectionnum=102", "sectionnum=106", "sectionnum=152", "sectionnum=157"].every((s) => page.includes(s)) && /epa\.gov\/hfcs/.test(page) && /SOURCES_CHECKED = "December 8, 2026"/.test(page) && /July 1, 2025/.test(page) && /not legal advice/i.test(page));
}

console.log("\nSEER to SEER2");
{
  const s = await loadPureModule(`${LIB}/seer2.ts`, "res-seer2");
  const pair = (metric, old) => s.SEER2_PAIRS.filter((p) => p.metric === metric && p.old === old).map((p) => p.next);
  check("DOE's SEER pairs (82 FR 1786, Tables V-29 and V-30): 14 -> 13.4, 15 -> 14.3, 14.5 -> 13.8, 12 -> 11.7 / 11.9 / 12", JSON.stringify([pair("SEER", 14), pair("SEER", 15), pair("SEER", 14.5), pair("SEER", 12)]) === JSON.stringify([[13.4], [14.3], [13.8], [11.7, 11.9, 12]]));
  check("DOE's HSPF and EER pairs: 8.8 -> 7.5, 8.0 -> 6.7, 7.4 -> 6.3, 7.2 -> 6.1; 12.2 -> 11.7, 10.2 -> 9.8, 11.0 -> 10.6", JSON.stringify([pair("HSPF", 8.8), pair("HSPF", 8.0), pair("HSPF", 7.4), pair("HSPF", 7.2), pair("EER", 12.2), pair("EER", 10.2), pair("EER", 11.0)]) === JSON.stringify([[7.5], [6.7], [6.3], [6.1], [11.7], [9.8], [10.6]]));
  const e = (eq, m, x, d = "to-new") => s.estimateSeer2(eq, m, x, d);
  check("a rating that is one of DOE's pairs returns DOE's figure, both ways", e("split-ac", "SEER", 14).official === 13.4 && e("split-ac", "SEER", 15).official === 14.3 && e("split-ac", "SEER", 14.5).official === 13.8 && e("split-hp", "HSPF", 8.8).official === 7.5 && e("split-ac", "SEER", 13.4, "to-old").official === 14 && e("package-hp", "HSPF", 6.7, "to-old").official === 8);
  const sixteen = e("split-ac", "SEER", 16);
  check("16 SEER split AC is an estimate of 15.2 to 15.3 SEER2 (16 x 13.8/14.5 to 16 x 13.4/14), never marked official", sixteen.official === null && near(sixteen.low, 16 * 13.8 / 14.5) && near(sixteen.high, 16 * 13.4 / 14) && s.ratingRange(sixteen) === "15.2 to 15.3");
  check("a split heat pump has one ratio, so its estimate is one number: 16 SEER -> 15.3", s.ratingRange(e("split-hp", "SEER", 16)) === "15.3");
  check("the estimate runs backwards: its own answer converts back to the start", near(e("split-hp", "SEER", e("split-hp", "SEER", 18).low, "to-old").low, 18));
  check("no rating, a negative rating, or a metric DOE gave no pair for -> no estimate", e("split-ac", "SEER", 0) === null && e("split-ac", "SEER", -3) === null && e("split-ac", "HSPF", 8.8) === null && e("split-hp", "EER", 12) === null);
  check("regions (10 CFR 430.32(c)(6)): Texas and Florida southeast, Arizona and California southwest, Utah and Ohio north; 50 states plus DC, Puerto Rico and the territories", s.seer2Region("Texas") === "southeast" && s.seer2Region("Florida") === "southeast" && s.seer2Region("Arizona") === "southwest" && s.seer2Region("California") === "southwest" && s.seer2Region("Utah") === "north" && s.seer2Region("Ohio") === "north" && s.SEER2_PLACES.length === 53 && new Set(s.SEER2_PLACES).size === 53);
  const m = (eq, region, big = false) => s.seer2Minimum(eq, region, big);
  check("split AC minimums: 13.4 north; 14.3 / 13.8 southeast by size; southwest adds EER2 11.7 / 11.2, 9.8 at the higher level", m("split-ac", "north").seer2 === 13.4 && m("split-ac", "north", true).seer2 === 13.4 && m("split-ac", "southeast").seer2 === 14.3 && m("split-ac", "southeast", true).seer2 === 13.8 && m("split-ac", "southeast").eer2 === null && m("split-ac", "southwest").eer2 === 11.7 && m("split-ac", "southwest", true).eer2 === 11.2 && m("split-ac", "southwest").eer2High === 9.8);
  check("heat pump and package minimums: split HP 14.3 / 7.5 everywhere; package HP 13.4 / 6.7; package AC 13.4, EER2 10.6 only in the southwest", m("split-hp", "north").seer2 === 14.3 && m("split-hp", "southwest").hspf2 === 7.5 && m("package-hp", "southeast").hspf2 === 6.7 && m("package-ac", "north").eer2 === null && m("package-ac", "southwest").eer2 === 10.6 && m("package-ac", "southeast").seer2 === 13.4);
  check("the national table has the eight product classes of 430.32(c)(5)", s.SEER2_NATIONAL_TABLE.length === 8 && s.SEER2_NATIONAL_TABLE.map((r) => r.seer2).join() === "13.4,13.4,14.3,13.4,13.4,12,11.7,11.9");
  const page = read("app/(marketing)/resources/seer-to-seer2-calculator/page.tsx");
  const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
  const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
  check(`title <= 60 (${title.length}), description <= 155 (${description.length}), one FAQPage`, title.length > 0 && title.length <= 60 && description.length > 0 && description.length <= 155 && (page.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
  check("the page says there is no official formula, labels estimates, and cites the CFR and both Federal Register rules", /no official formula/i.test(page) && /estimate/i.test(page) && /sectionnum=32/.test(page) && /2016-29992/.test(page) && /2016-30004/.test(page));
  const tool = read("shared/components/resources/field/Seer2Converter.tsx");
  check("the converter sends nothing typed and tells the reader to use the certified rating", !/fetch\(|sendBeacon|XMLHttpRequest/.test(tool) && /AHRI certificate/.test(tool));
}

console.log("\nPT charts, superheat and subcooling");
{
  const pt = await loadPureModule(`${LIB}/pt-charts.ts`, "res-pt");
  const cat = await loadPureModule(FILES.catalog, "res-cat-pt");
  const R = Object.fromEntries(pt.PT_REFRIGERANTS.map((r) => [r.id, r]));
  check("three refrigerants, the same ids the catalog (and so the sitemap) lists", JSON.stringify(pt.PT_REFRIGERANTS.map((r) => r.id)) === JSON.stringify(cat.RESOURCE_PT_CHART_IDS));
  for (const r of pt.PT_REFRIGERANTS) {
    check(`${r.name}: 39 rows from -40 to 150 F in 5 F steps, both columns rising, vapor never above liquid`, r.rows.length === 39 && r.rows[0][0] === -40 && r.rows[38][0] === 150 && r.rows.every((row, i) => i === 0 || row[0] - r.rows[i - 1][0] === 5) && pt.tableProblems(r.rows).length === 0, pt.tableProblems(r.rows));
    check(`${r.name}: at least two named sources with links, and a cross-check note`, r.sources.length >= 2 && r.sources.every((s) => /^https:\/\//.test(s.href) && s.label.length > 10) && r.crossCheck.length > 20);
  }
  // Spot values as published (Arkema 05-2025; Honeywell G525-002 for the R-410A vapor column).
  const row = (id, t) => R[id].rows.find((x) => x[0] === t);
  check("published spot values: R-454B 40 F = 112.0 / 107.0, 100 F = 300.8 / 290.9; R-32 40 F = 121.0, 100 F = 325.7; R-410A 40 F = 118.8 / 118.4, 100 F = 318.6 / 317.6", JSON.stringify([row("r-454b", 40), row("r-454b", 100), row("r-32", 40), row("r-32", 100), row("r-410a", 40), row("r-410a", 100)]) === JSON.stringify([[40, 112.0, 107.0], [100, 300.8, 290.9], [40, 121.0, 121.0], [100, 325.7, 325.7], [40, 118.8, 118.4], [100, 318.6, 317.6]]));
  check("R-32 is one column (liquid = vapor on every row); the two blends are not", R["r-32"].rows.every((x) => x[1] === x[2]) && !R["r-32"].blend && R["r-454b"].blend && R["r-454b"].rows.every((x) => x[1] > x[2]));
  const rows = R["r-454b"].rows;
  check("a lookup on a row returns the row; between rows it reads in a straight line", pt.pressureAt(rows, 40, "liquid") === 112.0 && near(pt.pressureAt(rows, 42.5, "vapor"), (107.0 + 117.8) / 2) && near(pt.tempAt(rows, 107.0, "vapor"), 40) && near(pt.tempAt(rows, (112.0 + 123.1) / 2, "liquid"), 42.5));
  check("pressure -> temperature -> pressure comes back to the start", near(pt.pressureAt(rows, pt.tempAt(rows, 250, "liquid"), "liquid"), 250) && near(pt.pressureAt(rows, pt.tempAt(rows, 95, "vapor"), "vapor"), 95));
  check("outside the chart there is no answer, not a guess", pt.pressureAt(rows, -41, "liquid") === null && pt.pressureAt(rows, 151, "vapor") === null && pt.tempAt(rows, 5, "vapor") === null && pt.tempAt(rows, 900, "liquid") === null && pt.tempAt(rows, Number.NaN, "liquid") === null);
  check("the chart's own ends are inside it", pt.tempAt(rows, 8.4, "vapor") === -40 && near(pt.tempAt(rows, 576.8, "liquid"), 150));
  const sh = pt.superheat(rows, 107.0, 52);
  const sc = pt.subcooling(rows, 300.8, 90);
  check("R-454B superheat uses the vapor column (107.0 psig -> 40 F; a 52 F line is 12 F) and subcooling the liquid column (300.8 psig -> 100 F; a 90 F line is 10 F)", near(sh.saturationF, 40) && near(sh.superheatF, 12) && near(sc.saturationF, 100) && near(sc.subcoolingF, 10));
  check("the same pressure reads a higher saturation temperature on the vapor column than on the liquid column (glide)", pt.tempAt(rows, 120, "vapor") > pt.tempAt(rows, 120, "liquid") && pt.tempAt(rows, 120, "vapor") - pt.tempAt(rows, 120, "liquid") < 4);
  check("a missing reading or a pressure off the chart gives no superheat or subcooling", pt.superheat(rows, Number.NaN, 50) === null && pt.superheat(rows, 107, Number.NaN) === null && pt.subcooling(rows, 2000, 90) === null);
  check("one decimal, and no minus zero", pt.oneDecimal(12) === "12.0" && pt.oneDecimal(39.96) === "40.0" && pt.oneDecimal(-3.26) === "-3.3");
  const tool = read("shared/components/resources/field/PtTool.tsx");
  check("the tool sends nothing typed and points to the manufacturer's target", !/fetch\(|sendBeacon|XMLHttpRequest/.test(tool) && /manufacturer's target|manufacturer&apos;s target/.test(tool));
  const chartPage = read("app/(marketing)/resources/pt-chart/[refrigerant]/page.tsx");
  check("chart pages exist only for the listed refrigerants, with one FAQPage and their sources", /export const dynamicParams = false/.test(chartPage) && (chartPage.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1 && /SourceList/.test(chartPage));
  for (const r of pt.PT_REFRIGERANTS) {
    const title = `${r.name} PT Chart: Pressure Temperature Chart (Printable)`;
    check(`${r.name}: chart page title <= 60 (${title.length})`, title.length <= 60);
  }
  const page = read("app/(marketing)/resources/superheat-subcooling-calculator/page.tsx");
  const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
  const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
  check(`superheat page: title <= 60 (${title.length}), description <= 155 (${description.length}), one FAQPage, gives no target values`, title.length > 0 && title.length <= 60 && description.length > 0 && description.length <= 155 && (page.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1 && /does not give targets/.test(page));
}

console.log("\nEPA 608 practice test");
{
  const cat = await loadPureModule(FILES.catalog, "res-cat-608");
  const bankSource = read("shared/lib/resources/exam-prep/epa608-questions.ts");
  const bank = [...bankSource.matchAll(/^  (\{"id": .*\}),?$/gm)].map((match) => JSON.parse(match[1]));
  const EXAMS = ["epa-608-core", "epa-608-type-1", "epa-608-type-2", "epa-608-type-3"];
  const by = (exam) => bank.filter((q) => q.exam === exam);
  check(`the bank parses and every section can fill a 25-question practice test (${EXAMS.map((e) => by(e).length).join(", ")})`, bank.length > 0 && EXAMS.every((exam) => by(exam).length >= 25), EXAMS.map((e) => by(e).length));
  check("every question belongs to one of the four sections, with a unique id", bank.every((q) => EXAMS.includes(q.exam)) && new Set(bank.map((q) => q.id)).size === bank.length);
  check("every question has four distinct choices and a keyed answer among them", bank.every((q) => q.choices.length === 4 && new Set(q.choices).size === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4));
  check("every rule question carries its quote and a 40 CFR 82 cite; table questions cite Table 1 and publish no quote; general and calc questions have no quote", bank.every((q) => (q.basis === "law" ? q.quote.length >= 20 && q.cite.startsWith("40 CFR 82.") : q.basis === "code" ? q.quote === "" && /Table 1/.test(q.cite) : (q.basis === "general" || q.basis === "calc") && q.quote === "")));
  check("no question offers 'all of the above' or 'none of the above'", bank.every((q) => !/all of the above|none of the above/i.test(q.choices.join(" "))));
  const letters = [0, 1, 2, 3].map((i) => bank.filter((q) => q.answer === i).length);
  check(`the correct answer is spread across the four letters (${letters.join(", ")})`, Math.min(...letters) >= bank.length * 0.18);
  const epa = read("shared/lib/resources/exam-prep/epa608.ts");
  check("each section is 25 questions at a 70 percent pass line, drawn at random, with the clock marked as our own", /questions: 25/.test(epa) && /passPct: 70/.test(epa) && /draw: "random"/.test(epa) && /paceIsOurs: true/.test(epa));
  const coreTopics = [...epa.matchAll(/topic\("([a-z0-9-]+)"/g)].map((m) => m[1]);
  check("every topic a question names is a topic of its section's blueprint", bank.every((q) => coreTopics.includes(q.topic)), [...new Set(bank.map((q) => q.topic).filter((x) => !coreTopics.includes(x)))]);
  check("the catalog lists the four section pages the blueprint has", JSON.stringify(cat.RESOURCE_EPA608_SECTIONS) === JSON.stringify(["core", "type-1", "type-2", "type-3"]) && ["core", "type-1", "type-2", "type-3"].every((slug) => epa.includes(`"${slug}"`)));
  const page = read("app/(marketing)/resources/epa-608-practice-test/page.tsx");
  const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
  const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
  check(`title <= 60 (${title.length}), description <= 155 (${description.length}), one FAQPage`, title.length > 0 && title.length <= 60 && description.length > 0 && description.length <= 155 && (page.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
  check("the page says these are not the real test questions, is not EPA-approved, and that the clock is our own", /our own questions/.test(page) && /not approved or reviewed by EPA/.test(page) && /The clock is our own/.test(page));
  const route = read("app/(marketing)/resources/epa-608-practice-test/bank/[exam]/route.ts");
  check("the bank route is static, serves only the four sections and is marked noindex", /dynamicParams = false/.test(route) && /force-static/.test(route) && /noindex/.test(route));
  const engine = read("shared/components/resources/exam-prep/ExamPractice.tsx");
  check("the engine still defaults to the Utah exams, their bank address and their saved progress", /bankBase = "\/utah\/practice-exam\/bank"/.test(engine) && /UTAH_STORAGE_KEY = "altair_utah_exam_prep_v1"/.test(engine) && /blueprints = UTAH_BLUEPRINTS/.test(engine));
}

console.log("\nPrintable forms");
{
  const forms = await loadPureModule(`${LIB}/forms.ts`, "res-forms");
  const formFiles = await loadPureModule(`${LIB}/template-files.ts`, "res-form-files");
  const cat = await loadPureModule(FILES.catalog, "res-cat-forms");
  const list = forms.RESOURCE_FORMS;
  check("the catalog's form slugs are the forms list, in order", JSON.stringify(cat.RESOURCE_FORM_SLUGS) === JSON.stringify(list.map((f) => f.slug)) && cat.RESOURCES_FORMS_PATH === forms.RESOURCES_FORMS_PATH);
  check("slugs and file names are unique safe slugs", new Set(list.map((f) => f.slug)).size === list.length && list.every((f) => /^[a-z0-9-]+$/.test(f.slug) && /^altair-[a-z0-9-]+$/.test(f.fileBase)));
  check("a blank and an example Word file per form", formFiles.FORM_FILES.length === list.length * 2 && list.every((f) => ["blank", "example"].every((v) => formFiles.FORM_FILES.some((file) => file.name === forms.formFileName(f, v)))));
  const page = read("app/(marketing)/resources/forms/[slug]/page.tsx");
  check("the form page serves only listed forms and carries one FAQPage", /export const dynamicParams = false/.test(page) && (page.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
  const tool = read("shared/components/resources/forms/FormTool.tsx");
  check("the company name stays in the browser (no fetch, no beacon)", !/fetch\(|sendBeacon|XMLHttpRequest/.test(tool) && /writeStorage\(/.test(tool));
  for (const form of list) {
    check(`${form.slug}: title <= 60 (${form.metaTitle.length}) and description <= 155 (${form.metaDescription.length})`, form.metaTitle.length > 0 && form.metaTitle.length <= 60 && form.metaDescription.length > 0 && form.metaDescription.length <= 155);
    check(`${form.slug}: has steps, a guide, five questions and related pages`, form.howToUse.length >= 4 && form.guide.length >= 2 && form.faq.length === 5 && form.related.length === 3);
    check(`${form.slug}: related pages exist in the catalog or are known public pages`, form.related.every((r) => cat.RESOURCE_STATIC_PATHS.includes(r.href.split("#")[0])), form.related.map((r) => r.href));
    check(`${form.slug}: never "Altair OS", no price and no "industry average"`, !/Altair OS\b|\$\d|industry average/i.test(JSON.stringify(form)));
    check(`${form.slug}: every table row is as wide as its columns, and the example fits its blanks`, form.sections.filter((s) => s.kind === "table").every((s) => s.columns.length === s.widths.length && s.rows.every((r) => r.cells.length === s.columns.length && (!r.example || r.example.length === r.cells.filter((c) => c === "").length))));
    check(`${form.slug}: a form built on a rule carries its notice, its sources and the day they were read`, !form.sources || (form.sources.length >= 2 && typeof form.notice === "string" && /not legal advice/.test(form.notice) && /\d{4}/.test(form.sourcesChecked ?? "") && form.sources.every((s) => /^https:\/\/(www\.govinfo\.gov|www\.epa\.gov)\//.test(s.href))));
    check(`${form.slug}: the example marks itself as made up`, /made-up/.test(form.exampleKicker) && form.fields.some((f) => /\(sample\)/.test(f.example)));
    for (const variant of ["blank", "example"]) {
      const file = formFiles.FORM_FILES.find((f) => f.name === forms.formFileName(form, variant));
      const text = new TextDecoder("latin1").decode(file.build());
      check(`${file.name}: a Word file with the form's title`, text.startsWith("PK") && text.includes("word/document.xml") && file.ext === "docx");
    }
  }
}

console.log("\nCarry my numbers and calculator pages");
{
  const carry = read("shared/components/resources/calc/carry.ts");
  check("carried numbers live in localStorage only (no fetch, no beacon)", /localStorage/.test(carry) && !/fetch\(|sendBeacon|XMLHttpRequest/.test(carry));
  check("reads, writes and removals are each wrapped in try/catch", (carry.match(/try \{/g) ?? []).length >= 3 && (carry.match(/catch \{/g) ?? []).length >= 3);
  const hook = read("shared/components/resources/calc/useCalculatorTool.ts");
  check("calculator use is tracked by name only", /trackEngagement\("calculator_used", slug\)/.test(hook));
  for (const slug of catalog.RESOURCE_CALCULATORS.map((c) => c.slug)) {
    const page = read(`app/(marketing)/resources/calculators/${slug}/page.tsx`);
    check(`${slug}: has an FAQ (one FAQPage JSON-LD, built by the frame)`, /faq=\{/.test(page));
    const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
    const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
    const absolute = /title: \{ absolute: TITLE \}/.test(page);
    const shownTitle = absolute ? title : `${title} · Altair Operating System`;
    check(`${slug}: title ≤ 60 characters (${shownTitle.length})`, shownTitle.length > 0 && shownTitle.length <= 60, shownTitle);
    check(`${slug}: description ≤ 155 characters (${description.length})`, description.length > 0 && description.length <= 155, description);
  }
  const frame = read(FILES.frame);
  check("the frame emits exactly one FAQPage", (frame.match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
  for (const path of ["app/(marketing)/resources/templates/page.tsx", "app/(marketing)/resources/calculators/page.tsx"]) {
    const page = read(path);
    const title = page.match(/const TITLE = "([^"]+)"/)?.[1] ?? "";
    const description = (page.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "").trim();
    check(`${path}: title ≤ 60 with the site suffix`, `${title} · Altair Operating System`.length <= 60, title);
    check(`${path}: description ≤ 155`, description.length > 0 && description.length <= 155, description.length);
  }
  check("templates page has one FAQPage", (read("app/(marketing)/resources/templates/page.tsx").match(/buildFaqPageStructuredData\(/g) ?? []).length === 1);
  const labor = read("app/(marketing)/resources/calculators/labor-rate/page.tsx");
  check("the quick labor rate page keeps its own canonical and links the workspace", /calculatorPath\("labor-rate"\)/.test(labor) && /LABOR_WORKSPACE_PATH/.test(labor) && !/redirect\(/.test(labor));
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) process.exit(1);
