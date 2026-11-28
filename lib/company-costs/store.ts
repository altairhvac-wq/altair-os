import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { getPlatformSubscriptionRevenue } from "@/lib/database/services/platform-subscription-revenue";
import { removeCompanyCostReceipts } from "@/lib/company-costs/receipts";
import {
  dueOccurrences,
  lastMonths,
  nextDueDate,
  periodKeyFor,
  periodRange,
  shiftMonth,
  sumCosts,
  sumCostsByMonth,
  sumRunningBills,
  todayInTimeZone,
  type CostSums,
} from "@/shared/lib/company-costs/schedule";
import {
  COMPANY_COST_LIMITS,
  type CompanyCostCadence,
  type CompanyCostCategory,
  type CompanyCostPeriod,
  type CompanyCostReceiptInput,
  type ValidCompanyCostInput,
} from "@/shared/types/company-costs";

/**
 * Company costs data layer (migration 225). Service role only.
 *
 * This module does not authorise anyone. Every caller has already confirmed
 * a platform admin: the page (requirePlatformAdmin), the Server Actions in
 * app/actions/platform-company-costs.ts, the routes under
 * app/api/platform/company-costs, and the billing-maintenance cron (behind
 * its secret), which only runs fillRepeatingBills.
 *
 * Errors are logged by code only; a vendor name, note or amount is never
 * written to a log.
 */

type ServiceClient = ReturnType<typeof createServiceRoleClient>;
type QueryError = { message: string; code?: string } | null;

/** The founder's zone: the same one Platform analytics shows hours in. */
export const COMPANY_COSTS_TIME_ZONE = process.env.ANALYTICS_TIME_ZONE?.trim() || "America/Denver";

export function companyCostsToday(nowMs: number = Date.now()): string {
  return todayInTimeZone(nowMs, COMPANY_COSTS_TIME_ZONE);
}

/** Migration 225 has not been run on this database. */
export function isCompanyCostsMissing(error: QueryError): boolean {
  return Boolean(error && (error.code === "PGRST205" || error.code === "42P01"));
}

function logFailure(what: string, error: QueryError): void {
  console.error(`[company-costs] ${what} failed:`, { code: error?.code ?? "unknown" });
}

const BILL_COLUMNS = "id, paid_to, category, amount_cents, cadence, starts_on, note, cancelled_on, filled_through, created_by, created_at";
const COST_COLUMNS =
  "id, bill_id, period, paid_on, paid_to, category, amount_cents, amount_overridden, note, skipped, receipt_path, receipt_name, receipt_mime_type, receipt_size_bytes, created_at";

type BillRow = {
  id: string;
  paid_to: string;
  category: string;
  amount_cents: number;
  cadence: CompanyCostCadence;
  starts_on: string;
  note: string | null;
  cancelled_on: string | null;
  filled_through: string | null;
  created_by: string | null;
  created_at: string;
};

type CostRow = {
  id: string;
  bill_id: string | null;
  period: string | null;
  paid_on: string;
  paid_to: string;
  category: string;
  amount_cents: number;
  amount_overridden: boolean;
  note: string | null;
  skipped: boolean;
  receipt_path: string | null;
  receipt_name: string | null;
  receipt_mime_type: string | null;
  receipt_size_bytes: number | null;
  created_at: string;
};

export type CompanyCostBill = {
  id: string;
  paidTo: string;
  category: string;
  amountCents: number;
  cadence: CompanyCostCadence;
  startsOn: string;
  note: string | null;
  cancelledOn: string | null;
  filledThrough: string | null;
};

export type CompanyCostRecord = {
  id: string;
  billId: string | null;
  period: string | null;
  cadence: CompanyCostCadence | null;
  paidOn: string;
  paidTo: string;
  category: string;
  amountCents: number;
  amountOverridden: boolean;
  note: string | null;
  receiptName: string | null;
  hasReceipt: boolean;
};

function toBill(row: BillRow): CompanyCostBill {
  return {
    id: row.id,
    paidTo: row.paid_to,
    category: row.category,
    amountCents: row.amount_cents,
    cadence: row.cadence,
    startsOn: row.starts_on,
    note: row.note,
    cancelledOn: row.cancelled_on,
    filledThrough: row.filled_through,
  };
}

