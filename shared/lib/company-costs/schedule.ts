/**
 * Company costs: the calendar arithmetic and the sums, pure.
 *
 * ============================ REPEATING BILLS ============================
 * A repeating bill is entered once with the date it was first paid. Every
 * later month (or year) is due on the same day of the month as that first
 * payment. When a month is shorter than that day, it is due on the month's
 * last day: a bill first paid on the 31st is due Feb 28 (Feb 29 in a leap
 * year), Apr 30, and back on May 31. A yearly bill first paid on Feb 29 is due
 * Feb 28 in other years. The anchor never drifts: after Feb 28 the next month
 * is the 31st again, because every date is computed from the first payment,
 * never from the month before.
 *
 * Each due month has a period key: "2026-11" for a monthly bill, "2026" for a
 * yearly one. The database keeps (bill, period) unique, so the same month can
 * never be recorded twice.
 *
 * "Cancelled this subscription" sets a date; nothing is due after it, and
 * everything due on or before it stays.
 *
 * All dates are calendar dates written YYYY-MM-DD and compared as strings,
 * which orders them correctly. "Today" is the founder's today, in the
 * founder's time zone (see todayInTimeZone).
 */

import type { CompanyCostCadence, CompanyCostPeriod } from "@/shared/types/company-costs";

export type BillSchedule = {
  cadence: CompanyCostCadence;
  /** The first payment, YYYY-MM-DD. */
  startsOn: string;
  /** "Cancelled this subscription": nothing is due after this date. */
  cancelledOn: string | null;
};

export type DueOccurrence = { period: string; paidOn: string };

const pad2 = (value: number) => String(value).padStart(2, "0");

