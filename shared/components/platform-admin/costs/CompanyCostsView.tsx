import Link from "next/link";
import { Download, Paperclip, Receipt } from "lucide-react";
import { MasterContentStack, MasterPageHeader, MasterShellPage } from "@/shared/design-system/shell";
import { pt } from "@/shared/components/platform-admin/north-star-m13/platform-north-star-styles";
import type { CompanyCostRecord, CompanyCostsPageData } from "@/lib/company-costs/store";
import { daysBetweenDates, formatCostDate, monthName, monthShort } from "@/shared/lib/company-costs/schedule";
import {
  COMPANY_COST_CATEGORIES,
  COMPANY_COST_LIMITS,
  COMPANY_COST_PERIODS,
  COMPANY_COSTS_EXPORT_PATH,
  COMPANY_COSTS_PATH,
  COMPANY_COSTS_RECEIPT_PATH,
  companyCostCategoryLabel,
  formatUsdCents,
  type CompanyCostPeriod,
} from "@/shared/types/company-costs";
import { AddCostButton, CostPanelProvider, EditCostButton, FillNowButton, type CostPanelRecord } from "./CostPanel";

/**
 * Platform > Company costs: what it costs to run Altair Operating System,
 * whether subscription revenue covers it, and one clean file for the
 * accountant. Platform admins only (the page checks before this renders).
 *
 * Server component. The only client code is the Add/Edit panel and the
 * buttons that open it; filters and paging are plain links.
 */

const card = "min-w-0 rounded-2xl border border-[rgba(119,89,27,0.14)] bg-white p-4 shadow-[0_1px_3px_rgba(119,89,27,0.07)] sm:p-5";
const cardTitle = "text-base font-bold text-[#17130E]";
const cardSubtitle = "mt-0.5 text-sm text-[#6B6255]";
const segmentBase =
  "inline-flex min-h-10 items-center justify-center whitespace-nowrap px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A4823A]";

function href(params: { period?: CompanyCostPeriod; category?: string | null; page?: number }, hash = ""): string {
  const search = new URLSearchParams();
  if (params.period && params.period !== "month") search.set("period", params.period);
  if (params.category) search.set("category", params.category);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const query = search.toString();
  return `${COMPANY_COSTS_PATH}${query ? `?${query}` : ""}${hash}`;
}

function toPanelRecord(row: CompanyCostRecord): CostPanelRecord {
  return {
    id: row.id,
    billId: row.billId,
    cadence: row.cadence,
    paidOn: row.paidOn,
    paidTo: row.paidTo,
    category: row.category,
    amountCents: row.amountCents,
    amountOverridden: row.amountOverridden,
    note: row.note,
    receiptName: row.receiptName,
    hasReceipt: row.hasReceipt,
  };
}

function Tile({
  label,
  value,
  hint,
  tone = "plain",
  testId,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "plain" | "ahead" | "behind";
  testId?: string;
}) {
  const surface =
    tone === "ahead"
      ? "border-[rgba(4,118,83,0.28)] bg-[#EDF5F0]"
      : tone === "behind"
        ? "border-[rgba(180,35,24,0.25)] bg-[#F9EEEC]"
        : "border-[rgba(119,89,27,0.14)] bg-white";
  const valueColor = tone === "ahead" ? "text-[#047653]" : tone === "behind" ? "text-[#B42318]" : "text-[#17130E]";
  return (
    <div data-testid={testId} className={`min-w-0 rounded-2xl border p-3.5 shadow-[0_1px_3px_rgba(119,89,27,0.07)] sm:p-4 ${surface}`}>
      <p className="text-xs font-medium text-[#6B6255] sm:text-sm">{label}</p>
      <p className={`mt-1 break-words text-xl font-bold tabular-nums sm:text-2xl ${valueColor}`}>{value}</p>
      <p className="mt-1 text-xs leading-snug text-[#6B6255]">{hint}</p>
    </div>
  );
}

