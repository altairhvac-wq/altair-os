import { calculatePlan, planAmount, planDateLabel, planLines, planUsd, planVerdict, PLAN_QUARTERS, type PlanDoc, type PlanRow } from "./business-plan";
import type { DocxBlock, DocxCell } from "./ooxml";

/**
 * The business plan as Word blocks, built in the browser from what the owner
 * typed (shared/lib/resources/ooxml.ts writes the file). The same sections
 * and the same numbers as the printed sheet; an empty answer becomes lines
 * to write on.
 */

const PAGE = 10080;

function prose(blocks: DocxBlock[], label: string | null, value: string, lines = 3): void {
  if (label) blocks.push({ kind: "subheading", text: label });
  if (value.trim()) for (const paragraph of planLines(value)) blocks.push({ kind: "para", text: paragraph });
  else for (let index = 0; index < lines; index += 1) blocks.push({ kind: "line" });
}

function bullets(blocks: DocxBlock[], label: string | null, value: string, lines = 4): void {
  if (label) blocks.push({ kind: "subheading", text: label });
  const items = planLines(value);
  if (items.length > 0) for (const item of items) blocks.push({ kind: "bullet", text: item });
  else for (let index = 0; index < lines; index += 1) blocks.push({ kind: "line" });
}

const right = (text: string, bold = false): DocxCell => ({ text, align: "right", bold });
const dollars = (value: number, blank = false) => (blank ? "" : planUsd(value));

function costTable(rows: readonly PlanRow[], extra: readonly { label: string; value: number }[], totalLabel: string, total: number): DocxBlock {
  const body: DocxCell[][] = rows
    .filter((row) => row.label.trim() !== "" || row.amount.trim() !== "")
    .map((row) => {
      const amount = planAmount(row.amount);
      return [row.label, right(amount !== null && amount > 0 ? planUsd(amount) : "")];
    });
  for (const line of extra) body.push([line.label, right(line.value > 0 ? planUsd(line.value) : "")]);
  body.push([{ text: totalLabel, bold: true, shade: true }, { text: dollars(total, total === 0), bold: true, align: "right", shade: true }]);
  return { kind: "table", widths: [PAGE - 2200, 2200], rows: body, borders: "grid", rowHeight: 300 };
}