function parts(date: string): { year: number; month: number; day: number } {
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The anchor day in that month, or the month's last day when it is shorter. */
export function dueDateInMonth(year: number, month: number, anchorDay: number): string {
  const day = Math.min(anchorDay, daysInMonth(year, month));
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function periodKeyFor(cadence: CompanyCostCadence, date: string): string {
  return cadence === "monthly" ? date.slice(0, 7) : date.slice(0, 4);
}

/** The due date of a bill in one period ("2026-02" or "2026"). */
export function dueDateForPeriod(bill: Pick<BillSchedule, "cadence" | "startsOn">, period: string): string {
  const start = parts(bill.startsOn);
  if (bill.cadence === "monthly") {
    return dueDateInMonth(Number(period.slice(0, 4)), Number(period.slice(5, 7)), start.day);
  }
  return dueDateInMonth(Number(period.slice(0, 4)), start.month, start.day);
}

/**
 * Every occurrence of a bill due after `after` (exclusive; null = from the
 * first payment) and on or before `through` (inclusive), oldest first. A
 * cancelled bill stops at its cancellation date.
 *
 * Bounded: one step per month (or year) between the two dates, and the
 * first payment can be no earlier than 2020.
 */
export function dueOccurrences(bill: BillSchedule, after: string | null, through: string): DueOccurrence[] {
  const last = bill.cancelledOn && bill.cancelledOn < through ? bill.cancelledOn : through;
  const out: DueOccurrence[] = [];
  if (last < bill.startsOn) return out;
  const start = parts(bill.startsOn);
  const end = parts(last);
  if (bill.cadence === "monthly") {
    let year = start.year;
    let month = start.month;
    while (year < end.year || (year === end.year && month <= end.month)) {
      const paidOn = dueDateInMonth(year, month, start.day);
      if (paidOn >= bill.startsOn && paidOn <= last && (after == null || paidOn > after)) {
        out.push({ period: `${year}-${pad2(month)}`, paidOn });
      }
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return out;
  }
  for (let year = start.year; year <= end.year; year += 1) {
    const paidOn = dueDateInMonth(year, start.month, start.day);
    if (paidOn >= bill.startsOn && paidOn <= last && (after == null || paidOn > after)) {
      out.push({ period: String(year), paidOn });
    }
  }
  return out;
}

/**
 * The next date a bill will be added, strictly after `today`; null once it
 * is cancelled and nothing more is due.
 */
export function nextDueDate(bill: BillSchedule, today: string): string | null {
  const start = parts(bill.startsOn);
  const now = parts(today);
  let candidate: string;
  if (bill.startsOn > today) {
    candidate = bill.startsOn;
  } else if (bill.cadence === "monthly") {
    candidate = dueDateInMonth(now.year, now.month, start.day);
    if (candidate <= today) {
      const nextMonth = now.month === 12 ? 1 : now.month + 1;
      const nextYear = now.month === 12 ? now.year + 1 : now.year;
      candidate = dueDateInMonth(nextYear, nextMonth, start.day);
    }
  } else {
    candidate = dueDateInMonth(now.year, start.month, start.day);
    if (candidate <= today) candidate = dueDateInMonth(now.year + 1, start.month, start.day);
  }
  if (bill.cancelledOn && candidate > bill.cancelledOn) return null;
  return candidate;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetweenDates(from: string, to: string): number {
  const a = Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, Number(from.slice(8, 10)));
  const b = Date.UTC(Number(to.slice(0, 4)), Number(to.slice(5, 7)) - 1, Number(to.slice(8, 10)));
  return Math.round((b - a) / 86_400_000);
}

/**
 * Today's date (YYYY-MM-DD) in a time zone. Company costs use the founder's
 * zone (the same one Platform analytics shows hours in), so a bill due on the
 * 1st is the 1st where the founder is, not in UTC.
 */
export function todayInTimeZone(nowMs: number, timeZone: string): string {
  try {
    const formatted = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(nowMs));
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) return formatted;
  } catch {
    // An unknown zone falls through to UTC.
  }
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** "2026-11" → the month n months earlier ("2026-09" for n = 2). */
export function shiftMonth(month: string, n: number): string {
  const year = Number(month.slice(0, 4));
  const index = year * 12 + (Number(month.slice(5, 7)) - 1) - n;
  return `${Math.floor(index / 12)}-${pad2((index % 12) + 1)}`;
}

/** The last `count` months ending with the month of `today`, oldest first. */
export function lastMonths(today: string, count: number): string[] {
  const current = today.slice(0, 7);
  return Array.from({ length: count }, (_, index) => shiftMonth(current, count - 1 - index));
}

/** The dates a period covers: whole months, through the end of the current one. */
export function periodRange(period: CompanyCostPeriod, today: string): { from: string; to: string } {
  const month = today.slice(0, 7);
  const endOfMonth = (value: string) =>
    `${value}-${pad2(daysInMonth(Number(value.slice(0, 4)), Number(value.slice(5, 7))))}`;
  if (period === "year") return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
  if (period === "quarter") return { from: `${shiftMonth(month, 2)}-01`, to: endOfMonth(month) };
  return { from: `${month}-01`, to: endOfMonth(month) };
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? month;
}

export function monthShort(month: string): string {
  return MONTH_SHORT[Number(month.slice(5, 7)) - 1] ?? month;
}

/** "Nov 28", or "Mar 2, 2027" when the year is not `currentYear`. */
export function formatCostDate(date: string, currentYear?: string): string {
  const month = MONTH_SHORT[Number(date.slice(5, 7)) - 1] ?? "";
  const day = Number(date.slice(8, 10));
  const year = date.slice(0, 4);
  return currentYear && year === currentYear ? `${month} ${day}` : `${month} ${day}, ${year}`;
}

/* ------------------------------------------------------------------ sums */

export type CostForSums = {
  paidOn: string;
  category: string;
  amountCents: number;
  hasReceipt: boolean;
  skipped: boolean;
};

export type CostSums = {
  totalCents: number;
  count: number;
  withoutReceipt: number;
  /** Category totals, largest first; categories with nothing are left out. */
  byCategory: { category: string; cents: number; count: number }[];
};

/** Totals for the costs dated from `from` through `to`. Skipped months never count. */
export function sumCosts(rows: readonly CostForSums[], from: string, to: string): CostSums {
  let totalCents = 0;
  let count = 0;
  let withoutReceipt = 0;
  const byCategory = new Map<string, { cents: number; count: number }>();
  for (const row of rows) {
    if (row.skipped || row.paidOn < from || row.paidOn > to) continue;
    totalCents += row.amountCents;
    count += 1;
    if (!row.hasReceipt) withoutReceipt += 1;
    const entry = byCategory.get(row.category) ?? { cents: 0, count: 0 };
    entry.cents += row.amountCents;
    entry.count += 1;
    byCategory.set(row.category, entry);
  }
  return {
    totalCents,
    count,
    withoutReceipt,
    byCategory: [...byCategory.entries()]
      .map(([category, entry]) => ({ category, ...entry }))
      .sort((a, b) => b.cents - a.cents || a.category.localeCompare(b.category)),
  };
}

/** Cost totals for each month in `months` ("YYYY-MM"), in the same order. */
export function sumCostsByMonth(rows: readonly CostForSums[], months: readonly string[]): number[] {
  const totals = new Map<string, number>(months.map((month) => [month, 0]));
  for (const row of rows) {
    if (row.skipped) continue;
    const month = row.paidOn.slice(0, 7);
    if (totals.has(month)) totals.set(month, (totals.get(month) ?? 0) + row.amountCents);
  }
  return months.map((month) => totals.get(month) ?? 0);
}

/* -------------------------------------------------------------- the bills */

export type BillForSums = { cadence: CompanyCostCadence; amountCents: number; cancelledOn: string | null };

/**
 * "Repeats every month": the monthly bills still running, and how many
 * yearly ones there are besides (shown in Renews next, not added in).
 */
export function sumRunningBills(bills: readonly BillForSums[], today: string) {
  let monthlyCents = 0;
  let monthlyCount = 0;
  let yearlyCount = 0;
  for (const bill of bills) {
    if (bill.cancelledOn && bill.cancelledOn <= today) continue;
    if (bill.cadence === "monthly") {
      monthlyCents += bill.amountCents;
      monthlyCount += 1;
    } else {
      yearlyCount += 1;
    }
  }
  return { monthlyCents, monthlyCount, yearlyCount };
}