function toRecord(row: CostRow, cadenceByBill: ReadonlyMap<string, CompanyCostCadence>): CompanyCostRecord {
  return {
    id: row.id,
    billId: row.bill_id,
    period: row.period,
    cadence: row.bill_id ? (cadenceByBill.get(row.bill_id) ?? null) : null,
    paidOn: row.paid_on,
    paidTo: row.paid_to,
    category: row.category,
    amountCents: row.amount_cents,
    amountOverridden: row.amount_overridden,
    note: row.note,
    receiptName: row.receipt_name,
    hasReceipt: Boolean(row.receipt_path),
  };
}

async function readBills(client: ServiceClient): Promise<{ bills: BillRow[]; error: QueryError }> {
  const { data, error } = await client
    .from("platform_cost_bills")
    .select(BILL_COLUMNS)
    .order("created_at", { ascending: true })
    .limit(COMPANY_COST_LIMITS.maxBills);
  return { bills: (data ?? []) as BillRow[], error };
}

/** Every cost row dated from `from` through `to`, paged to completion (capped). */
async function readCostsBetween(
  client: ServiceClient,
  from: string,
  to: string,
  columns: string,
): Promise<{ rows: CostRow[]; error: QueryError; capped: boolean }> {
  const rows: CostRow[] = [];
  const pageSize = 1000;
  for (let offset = 0; offset < COMPANY_COST_LIMITS.maxExportRows; offset += pageSize) {
    const { data, error } = await client
      .from("platform_costs")
      .select(columns)
      .gte("paid_on", from)
      .lte("paid_on", to)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) return { rows, error, capped: false };
    const batch = (data ?? []) as unknown as CostRow[];
    rows.push(...batch);
    if (batch.length < pageSize) return { rows, error: null, capped: false };
  }
  return { rows, error: null, capped: true };
}

/* =================================================================== fill */

export type FillResult = {
  /** False when migration 225 has not been run (nothing to do, not an error). */
  installed: boolean;
  billsChecked: number;
  monthsAdded: number;
  errors: string[];
};

/**
 * Adds every month (or year) of every repeating bill that has come due up to
 * `today` and is not recorded yet. Idempotent: (bill, period) is unique and a
 * duplicate insert is ignored, so running it twice, or twice at once, adds
 * nothing the second time. A month the founder deleted is still a (skipped)
 * row, so it is not added back.
 *
 * Bounded: at most COMPANY_COST_LIMITS.maxBills bills, and only the months
 * after each bill's filled_through.
 */
export async function fillRepeatingBills(
  today: string = companyCostsToday(),
  client: ServiceClient = createServiceRoleClient(),
): Promise<FillResult> {
  const result: FillResult = { installed: true, billsChecked: 0, monthsAdded: 0, errors: [] };
  const { data, error } = await client
    .from("platform_cost_bills")
    .select(BILL_COLUMNS)
    .or(`filled_through.is.null,filled_through.lt.${today}`)
    .order("created_at", { ascending: true })
    .limit(COMPANY_COST_LIMITS.maxBills);
  if (error) {
    if (isCompanyCostsMissing(error)) return { ...result, installed: false };
    logFailure("reading bills to fill", error);
    return { ...result, errors: ["company costs: bills could not be read"] };
  }
  const bills = (data ?? []) as BillRow[];
  result.billsChecked = bills.length;

  for (const bill of bills) {
    const due = dueOccurrences(
      { cadence: bill.cadence, startsOn: bill.starts_on, cancelledOn: bill.cancelled_on },
      bill.filled_through,
      today,
    );
    if (due.length > 0) {
      const { data: inserted, error: insertError } = await client
        .from("platform_costs")
        .upsert(
          due.map((occurrence) => ({
            bill_id: bill.id,
            period: occurrence.period,
            paid_on: occurrence.paidOn,
            paid_to: bill.paid_to,
            category: bill.category,
            amount_cents: bill.amount_cents,
            note: bill.note,
            created_by: bill.created_by,
          })),
          { onConflict: "bill_id,period", ignoreDuplicates: true },
        )
        .select("id");
      if (insertError) {
        logFailure("adding a bill's months", insertError);
        result.errors.push("company costs: a repeating bill could not be filled");
        continue;
      }
      result.monthsAdded += inserted?.length ?? 0;
    }
    const { error: markError } = await client
      .from("platform_cost_bills")
      .update({ filled_through: today })
      .eq("id", bill.id)
      .or(`filled_through.is.null,filled_through.lt.${today}`);
    if (markError) {
      logFailure("marking a bill filled", markError);
      result.errors.push("company costs: a repeating bill could not be marked filled");
    }
  }
  return result;
}