export function planBlocks(doc: PlanDoc): DocxBlock[] {
  const numbers = calculatePlan(doc);
  const blocks: DocxBlock[] = [
    { kind: "title", text: doc.company.trim() || "Business plan" },
    { kind: "subtitle", text: "Business plan" },
    { kind: "field", label: "Owner", value: doc.owner.trim() || undefined },
    { kind: "field", label: "Location", value: doc.cityState.trim() || undefined },
    { kind: "field", label: "Phone", value: doc.phone.trim() || undefined },
    { kind: "field", label: "Date", value: doc.date ? planDateLabel(doc.date) : undefined },
  ];

  blocks.push({ kind: "heading", text: "1. Summary" });
  prose(blocks, null, doc.summary, 5);

  blocks.push({ kind: "heading", text: "2. The company" });
  blocks.push({ kind: "field", label: "Business structure", value: doc.structure.trim() || undefined });
  blocks.push({ kind: "field", label: "Licenses and certifications", value: doc.license.trim() || undefined });
  prose(blocks, "Who does the work", doc.team);

  blocks.push({ kind: "heading", text: "3. Customers and the market" });
  prose(blocks, "Who we serve", doc.customers);
  prose(blocks, "The competition", doc.competition);
  prose(blocks, "Why customers will choose us", doc.different);

  blocks.push({ kind: "heading", text: "4. Services and pricing" });
  bullets(blocks, "Services", doc.services, 5);
  const rate = planAmount(doc.hourlyRate);
  const fee = planAmount(doc.serviceCallFee);
  blocks.push({ kind: "field", label: "Hourly labor rate", value: rate !== null && rate > 0 ? planUsd(rate) : undefined });
  blocks.push({ kind: "field", label: "Service call fee", value: fee !== null && fee > 0 ? planUsd(fee) : undefined });
  prose(blocks, "How jobs are priced", doc.pricingNotes);

  blocks.push({ kind: "heading", text: "5. Marketing and sales" });
  bullets(blocks, null, doc.marketing, 5);

  blocks.push({ kind: "heading", text: "6. Goals" });
  bullets(blocks, null, doc.goals, 5);

  blocks.push({ kind: "heading", text: "7. Start-up costs" });
  blocks.push(costTable(doc.startup, [], "Total to open the doors", numbers.startupTotal));

  blocks.push({ kind: "heading", text: "8. Monthly costs and break-even" });
  blocks.push(costTable(doc.overhead, [{ label: "Owner pay", value: numbers.ownerPay }], "Total a month before any job is done", numbers.fixedMonthly));
  const ticket = planAmount(doc.avgTicket);
  const direct = planAmount(doc.directCostPercent);
  blocks.push({ kind: "field", label: "Average job", value: ticket !== null && ticket > 0 ? planUsd(ticket) : undefined });
  blocks.push({ kind: "field", label: "Job costs, share of sales", value: direct !== null ? `${direct}%` : undefined });
  blocks.push({ kind: "field", label: "Break-even sales a month", value: numbers.breakEvenSales !== null ? planUsd(numbers.breakEvenSales) : undefined });
  blocks.push({ kind: "field", label: "Break-even jobs a month", value: numbers.breakEvenJobs !== null ? String(numbers.breakEvenJobs) : undefined });

  blocks.push({ kind: "heading", text: "9. First-year forecast" });
  const blank = !numbers.hasForecast;
  const quarterWidth = 1500;
  const header: DocxCell[] = [{ text: "", shade: true }, ...PLAN_QUARTERS.map((quarter) => ({ text: quarter, bold: true, shade: true, small: true, align: "right" as const })), { text: "Year", bold: true, shade: true, small: true, align: "right" as const }];
  const line = (label: string, pick: (index: number) => number, total: number, options: { plain?: boolean; bold?: boolean } = {}): DocxCell[] => [
    { text: label, bold: options.bold },
    ...PLAN_QUARTERS.map((_, index) => right(blank ? "" : options.plain ? pick(index).toLocaleString("en-US") : planUsd(pick(index)), options.bold)),
    right(blank ? "" : options.plain ? total.toLocaleString("en-US") : planUsd(total), true),
  ];
  blocks.push({
    kind: "table",
    widths: [PAGE - quarterWidth * 5, quarterWidth, quarterWidth, quarterWidth, quarterWidth, quarterWidth],
    header: true,
    borders: "grid",
    rowHeight: 300,
    rows: [
      header,
      line("Jobs a month", (index) => numbers.quarters[index].jobsPerMonth, numbers.quarters.reduce((sum, quarter) => sum + quarter.jobsPerMonth * 3, 0), { plain: true }),
      line("Sales", (index) => numbers.quarters[index].sales, numbers.yearSales),
      line("Parts, materials and job labor", (index) => numbers.quarters[index].directCosts, numbers.yearDirectCosts),
      line("Left after job costs", (index) => numbers.quarters[index].grossProfit, numbers.yearGrossProfit),
      line("Monthly costs and owner pay", (index) => numbers.quarters[index].fixedCosts, numbers.yearFixedCosts),
      line("Profit or loss", (index) => numbers.quarters[index].profit, numbers.yearProfit, { bold: true }),
    ],
  });
  const verdict = planVerdict(numbers);
  if (verdict) blocks.push({ kind: "para", text: verdict });
  blocks.push({ kind: "note", text: "A forecast is an estimate from the owner's own assumptions, not a promise. Profit is shown after owner pay and before income tax and loan payments." });

  blocks.push({ kind: "heading", text: "10. Money needed" });
  const none = numbers.moneyNeeded === 0;
  blocks.push({
    kind: "table",
    widths: [PAGE - 2200, 2200],
    borders: "grid",
    rowHeight: 300,
    rows: [
      ["Start-up costs", right(dollars(numbers.startupTotal, none))],
      ["Operating shortfall until the business covers its costs", right(dollars(numbers.shortfall, none))],
      [`Cushion: ${numbers.cushionMonths || "__"} month${numbers.cushionMonths === 1 ? "" : "s"} of monthly costs`, right(dollars(numbers.cushion, none))],
      [{ text: "Total money needed", bold: true }, right(dollars(numbers.moneyNeeded, none), true)],
      ["Cash the owner is putting in", right(none || numbers.cashOnHand === 0 ? "" : planUsd(numbers.cashOnHand))],
      [{ text: "Amount to borrow or raise", bold: true, shade: true }, { text: dollars(numbers.toBorrow, none), bold: true, align: "right", shade: true }],
    ],
  });

  return blocks;
}

/** A safe file name from the company name. */
export function planFileName(doc: PlanDoc): string {
  const slug = doc.company
    .toLowerCase()
    .replace(/\(sample\)/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${slug || "hvac"}-business-plan.docx`;
}