function Tiles({ data }: { data: CompanyCostsPageData }) {
  const month = monthName(data.today.slice(0, 7));
  const spent = data.thisMonth;
  const mrr = data.revenue.mrrCents;
  const net = mrr == null ? null : mrr - spent.totalCents;
  const bills = data.runningBills;
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      <Tile
        testId="company-costs-spent"
        label={`Spent in ${month}`}
        value={formatUsdCents(spent.totalCents)}
        hint={
          spent.count === 0
            ? "Nothing yet this month"
            : `${spent.count} ${spent.count === 1 ? "cost" : "costs"}${spent.withoutReceipt ? ` · ${spent.withoutReceipt} without a receipt` : ""}`
        }
      />
      <Tile
        testId="company-costs-repeats"
        label="Repeats every month"
        value={formatUsdCents(bills.monthlyCents)}
        hint={
          bills.monthlyCount === 0 && bills.yearlyCount === 0
            ? "No repeating bills yet"
            : `${bills.monthlyCount} monthly ${bills.monthlyCount === 1 ? "bill" : "bills"}${
                bills.yearlyCount ? ` · ${bills.yearlyCount} yearly in Renews next` : ""
              }`
        }
      />
      <Tile
        testId="company-costs-mrr"
        label="Subscription revenue (MRR)"
        value={mrr == null ? "—" : formatUsdCents(mrr)}
        hint={
          mrr == null
            ? "Couldn't be read just now"
            : data.revenue.mrrEstimated
              ? "From Analytics, today · partly estimated from plan prices"
              : `From Analytics, today · ${data.revenue.payingCompanies} paying`
        }
      />
      <Tile
        testId="company-costs-net"
        label={`${month} so far`}
        value={net == null ? "—" : `${net >= 0 ? "+" : "-"}${formatUsdCents(Math.abs(net))}`}
        hint="Revenue minus costs"
        tone={net == null ? "plain" : net >= 0 ? "ahead" : "behind"}
      />
    </div>
  );
}