/* =================================================================== page */

export type CompanyCostsPageData = {
  available: boolean;
  today: string;
  period: CompanyCostPeriod;
  category: CompanyCostCategory | null;
  thisMonth: CostSums;
  runningBills: { monthlyCents: number; monthlyCount: number; yearlyCount: number };
  revenue: {
    mrrCents: number | null;
    mrrEstimated: boolean;
    payingCompanies: number;
  };
  months: { month: string; costCents: number; collectedCents: number | null }[];
  /** The selected period, for the list header and the CSV button. */
  periodSums: CostSums;
  list: { rows: CompanyCostRecord[]; total: number; page: number; pageCount: number };
  /** Running bills, soonest first, each with its latest recorded charge (opened when tapped). */
  renews: { bill: CompanyCostBill; nextOn: string; latest: CompanyCostRecord | null }[];
  /** Every bill, cancelled ones too, for the edit panel. */
  bills: CompanyCostBill[];
  /** Repeating bills whose due months have not been added yet (the daily fill is behind). */
  behind: number;
  suggestions: { name: string; category: string }[];
  /** Totals that could not be fully read; shown, never hidden. */
  diagnostics: string[];
  /** Nothing recorded at all yet: the first-run screen. */
  empty: boolean;
};

const CHART_MONTHS = 6;

/**
 * Everything the Company costs page shows. Reads only: the months a
 * repeating bill has come due are added by fillRepeatingBills (the daily cron
 * and every change on the page), never by a page render.
 */