function MonthsChart({ data }: { data: CompanyCostsPageData }) {
  const mrr = data.revenue.mrrCents;
  const collectedKnown = data.months.every((entry) => entry.collectedCents != null);
  const max = Math.max(1, mrr ?? 0, ...data.months.map((entry) => Math.max(entry.costCents, entry.collectedCents ?? 0)));
  const height = (cents: number) => `${Math.max(cents > 0 ? 1.5 : 0, (cents / max) * 100)}%`;
  return (
    <section className={`${card} lg:col-span-7`} aria-labelledby="company-costs-months">
      <h2 id="company-costs-months" className={cardTitle}>
        The last 6 months
      </h2>
      <p className={cardSubtitle}>Costs next to subscription revenue, month by month.</p>
      <div className="relative mt-5 h-44 sm:h-48">
        {mrr != null && mrr > 0 ? (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#77591B]/60"
            style={{ bottom: `${(mrr / max) * 100}%` }}
            aria-hidden="true"
          >
            <span className="absolute -top-5 right-0 rounded bg-white/90 px-1 text-[11px] font-semibold text-[#77591B]">
              MRR today {formatUsdCents(mrr)}
            </span>
          </div>
        ) : null}
        <ol className="absolute inset-0 flex items-end justify-between gap-2 border-b border-[rgba(119,89,27,0.2)] sm:gap-4">
          {data.months.map((entry) => (
            <li key={entry.month} className="flex h-full min-w-0 flex-1 items-end justify-center gap-1 sm:gap-1.5">
              <span className="sr-only">
                {monthName(entry.month)}: costs {formatUsdCents(entry.costCents)}
                {entry.collectedCents != null ? `, subscription payments collected ${formatUsdCents(entry.collectedCents)}` : ""}
              </span>
              <span
                aria-hidden="true"
                title={`Costs ${formatUsdCents(entry.costCents)}`}
                className="w-3 rounded-t-md bg-[#2B2620] sm:w-4"
                style={{ height: height(entry.costCents) }}
              />
              {entry.collectedCents != null ? (
                <span
                  aria-hidden="true"
                  title={`Collected ${formatUsdCents(entry.collectedCents)}`}
                  className="w-3 rounded-t-md bg-[#C2A05A] sm:w-4"
                  style={{ height: height(entry.collectedCents) }}
                />
              ) : null}
            </li>
          ))}
        </ol>
      </div>
      <ol className="mt-1.5 flex justify-between gap-2 sm:gap-4" aria-hidden="true">
        {data.months.map((entry) => (
          <li key={entry.month} className="flex-1 text-center text-xs text-[#6B6255]">
            {monthShort(entry.month)}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4F4638]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#2B2620]" aria-hidden="true" />
          Costs
        </span>
        {collectedKnown ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#C2A05A]" aria-hidden="true" />
            Subscription revenue collected
          </span>
        ) : null}
        {mrr != null && mrr > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#77591B]/60" aria-hidden="true" />
            MRR today
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-xs leading-snug text-[#6B6255]">
        {collectedKnown
          ? "Past MRR isn't stored, so each month shows what Stripe actually collected that month."
          : "Stripe collections couldn't be read just now, so only costs are shown."}
      </p>
    </section>
  );
}

function Categories({ data }: { data: CompanyCostsPageData }) {
  const rows = data.thisMonth.byCategory;
  const max = Math.max(1, ...rows.map((row) => row.cents));
  return (
    <section className={`${card} lg:col-span-5`} aria-labelledby="company-costs-categories">
      <h2 id="company-costs-categories" className={cardTitle}>
        Where it goes, this month
      </h2>
      <p className={cardSubtitle}>Tap a category to see its costs.</p>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-[#4F4638]">Nothing spent yet this month.</p>
      ) : (
        <ul className="mt-3 space-y-0.5">
          {rows.map((row) => {
            const active = data.category === row.category;
            return (
              <li key={row.category}>
                <Link
                  href={href({ period: "month", category: active ? null : row.category }, "#every-cost")}
                  scroll={false}
                  aria-current={active ? "true" : undefined}
                  className={`grid min-h-10 grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 text-sm transition-colors hover:bg-[#FBF7EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A4823A] sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] ${
                    active ? "bg-[#F5EBD3] font-semibold" : ""
                  }`}
                >
                  <span className="truncate text-[#17130E]">{companyCostCategoryLabel(row.category)}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-[#EFE8D8]" aria-hidden="true">
                    <span className="block h-full rounded-full bg-[#A8843C]" style={{ width: `${Math.max(4, (row.cents / max) * 100)}%` }} />
                  </span>
                  <span className="text-right font-semibold tabular-nums text-[#17130E]">{formatUsdCents(row.cents)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PeriodSwitch({ data }: { data: CompanyCostsPageData }) {
  const month = monthName(data.today.slice(0, 7));
  return (
    <nav aria-label="Period" className="inline-flex max-w-full shrink-0 overflow-hidden rounded-xl border border-[rgba(119,89,27,0.22)] bg-white">
      {COMPANY_COST_PERIODS.map((entry, index) => {
        const active = data.period === entry.key;
        return (
          <Link
            key={entry.key}
            href={href({ period: entry.key, category: data.category }, "#every-cost")}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`${segmentBase} ${index > 0 ? "border-l border-[rgba(119,89,27,0.18)]" : ""} ${
              active ? "bg-[#17130E] text-[#FFF9EA]" : "text-[#4F4638] hover:bg-[#FBF7EF]"
            }`}
          >
            {entry.key === "month" ? month : entry.label}
          </Link>
        );
      })}
    </nav>
  );
}

function CostRow({ row, currentYear }: { row: CompanyCostRecord; currentYear: string }) {
  const repeats = row.cadence === "monthly" ? "repeats monthly" : row.cadence === "yearly" ? "repeats yearly" : null;
  return (
    <li className="flex items-stretch">
      <EditCostButton record={toPanelRecord(row)} className="rounded-lg px-2 py-3 hover:bg-[#FBF7EF]">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[#17130E] sm:text-[15px]">{row.paidTo}</span>
            <span className="mt-0.5 block text-xs leading-snug text-[#6B6255] sm:text-sm">
              {formatCostDate(row.paidOn, currentYear)} · {companyCostCategoryLabel(row.category)}
              {repeats ? ` · ${repeats}` : ""}
              {row.amountOverridden ? " · changed this month" : ""}
              {!row.hasReceipt ? <span className="font-semibold text-[#935004]"> · no receipt</span> : null}
            </span>
            {row.note ? <span className="mt-0.5 block truncate text-xs text-[#4F4638]">{row.note}</span> : null}
          </span>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-[#17130E] sm:text-[15px]">{formatUsdCents(row.amountCents)}</span>
        </span>
      </EditCostButton>
      {row.hasReceipt ? (
        <a
          href={`${COMPANY_COSTS_RECEIPT_PATH}/${row.id}`}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open the receipt for ${row.paidTo}, ${formatCostDate(row.paidOn)}`}
          className="ml-1 inline-flex w-11 shrink-0 items-center justify-center rounded-lg text-[#77591B] hover:bg-[#FBF7EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A4823A]"
        >
          <Paperclip className="h-4 w-4" aria-hidden="true" />
        </a>
      ) : (
        <span className="ml-1 w-11 shrink-0" aria-hidden="true" />
      )}
    </li>
  );
}

function EveryCost({ data }: { data: CompanyCostsPageData }) {
  const { list } = data;
  const pageSize = COMPANY_COST_LIMITS.pageSize;
  const first = list.total === 0 ? 0 : (list.page - 1) * pageSize + 1;
  const last = (list.page - 1) * pageSize + list.rows.length;
  const currentYear = data.today.slice(0, 4);
  const periodPhrase =
    data.period === "month" ? `in ${monthName(data.today.slice(0, 7))}` : data.period === "quarter" ? "in the last 3 months" : "this year";
  return (
    <section id="every-cost" className={`${card} scroll-mt-4 lg:col-span-7`} aria-labelledby="company-costs-every">
      {/* The switch sits beside the title when there is room and drops under it when there isn't. */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="company-costs-every" className={cardTitle}>
            Every cost
          </h2>
          <p className={cardSubtitle}>Newest first. Repeating bills fill in on their own each month.</p>
        </div>
        <PeriodSwitch data={data} />
      </div>
      {data.category ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#4F4638]">
          Showing {companyCostCategoryLabel(data.category)} only.
          <Link href={href({ period: data.period }, "#every-cost")} scroll={false} className="font-semibold text-[#77591B] underline-offset-2 hover:underline">
            Show every category
          </Link>
        </p>
      ) : null}
      {list.rows.length === 0 ? (
        <p className="mt-4 rounded-xl bg-[#FBF7EF] px-3 py-4 text-sm text-[#4F4638]">
          No costs {data.category ? `in ${companyCostCategoryLabel(data.category)} ` : ""}
          {periodPhrase} yet.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-[rgba(119,89,27,0.12)]">
          {list.rows.map((row) => (
            <CostRow key={row.id} row={row} currentYear={currentYear} />
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(119,89,27,0.12)] pt-3 text-sm text-[#4F4638]">
        <p>
          {list.total > 0 ? `Showing ${first}–${last} of ${list.total}` : "Nothing to show"}
          {!data.category && data.periodSums.count > 0 ? (
            <>
              {" · "}
              <span className="font-semibold text-[#17130E]">Total {formatUsdCents(data.periodSums.totalCents)}</span>
            </>
          ) : null}
        </p>
        {list.pageCount > 1 ? (
          <div className="flex gap-2">
            {list.page > 1 ? (
              <Link href={href({ period: data.period, category: data.category, page: list.page - 1 }, "#every-cost")} scroll={false} className="inline-flex min-h-10 items-center rounded-lg border border-[rgba(119,89,27,0.22)] bg-white px-3 font-semibold text-[#17130E] hover:bg-[#FBF7EF]">
                Newer
              </Link>
            ) : null}
            {list.page < list.pageCount ? (
              <Link href={href({ period: data.period, category: data.category, page: list.page + 1 }, "#every-cost")} scroll={false} className="inline-flex min-h-10 items-center rounded-lg border border-[rgba(119,89,27,0.22)] bg-white px-3 font-semibold text-[#17130E] hover:bg-[#FBF7EF]">
                Older
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function RenewsNext({ data }: { data: CompanyCostsPageData }) {
  const currentYear = data.today.slice(0, 4);
  const periodWord =
    data.period === "month" ? `${monthName(data.today.slice(0, 7))}'s costs` : data.period === "quarter" ? "The last 3 months" : `${currentYear}'s costs`;
  return (
    <section className={`${card} lg:col-span-5`} aria-labelledby="company-costs-renews">
      <h2 id="company-costs-renews" className={cardTitle}>
        Renews next
      </h2>
      <p className={cardSubtitle}>Bills that repeat, soonest first.</p>
      {data.renews.length === 0 ? (
        <p className="mt-4 rounded-xl bg-[#FBF7EF] px-3 py-4 text-sm text-[#4F4638]">
          No repeating bills yet. Choose Every month or Every year when you add one.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-[rgba(119,89,27,0.12)]">
          {data.renews.slice(0, 12).map(({ bill, nextOn, latest }) => {
            const days = daysBetweenDates(data.today, nextOn);
            const inner = (
              <span className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[#17130E] sm:text-[15px]">{bill.paidTo}</span>
                  <span className="mt-0.5 block text-xs text-[#6B6255] sm:text-sm">
                    {formatCostDate(nextOn, currentYear)} · {bill.cadence === "monthly" ? "monthly" : "yearly"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {days <= 7 ? (
                    <span className="rounded-full bg-[#F5EBD3] px-2 py-0.5 text-xs font-semibold text-[#77591B]">
                      {days <= 1 ? "tomorrow" : `in ${days} days`}
                    </span>
                  ) : null}
                  <span className="text-sm font-semibold tabular-nums text-[#17130E] sm:text-[15px]">{formatUsdCents(bill.amountCents)}</span>
                </span>
              </span>
            );
            return (
              <li key={bill.id}>
                {latest ? (
                  <EditCostButton record={toPanelRecord(latest)} className="rounded-lg px-2 hover:bg-[#FBF7EF]">
                    {inner}
                  </EditCostButton>
                ) : (
                  <div className="px-2">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {data.renews.length > 12 ? <p className="mt-1 px-2 text-xs text-[#6B6255]">And {data.renews.length - 12} more.</p> : null}
      <div className="mt-4 border-t border-[rgba(119,89,27,0.12)] pt-4">
        <a
          href={`${COMPANY_COSTS_EXPORT_PATH}?period=${data.period}`}
          data-testid="company-costs-csv"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[rgba(119,89,27,0.3)] bg-white px-4 text-sm font-semibold text-[#17130E] transition-colors hover:bg-[#FBF7EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A4823A] sm:w-auto"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download for your accountant (CSV)
        </a>
        <p className="mt-2 text-xs leading-snug text-[#6B6255]">
          {periodWord}: date, who you paid, category, amount, whether it repeats, note and a receipt link. Receipt links open after you sign in.
        </p>
      </div>
    </section>
  );
}

function FirstRun() {
  return (
    <section className={`${card} px-5 py-8 text-center sm:px-10 sm:py-12`} data-testid="company-costs-empty">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5EBD3] text-[#77591B]">
        <Receipt className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-xl font-bold text-[#17130E]">No costs yet</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#4F4638] sm:text-base">
        Add what it costs to run Altair Operating System: hosting, the database, AI, software. Bills that repeat are entered once and fill in on
        their own each month or year.
      </p>
      <div className="mt-5 flex justify-center">
        <AddCostButton label="Add your first cost" className="min-h-12 px-5 text-base" />
      </div>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-[#77591B]">Categories</p>
      <ul className="mx-auto mt-2 flex max-w-2xl flex-wrap justify-center gap-2">
        {COMPANY_COST_CATEGORIES.map((entry) => (
          <li key={entry.key} className="rounded-full bg-[#F5F0E4] px-3 py-1 text-sm text-[#4F4638]">
            {entry.label}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CompanyCostsView({ data }: { data: CompanyCostsPageData }) {
  const bills = data.bills.map((bill) => ({
    id: bill.id,
    amountCents: bill.amountCents,
    cadence: bill.cadence,
    startsOn: bill.startsOn,
    cancelledOn: bill.cancelledOn,
  }));
  return (
    <CostPanelProvider today={data.today} suggestions={data.suggestions} bills={bills}>
      <MasterShellPage density="compact" className={pt.pageCanvas}>
        <MasterPageHeader
          eyebrow="Only you see this"
          title="Company costs"
          subtitle="What it costs to run Altair Operating System, and whether subscriptions cover it."
          density="compact"
          surfaceVariant="northStar"
          className={`north-star-platform-page-header ${pt.pageHeader}`}
          eyebrowClassName={pt.pageHeaderEyebrow}
          titleClassName={pt.pageHeaderTitle}
          subtitleClassName={pt.pageHeaderSubtitle}
          primaryAction={data.available ? <AddCostButton className="max-sm:w-full" /> : undefined}
        />
        <MasterContentStack density="compact" className={pt.workspaceStack}>
          {!data.available ? (
            <div className={pt.noticeShell} role="status">
              <p className={pt.noticeTitle}>Company costs aren&apos;t set up yet</p>
              <p className={pt.noticeBody}>This page needs database update 225. Once it has been run, costs can be added here.</p>
            </div>
          ) : null}
          {data.diagnostics.length > 0 ? (
            <div className={pt.diagnosticsShell} role="status">
              <p className={pt.diagnosticsTitle}>Some figures could not be fully read</p>
              <ul className="mt-1 space-y-0.5">
                {data.diagnostics.map((line) => (
                  <li key={line} className={pt.diagnosticsItem}>
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {data.behind > 0 ? (
            <div className={`${pt.attentionShell} flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`} role="status">
              <div>
                <p className={pt.attentionTitle}>
                  {data.behind === 1 ? "1 repeating bill has" : `${data.behind} repeating bills have`} a charge due that isn&apos;t added yet
                </p>
                <p className={pt.attentionBody}>They are added each morning. You can add them now instead.</p>
              </div>
              <FillNowButton />
            </div>
          ) : null}
          {data.available && data.empty ? (
            <FirstRun />
          ) : data.available ? (
            <>
              <Tiles data={data} />
              <div className="grid gap-3 lg:grid-cols-12">
                <MonthsChart data={data} />
                <Categories data={data} />
              </div>
              <div className="grid items-start gap-3 lg:grid-cols-12">
                <EveryCost data={data} />
                <RenewsNext data={data} />
              </div>
            </>
          ) : null}
        </MasterContentStack>
      </MasterShellPage>
    </CostPanelProvider>
  );
}