export async function loadCompanyCostsPage(input: {
  period: CompanyCostPeriod;
  category: CompanyCostCategory | null;
  page: number;
}): Promise<CompanyCostsPageData> {
  const client = createServiceRoleClient();
  const today = companyCostsToday();
  const currentMonth = today.slice(0, 7);
  const months = lastMonths(today, CHART_MONTHS);
  const selected = periodRange(input.period, today);
  // One read covers the chart, this month, the selected period and the
  // latest month of every bill (a yearly bill's last year included).
  const windowFrom = [`${shiftMonth(currentMonth, 12)}-01`, `${months[0]}-01`, selected.from].sort()[0];
  const windowTo = [selected.to, periodRange("month", today).to].sort().reverse()[0];
  const diagnostics: string[] = [];

  const [billsResult, windowResult, revenue, recentNames] = await Promise.all([
    readBills(client),
    readCostsBetween(client, windowFrom, windowTo, COST_COLUMNS),
    getPlatformSubscriptionRevenue(`${months[0]}-01`),
    client
      .from("platform_costs")
      .select("paid_to, category")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const missing = isCompanyCostsMissing(billsResult.error) || isCompanyCostsMissing(windowResult.error);
  if (billsResult.error && !missing) {
    logFailure("reading bills", billsResult.error);
    diagnostics.push("Repeating bills could not be read.");
  }
  if (windowResult.error && !missing) {
    logFailure("reading costs", windowResult.error);
    diagnostics.push("Costs could not be fully read.");
  }
  if (windowResult.capped) diagnostics.push("Only the newest 5,000 costs in this range are counted.");
  diagnostics.push(...revenue.diagnostics.map((line) => `Subscription revenue: ${line}`));

  const bills = billsResult.bills.map(toBill);
  const cadenceByBill = new Map(bills.map((bill) => [bill.id, bill.cadence]));
  const forSums = windowResult.rows.map((row) => ({
    paidOn: row.paid_on,
    category: row.category,
    amountCents: row.amount_cents,
    hasReceipt: Boolean(row.receipt_path),
    skipped: row.skipped,
  }));

  const monthRange = periodRange("month", today);
  const thisMonth = sumCosts(forSums, monthRange.from, monthRange.to);
  const periodSums = sumCosts(forSums, selected.from, selected.to);
  const costByMonth = sumCostsByMonth(forSums, months);

  // The page list: the selected period (and category), newest first.
  const page = Math.max(1, Math.floor(input.page) || 1);
  const pageSize = COMPANY_COST_LIMITS.pageSize;
  let listQuery = client
    .from("platform_costs")
    .select(COST_COLUMNS, { count: "exact" })
    .eq("skipped", false)
    .gte("paid_on", selected.from)
    .lte("paid_on", selected.to);
  if (input.category) listQuery = listQuery.eq("category", input.category);
  const listResult = missing
    ? { data: [], count: 0, error: null }
    : await listQuery
        .order("paid_on", { ascending: false })
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);
  if (listResult.error) {
    logFailure("reading the list", listResult.error);
    diagnostics.push("The list of costs could not be read.");
  }
  const total = listResult.count ?? 0;

  // Renews next: running bills, soonest first.
  const latestCostByBill = new Map<string, CompanyCostRecord>();
  for (const row of windowResult.rows) {
    // Rows arrive newest first, so the first one seen per bill is its latest.
    if (row.bill_id && !row.skipped && !latestCostByBill.has(row.bill_id)) {
      latestCostByBill.set(row.bill_id, toRecord(row, cadenceByBill));
    }
  }
  const renews = bills
    .map((bill) => ({ bill, nextOn: nextDueDate(bill, today), latest: latestCostByBill.get(bill.id) ?? null }))
    .filter((entry): entry is { bill: CompanyCostBill; nextOn: string; latest: CompanyCostRecord | null } => entry.nextOn != null)
    .sort((a, b) => a.nextOn.localeCompare(b.nextOn) || a.bill.paidTo.localeCompare(b.bill.paidTo));

  const behind = bills.filter(
    (bill) => dueOccurrences(bill, bill.filledThrough, today).length > 0,
  ).length;

  // "Paid to" suggestions: the names used most recently, each with the
  // category it was last filed under.
  const suggestions: { name: string; category: string }[] = [];
  const seen = new Set<string>();
  for (const entry of [
    ...((recentNames.data ?? []) as { paid_to: string; category: string }[]).map((row) => ({ name: row.paid_to, category: row.category })),
    ...bills.map((bill) => ({ name: bill.paidTo, category: bill.category })),
  ]) {
    const key = entry.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    suggestions.push({ name: entry.name.trim(), category: entry.category });
    if (suggestions.length >= COMPANY_COST_LIMITS.suggestions) break;
  }

  return {
    available: !missing,
    today,
    period: input.period,
    category: input.category,
    thisMonth,
    runningBills: sumRunningBills(bills, today),
    revenue: {
      mrrCents: revenue.mrrCents,
      mrrEstimated: revenue.mrrEstimated,
      payingCompanies: revenue.payingCompanies,
    },
    months: months.map((month, index) => ({
      month,
      costCents: costByMonth[index] ?? 0,
      collectedCents: revenue.collectedByMonth ? (revenue.collectedByMonth[month] ?? 0) : null,
    })),
    periodSums,
    list: {
      rows: ((listResult.data ?? []) as unknown as CostRow[]).map((row) => toRecord(row, cadenceByBill)),
      total,
      page,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    },
    renews,
    bills,
    behind,
    suggestions,
    diagnostics,
    empty: !missing && bills.length === 0 && windowResult.rows.length === 0 && total === 0,
  };
}

/* ================================================================= export */

export async function listCostsForExport(period: CompanyCostPeriod): Promise<
  { rows: (CompanyCostRecord & { hasReceipt: boolean })[]; today: string; capped: boolean } | { error: string }
> {
  const client = createServiceRoleClient();
  const today = companyCostsToday();
  const range = periodRange(period, today);
  const [{ bills, error: billsError }, costs] = await Promise.all([
    readBills(client),
    readCostsBetween(client, range.from, range.to, COST_COLUMNS),
  ]);
  if (billsError || costs.error) {
    logFailure("reading costs for the download", billsError ?? costs.error);
    return { error: "The costs could not be read." };
  }
  const cadenceByBill = new Map(bills.map((bill) => [bill.id, bill.cadence]));
  return {
    rows: costs.rows
      .filter((row) => !row.skipped)
      .map((row) => toRecord(row, cadenceByBill))
      // The accountant reads oldest first.
      .reverse(),
    today,
    capped: costs.capped,
  };
}

/** The receipt key of one cost, for the receipt route. */
export async function getCostReceiptPath(costId: string): Promise<string | null> {
  const { data, error } = await createServiceRoleClient()
    .from("platform_costs")
    .select("receipt_path, skipped")
    .eq("id", costId)
    .maybeSingle();
  if (error) {
    logFailure("reading a receipt", error);
    return null;
  }
  const row = data as { receipt_path: string | null; skipped: boolean } | null;
  return row && !row.skipped ? row.receipt_path : null;
}

/* ============================================================== mutations */

export type CostWithBill = { cost: CostRow; bill: BillRow | null };

export async function getCostWithBill(costId: string): Promise<CostWithBill | null> {
  const client = createServiceRoleClient();
  const { data, error } = await client.from("platform_costs").select(COST_COLUMNS).eq("id", costId).maybeSingle();
  if (error) {
    logFailure("reading a cost", error);
    return null;
  }
  const cost = data as unknown as CostRow | null;
  if (!cost || cost.skipped) return null;
  if (!cost.bill_id) return { cost, bill: null };
  const { data: bill, error: billError } = await client
    .from("platform_cost_bills")
    .select(BILL_COLUMNS)
    .eq("id", cost.bill_id)
    .maybeSingle();
  if (billError) {
    logFailure("reading a bill", billError);
    return null;
  }
  return { cost, bill: (bill as BillRow | null) ?? null };
}

function receiptColumns(receipt: CompanyCostReceiptInput | null): {
  receipt_path: string | null;
  receipt_name: string | null;
  receipt_mime_type: string | null;
  receipt_size_bytes: number | null;
} {
  return receipt
    ? {
        receipt_path: receipt.path,
        receipt_name: receipt.name,
        receipt_mime_type: receipt.mimeType,
        receipt_size_bytes: receipt.sizeBytes,
      }
    : { receipt_path: null, receipt_name: null, receipt_mime_type: null, receipt_size_bytes: null };
}

export type MutationOutcome = { ok: true } | { ok: false; reason: "not_found" | "failed" | "missing" };

/**
 * A new cost. A one-time cost is one row. A repeating one is a bill plus its
 * first payment (carrying the receipt), then every later month that has
 * already come due is added at once.
 */
export async function createCost(input: {
  value: ValidCompanyCostInput;
  receipt: CompanyCostReceiptInput | null;
  userId: string;
  today: string;
}): Promise<MutationOutcome> {
  const client = createServiceRoleClient();
  const { value, receipt } = input;
  const base = {
    paid_on: value.paidOn,
    paid_to: value.paidTo,
    category: value.category,
    amount_cents: value.amountCents,
    note: value.note,
    created_by: input.userId,
    ...receiptColumns(receipt),
  };

  if (value.repeats === "once") {
    const { error } = await client.from("platform_costs").insert(base);
    if (error) {
      logFailure("adding a cost", error);
      return { ok: false, reason: isCompanyCostsMissing(error) ? "missing" : "failed" };
    }
    return { ok: true };
  }

  const cadence: CompanyCostCadence = value.repeats;
  const { data: bill, error: billError } = await client
    .from("platform_cost_bills")
    .insert({
      paid_to: value.paidTo,
      category: value.category,
      amount_cents: value.amountCents,
      cadence,
      starts_on: value.paidOn,
      note: value.note,
      created_by: input.userId,
    })
    .select("id")
    .single();
  if (billError || !bill) {
    logFailure("adding a repeating bill", billError);
    return { ok: false, reason: isCompanyCostsMissing(billError) ? "missing" : "failed" };
  }
  const { error: firstError } = await client.from("platform_costs").insert({
    ...base,
    bill_id: bill.id,
    period: periodKeyFor(cadence, value.paidOn),
  });
  if (firstError) {
    logFailure("adding a bill's first payment", firstError);
    // Without its first payment the bill would fill in on its own later and
    // the receipt would be lost; take the bill back out instead.
    await client.from("platform_cost_bills").delete().eq("id", bill.id);
    return { ok: false, reason: "failed" };
  }
  await fillRepeatingBills(input.today, client);
  return { ok: true };
}

/**
 * Changes a cost.
 *   scope "this":   this row only. For a month of a repeating bill this is
 *                   "change the amount for one month": the row is marked so a
 *                   later change to the bill leaves it alone. Its date must
 *                   stay in the same month (or year).
 *   scope "onward": a repeating bill's month AND the bill: this month, the
 *                   months after it already recorded (except ones changed on
 *                   their own), and every month still to come.
 * The receipt always belongs to this row alone.
 */
export async function updateCost(input: {
  current: CostWithBill;
  value: ValidCompanyCostInput;
  scope: "this" | "onward";
  receipt: { keep: true } | { replace: CompanyCostReceiptInput | null };
}): Promise<MutationOutcome | { ok: false; reason: "other_period" | "date_onward" }> {
  const client = createServiceRoleClient();
  const { cost, bill } = input.current;
  const { value } = input;
  const receiptPatch = "replace" in input.receipt ? receiptColumns(input.receipt.replace) : {};

  if (bill && cost.period && value.paidOn !== cost.paid_on) {
    if (input.scope === "onward") return { ok: false, reason: "date_onward" };
    if (periodKeyFor(bill.cadence, value.paidOn) !== cost.period) return { ok: false, reason: "other_period" };
  }

  const rowPatch = {
    paid_on: value.paidOn,
    paid_to: value.paidTo,
    category: value.category,
    amount_cents: value.amountCents,
    note: value.note,
    ...receiptPatch,
    ...(bill
      ? input.scope === "this"
        ? { amount_overridden: cost.amount_overridden || value.amountCents !== bill.amount_cents }
        : { amount_overridden: false }
      : {}),
  };
  const { error } = await client.from("platform_costs").update(rowPatch).eq("id", cost.id);
  if (error) {
    logFailure("changing a cost", error);
    return { ok: false, reason: "failed" };
  }

  if (bill && input.scope === "onward") {
    const { error: billError } = await client
      .from("platform_cost_bills")
      .update({ paid_to: value.paidTo, category: value.category, amount_cents: value.amountCents, note: value.note })
      .eq("id", bill.id);
    if (billError) {
      logFailure("changing a bill", billError);
      return { ok: false, reason: "failed" };
    }
    // Later months already recorded follow the bill; a month changed on its
    // own keeps its amount.
    const later = client
      .from("platform_costs")
      .update({ paid_to: value.paidTo, category: value.category, note: value.note })
      .eq("bill_id", bill.id)
      .gt("paid_on", cost.paid_on);
    const { error: laterError } = await later;
    const { error: laterAmountError } = await client
      .from("platform_costs")
      .update({ amount_cents: value.amountCents })
      .eq("bill_id", bill.id)
      .eq("amount_overridden", false)
      .gt("paid_on", cost.paid_on);
    if (laterError || laterAmountError) {
      logFailure("changing a bill's later months", laterError ?? laterAmountError);
      return { ok: false, reason: "failed" };
    }
  }

  if ("replace" in input.receipt && cost.receipt_path && cost.receipt_path !== input.receipt.replace?.path) {
    await removeCompanyCostReceipts([cost.receipt_path]);
  }
  return { ok: true };
}

/**
 * Deletes a cost. A one-time cost is gone. A month of a repeating bill is
 * kept as a skipped row, so the daily fill never adds it back.
 */
export async function deleteCost(current: CostWithBill): Promise<MutationOutcome> {
  const client = createServiceRoleClient();
  const { cost } = current;
  const { error } = cost.bill_id
    ? await client
        .from("platform_costs")
        .update({ skipped: true, ...receiptColumns(null) })
        .eq("id", cost.id)
    : await client.from("platform_costs").delete().eq("id", cost.id);
  if (error) {
    logFailure("deleting a cost", error);
    return { ok: false, reason: "failed" };
  }
  await removeCompanyCostReceipts([cost.receipt_path]);
  return { ok: true };
}

/** "Cancelled this subscription": nothing is added after `today`; every month so far stays. */
export async function cancelBill(billId: string, today: string): Promise<MutationOutcome> {
  const client = createServiceRoleClient();
  const { data, error } = await client
    .from("platform_cost_bills")
    .update({ cancelled_on: today })
    .eq("id", billId)
    .is("cancelled_on", null)
    .select("id");
  if (error) {
    logFailure("cancelling a bill", error);
    return { ok: false, reason: "failed" };
  }
  return data && data.length > 0 ? { ok: true } : { ok: false, reason: "not_found" };
}

/** Deletes a bill entered by mistake, with every month of it and their receipts. */
export async function deleteBill(billId: string): Promise<MutationOutcome> {
  const client = createServiceRoleClient();
  const { data: rows, error: readError } = await client
    .from("platform_costs")
    .select("receipt_path")
    .eq("bill_id", billId)
    .not("receipt_path", "is", null)
    .limit(1000);
  if (readError) {
    logFailure("reading a bill's receipts", readError);
    return { ok: false, reason: "failed" };
  }
  const { error } = await client.from("platform_cost_bills").delete().eq("id", billId);
  if (error) {
    logFailure("deleting a bill", error);
    return { ok: false, reason: "failed" };
  }
  await removeCompanyCostReceipts(((rows ?? []) as { receipt_path: string | null }[]).map((row) => row.receipt_path));
  return { ok: true };
}
