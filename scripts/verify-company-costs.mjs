/**
 * Company costs (Platform > Company costs, migration 225), run against the
 * code that ships.
 *
 *   1. REPEATING BILLS FILL IN CORRECTLY: monthly and yearly due dates, the
 *      31st becoming the last day of a shorter month (and coming back), Feb
 *      29 in other years, cancellation stopping future months and keeping
 *      past ones, "Renews next" dates.
 *   2. THE FILL IS IDEMPOTENT: the shipped fillRepeatingBills run twice (and
 *      against a deleted month) through an in-memory table that enforces
 *      unique (bill_id, period) adds nothing the second time and never
 *      re-adds a skipped month; a new bill amount reaches only new months.
 *   3. TOTALS: this month, the period, by category, by month; skipped months
 *      never count; "Repeats every month" leaves out cancelled bills.
 *   4. THE CSV CANNOT RUN ANYTHING: a cell starting with = + - @ (or a tab
 *      or carriage return, even after spaces) is neutralised; quoting,
 *      CRLF, the byte order mark, receipt links that need sign-in.
 *   5. AMOUNTS AND INPUT: dollars to cents, two decimals at most, nothing
 *      negative, zero or over $1,000,000; no date in the future.
 *   6. ONLY A PLATFORM ADMIN: every Server Action starts with the
 *      platform-admin gate, the page calls requirePlatformAdmin, both routes
 *      answer 404 before reading anything; the tables are service-role only;
 *      receipts live under a prefix no storage policy reaches.
 *   7. ONE MRR RULE: Analytics and Company costs both use lib/analytics/mrr.ts.
 *
 * Offline and side-effect free.
 *
 * Run: npm run verify:company-costs
 */
import { readFileSync } from "node:fs";

const schedule = await import("@/shared/lib/company-costs/schedule");
const csv = await import("@/shared/lib/company-costs/csv");
const types = await import("@/shared/types/company-costs");
const mrr = await import("@/lib/analytics/mrr");
const store = await import("@/lib/company-costs/store");
const receipts = await import("@/lib/company-costs/receipts");

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail === undefined ? "" : `\n        ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
  }
}
const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
/** Source with comments removed, so prose can never satisfy a check. */
const code = (path) =>
  read(path)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
const dates = (list) => list.map((entry) => entry.paidOn);

/* ------------------------------------------------------------------ */
console.log("\n1. Repeating bills: due dates");
{
  const monthly31 = { cadence: "monthly", startsOn: "2026-01-31", cancelledOn: null };
  const due = schedule.dueOccurrences(monthly31, null, "2026-06-30");
  check(
    "the 31st is the last day of shorter months, and the 31st again after",
    JSON.stringify(dates(due)) === JSON.stringify(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31", "2026-06-30"]),
    dates(due),
  );
  check("periods are YYYY-MM", due.map((d) => d.period).join(",") === "2026-01,2026-02,2026-03,2026-04,2026-05,2026-06");
  const leap = schedule.dueOccurrences({ ...monthly31, startsOn: "2028-01-31" }, null, "2028-03-01");
  check("a leap February gets the 29th", JSON.stringify(dates(leap)) === JSON.stringify(["2028-01-31", "2028-02-29"]), dates(leap));
  const day30 = schedule.dueOccurrences({ cadence: "monthly", startsOn: "2026-01-30", cancelledOn: null }, null, "2026-03-31");
  check("the 30th: Feb 28, then the 30th again", JSON.stringify(dates(day30)) === JSON.stringify(["2026-01-30", "2026-02-28", "2026-03-30"]), dates(day30));
  check(
    "a month that has not reached its day yet is not due",
    schedule.dueOccurrences({ cadence: "monthly", startsOn: "2026-10-28", cancelledOn: null }, null, "2026-11-27").length === 1,
  );
  check(
    "a December start rolls into January",
    JSON.stringify(dates(schedule.dueOccurrences({ cadence: "monthly", startsOn: "2026-12-15", cancelledOn: null }, null, "2027-01-20"))) ===
      JSON.stringify(["2026-12-15", "2027-01-15"]),
  );
  const after = schedule.dueOccurrences(monthly31, "2026-03-31", "2026-06-30");
  check("only months after filled_through are returned", JSON.stringify(dates(after)) === JSON.stringify(["2026-04-30", "2026-05-31", "2026-06-30"]), dates(after));
  check("nothing is due before the first payment", schedule.dueOccurrences(monthly31, null, "2026-01-30").length === 0);

  const yearly = { cadence: "yearly", startsOn: "2024-02-29", cancelledOn: null };
  const years = schedule.dueOccurrences(yearly, null, "2028-12-31");
  check(
    "a yearly Feb 29 bill is Feb 28 in other years",
    JSON.stringify(dates(years)) === JSON.stringify(["2024-02-29", "2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]),
    dates(years),
  );
  check("yearly periods are YYYY", years.map((d) => d.period).join(",") === "2024,2025,2026,2027,2028");
  check(
    "a yearly bill is not due before its date in the year",
    schedule.dueOccurrences({ cadence: "yearly", startsOn: "2025-03-02", cancelledOn: null }, null, "2026-03-01").length === 1,
  );

  const cancelled = { cadence: "monthly", startsOn: "2026-01-15", cancelledOn: "2026-04-10" };
  check(
    "cancelling stops later months and keeps earlier ones",
    JSON.stringify(dates(schedule.dueOccurrences(cancelled, null, "2026-11-28"))) ===
      JSON.stringify(["2026-01-15", "2026-02-15", "2026-03-15"]),
  );
  check(
    "a charge due on the cancellation day itself is kept",
    schedule.dueOccurrences({ ...cancelled, cancelledOn: "2026-04-15" }, null, "2026-11-28").length === 4,
  );

  console.log("\n   Renews next");
  check("next monthly date after today", schedule.nextDueDate({ cadence: "monthly", startsOn: "2026-10-05", cancelledOn: null }, "2026-11-28") === "2026-12-05");
  check("due today means next month", schedule.nextDueDate({ cadence: "monthly", startsOn: "2026-10-28", cancelledOn: null }, "2026-11-28") === "2026-12-28");
  check("later this month stays this month", schedule.nextDueDate({ cadence: "monthly", startsOn: "2026-10-30", cancelledOn: null }, "2026-11-28") === "2026-11-30");
  check("the 31st in a 30-day next month", schedule.nextDueDate({ cadence: "monthly", startsOn: "2026-01-31", cancelledOn: null }, "2026-10-31") === "2026-11-30");
  check("December rolls to January", schedule.nextDueDate({ cadence: "monthly", startsOn: "2026-01-02", cancelledOn: null }, "2026-12-20") === "2027-01-02");
  check("yearly: next year when this year's date has passed", schedule.nextDueDate({ cadence: "yearly", startsOn: "2026-03-02", cancelledOn: null }, "2026-11-28") === "2027-03-02");
  check("a cancelled bill renews never", schedule.nextDueDate({ cadence: "monthly", startsOn: "2026-01-02", cancelledOn: "2026-11-20" }, "2026-11-28") === null);
  check("days until", schedule.daysBetweenDates("2026-11-28", "2026-12-01") === 3 && schedule.daysBetweenDates("2026-12-31", "2027-01-01") === 1);

  console.log("\n   Months and periods");
  check("last 6 months end with this month", schedule.lastMonths("2026-02-10", 6).join(",") === "2025-09,2025-10,2025-11,2025-12,2026-01,2026-02");
  check("this month's range", JSON.stringify(schedule.periodRange("month", "2026-02-10")) === JSON.stringify({ from: "2026-02-01", to: "2026-02-28" }));
  check("last 3 months' range", JSON.stringify(schedule.periodRange("quarter", "2026-01-10")) === JSON.stringify({ from: "2025-11-01", to: "2026-01-31" }));
  check("this year's range", JSON.stringify(schedule.periodRange("year", "2026-11-28")) === JSON.stringify({ from: "2026-01-01", to: "2026-12-31" }));
  check("today in the founder's zone, not UTC", schedule.todayInTimeZone(Date.parse("2026-12-01T05:00:00Z"), "America/Denver") === "2026-11-30");
  check("an unknown zone falls back to UTC", schedule.todayInTimeZone(Date.parse("2026-12-01T05:00:00Z"), "Not/AZone") === "2026-12-01");
  check("period switch input is a fixed list", types.resolveCompanyCostPeriod("year") === "year" && types.resolveCompanyCostPeriod("'; drop") === "month");
}

/* ------------------------------------------------------------------ */
console.log("\n2. The shipped fill, twice, against a table that enforces unique (bill_id, period)");
{
  /** Just enough PostgREST for fillRepeatingBills: select/or/order/limit, upsert ignoreDuplicates, guarded update. */
  function fakeClient(state) {
    const calls = { upserts: 0 };
    function orMatches(row, expression) {
      return expression.split(",").some((clause) => {
        const [column, op, ...rest] = clause.split(".");
        const value = rest.join(".");
        if (op === "is" && value === "null") return row[column] == null;
        if (op === "lt") return row[column] != null && row[column] < value;
        throw new Error(`unsupported or(): ${clause}`);
      });
    }
    function from(table) {
      const rows = state[table];
      let filters = [];
      let action = "select";
      let payload = null;
      let options = {};
      const builder = {
        select() {
          return builder;
        },
        or(expression) {
          filters.push((row) => orMatches(row, expression));
          return builder;
        },
        eq(column, value) {
          filters.push((row) => row[column] === value);
          return builder;
        },
        order() {
          return builder;
        },
        limit() {
          return builder;
        },
        upsert(values, opts) {
          action = "upsert";
          payload = values;
          options = opts;
          calls.upserts += 1;
          return builder;
        },
        update(values) {
          action = "update";
          payload = values;
          return builder;
        },
        then(resolve, reject) {
          try {
            if (action === "select") return resolve({ data: rows.filter((row) => filters.every((f) => f(row))).map((row) => ({ ...row })), error: null });
            if (action === "update") {
              const hit = rows.filter((row) => filters.every((f) => f(row)));
              for (const row of hit) Object.assign(row, payload);
              return resolve({ data: hit, error: null });
            }
            const inserted = [];
            const [a, b] = options.onConflict.split(",");
            for (const value of payload) {
              const clash = rows.some((row) => row[a] === value[a] && row[b] === value[b]);
              if (clash) {
                if (!options.ignoreDuplicates) return resolve({ data: null, error: { code: "23505", message: "duplicate" } });
                continue;
              }
              const row = { id: `cost-${rows.length + 1}`, skipped: false, amount_overridden: false, ...value };
              rows.push(row);
              inserted.push({ id: row.id });
            }
            return resolve({ data: inserted, error: null });
          } catch (error) {
            return reject(error);
          }
        },
      };
      return builder;
    }
    return { from, calls };
  }

  const state = {
    platform_cost_bills: [
      { id: "b1", paid_to: "Vercel", category: "hosting", amount_cents: 2000, cadence: "monthly", starts_on: "2026-08-31", note: "Pro", cancelled_on: null, filled_through: null, created_by: null },
      { id: "b2", paid_to: "Domain", category: "domains", amount_cents: 2200, cadence: "yearly", starts_on: "2025-03-02", note: null, cancelled_on: null, filled_through: null, created_by: null },
      { id: "b3", paid_to: "Zoom", category: "software", amount_cents: 1599, cadence: "monthly", starts_on: "2026-07-14", note: null, cancelled_on: "2026-09-20", filled_through: null, created_by: null },
    ],
    platform_costs: [
      // The first payment of b1, recorded when the bill was added.
      { id: "first", bill_id: "b1", period: "2026-08", paid_on: "2026-08-31", paid_to: "Vercel", category: "hosting", amount_cents: 2000, skipped: false, amount_overridden: false },
    ],
  };
  const client = fakeClient(state);
  const first = await store.fillRepeatingBills("2026-11-28", client);
  const b1 = state.platform_costs.filter((row) => row.bill_id === "b1").map((row) => row.paid_on).sort();
  check("monthly bill filled Sep 30, Oct 31 (month-end anchor), not Nov 30 yet", JSON.stringify(b1) === JSON.stringify(["2026-08-31", "2026-09-30", "2026-10-31"]), b1);
  const b2 = state.platform_costs.filter((row) => row.bill_id === "b2").map((row) => row.period).sort();
  check("yearly bill filled 2025 and 2026", JSON.stringify(b2) === JSON.stringify(["2025", "2026"]), b2);
  const b3 = state.platform_costs.filter((row) => row.bill_id === "b3").map((row) => row.paid_on).sort();
  check("cancelled bill filled only up to its cancellation", JSON.stringify(b3) === JSON.stringify(["2026-07-14", "2026-08-14", "2026-09-14"]), b3);
  check("months added are counted (first payment not duplicated)", first.monthsAdded === 2 + 2 + 3 && first.errors.length === 0, first);
  check("every bill is marked filled through today", state.platform_cost_bills.every((bill) => bill.filled_through === "2026-11-28"));
  check("new months carry the bill's name, category, amount and note", state.platform_costs.some((row) => row.bill_id === "b1" && row.paid_on === "2026-09-30" && row.paid_to === "Vercel" && row.category === "hosting" && row.amount_cents === 2000 && row.note === "Pro"));

  const countBefore = state.platform_costs.length;
  const second = await store.fillRepeatingBills("2026-11-28", client);
  check("a second run the same day adds nothing", state.platform_costs.length === countBefore && second.monthsAdded === 0, second);

  // Even if filled_through were lost, the unique (bill, period) stops duplicates.
  for (const bill of state.platform_cost_bills) bill.filled_through = null;
  const third = await store.fillRepeatingBills("2026-11-28", client);
  check("with filled_through lost, the unique key still adds nothing twice", state.platform_costs.length === countBefore && third.monthsAdded === 0, third);

  // A deleted month is a skipped row: never added back.
  const october = state.platform_costs.find((row) => row.bill_id === "b1" && row.period === "2026-10");
  october.skipped = true;
  for (const bill of state.platform_cost_bills) bill.filled_through = null;
  await store.fillRepeatingBills("2026-11-28", client);
  check(
    "a deleted (skipped) month is not added back",
    state.platform_costs.filter((row) => row.bill_id === "b1" && row.period === "2026-10").length === 1 && october.skipped,
  );

  // A new amount on the bill reaches the months still to come only; a month
  // changed on its own keeps its amount.
  const september = state.platform_costs.find((row) => row.bill_id === "b1" && row.period === "2026-09");
  september.amount_cents = 2450;
  september.amount_overridden = true;
  state.platform_cost_bills[0].amount_cents = 2500;
  await store.fillRepeatingBills("2026-12-31", client);
  const december = state.platform_costs.find((row) => row.bill_id === "b1" && row.period === "2026-12");
  const november = state.platform_costs.find((row) => row.bill_id === "b1" && row.period === "2026-11");
  check("next months use the bill's new amount", december?.amount_cents === 2500 && november?.amount_cents === 2500 && december?.paid_on === "2026-12-31", { november, december });
  check("the one-month override is untouched", september.amount_cents === 2450 && september.amount_overridden === true);
  check("a cancelled bill stays stopped on later runs", state.platform_costs.filter((row) => row.bill_id === "b3").length === 3);

  const missing = await store.fillRepeatingBills("2026-11-28", {
    from: () => {
      const b = { select: () => b, or: () => b, order: () => b, limit: () => Promise.resolve({ data: null, error: { code: "PGRST205", message: "missing" } }) };
      return b;
    },
  });
  check("before migration 225 the fill reports 'not installed', not an error", missing.installed === false && missing.errors.length === 0, missing);
}

/* ------------------------------------------------------------------ */
console.log("\n3. Totals");
{
  const rows = [
    { paidOn: "2026-11-02", category: "hosting", amountCents: 2000, hasReceipt: true, skipped: false },
    { paidOn: "2026-11-20", category: "ai_services", amountCents: 4810, hasReceipt: false, skipped: false },
    { paidOn: "2026-11-21", category: "ai_services", amountCents: 9900, hasReceipt: true, skipped: false },
    { paidOn: "2026-11-22", category: "hosting", amountCents: 99999, hasReceipt: false, skipped: true },
    { paidOn: "2026-10-31", category: "hosting", amountCents: 2000, hasReceipt: false, skipped: false },
  ];
  const november = schedule.sumCosts(rows, "2026-11-01", "2026-11-30");
  check("this month's total leaves out skipped and other months", november.totalCents === 16710 && november.count === 3, november);
  check("costs without a receipt are counted", november.withoutReceipt === 1);
  check(
    "categories are summed and sorted largest first",
    JSON.stringify(november.byCategory) === JSON.stringify([{ category: "ai_services", cents: 14710, count: 2 }, { category: "hosting", cents: 2000, count: 1 }]),
    november.byCategory,
  );
  check("by month", JSON.stringify(schedule.sumCostsByMonth(rows, ["2026-09", "2026-10", "2026-11"])) === JSON.stringify([0, 2000, 16710]));
  const running = schedule.sumRunningBills(
    [
      { cadence: "monthly", amountCents: 2000, cancelledOn: null },
      { cadence: "monthly", amountCents: 7500, cancelledOn: null },
      { cadence: "monthly", amountCents: 1599, cancelledOn: "2026-11-28" },
      { cadence: "yearly", amountCents: 2200, cancelledOn: null },
    ],
    "2026-11-28",
  );
  check("'Repeats every month' is running monthly bills only; yearly counted apart", running.monthlyCents === 9500 && running.monthlyCount === 2 && running.yearlyCount === 1, running);
  check("money is shown in dollars", types.formatUsdCents(123456) === "$1,234.56" && types.formatUsdCents(-1240) === "-$12.40" && types.formatUsdCents(0) === "$0.00");
}

/* ------------------------------------------------------------------ */
console.log("\n4. The accountant CSV");
{
  for (const [input, expected] of [
    ["=HYPERLINK(\"http://x\")", "\"'=HYPERLINK(\"\"http://x\"\")\""],
    ["+1+1", "'+1+1"],
    ["-2+3", "'-2+3"],
    ["@SUM(A1)", "'@SUM(A1)"],
    ["\t=1", "'\t=1"],
    ["\r=1", "\"'\r=1\""],
    ["   =cmd|' /C calc'!A0", "'   =cmd|' /C calc'!A0"],
    ["Vercel", "Vercel"],
    ["Smith, Jones & Co", "\"Smith, Jones & Co\""],
    ["say \"hi\"", "\"say \"\"hi\"\"\""],
    ["two\nlines", "\"two\nlines\""],
    ["", ""],
  ]) {
    check(`cell ${JSON.stringify(input)}`, csv.csvCell(input) === expected, csv.csvCell(input));
  }
  check("a null cell is empty", csv.csvCell(null) === "");
  check("amounts are plain positive numbers", csv.csvAmount(123456) === "1234.56" && csv.csvAmount(1) === "0.01");
  const file = csv.buildCompanyCostsCsv(
    [
      { id: "11111111-1111-4111-8111-111111111111", paidOn: "2026-11-02", paidTo: "=evil()", category: "hosting", amountCents: 2000, cadence: "monthly", note: "-note", hasReceipt: true },
      { id: "22222222-2222-4222-8222-222222222222", paidOn: "2026-11-05", paidTo: "OpenAI", category: "ai_services", amountCents: 4810, cadence: null, note: null, hasReceipt: false },
    ],
    (id) => `https://app.example.com/api/platform/company-costs/receipt/${id}`,
  );
  const lines = file.replace(/^﻿/, "").split("\r\n");
  check("starts with a UTF-8 byte order mark", file.startsWith("﻿"));
  check("lines end in CRLF", lines.length === 4 && lines[3] === "");
  check("header", lines[0] === "Date,Paid to,Category,Amount (USD),Repeats,Note,Receipt", lines[0]);
  check(
    "a row is neutralised, labelled and linked",
    lines[1] === "2026-11-02,'=evil(),Hosting,20.00,Every month,'-note,https://app.example.com/api/platform/company-costs/receipt/11111111-1111-4111-8111-111111111111",
    lines[1],
  );
  check("no receipt, one time: empty link", lines[2] === "2026-11-05,OpenAI,AI services,48.10,One time,,", lines[2]);
  check("no storage address is ever written", !/supabase|storage\/v1|token=/i.test(file));
  const route = code("app/api/platform/company-costs/export/route.ts");
  check("the route builds links to the sign-in receipt route", /COMPANY_COSTS_RECEIPT_PATH/.test(route) && !/createSignedUrl|getPublicUrl/.test(route));
  check("the download is private and never cached", /"Cache-Control": "private, no-store"/.test(route) && /text\/csv; charset=utf-8/.test(route));
}

/* ------------------------------------------------------------------ */
console.log("\n5. Amounts and input");
{
  for (const [raw, cents] of [
    ["99", 9900],
    ["99.5", 9950],
    ["99.50", 9950],
    ["$1,299.00", 129900],
    [" 12 ", 1200],
    ["0.01", 1],
    ["1000000", 100000000],
    [20, 2000],
  ]) {
    check(`${JSON.stringify(raw)} is ${cents} cents`, types.parseAmountToCents(raw) === cents, types.parseAmountToCents(raw));
  }
  for (const raw of ["", "0", "0.00", "-5", "1.234", "abc", "1e5", "1000000.01", "12.3.4", null, undefined, Number.NaN, "$", "Infinity"]) {
    check(`${JSON.stringify(raw)} is refused`, types.parseAmountToCents(raw) === null, types.parseAmountToCents(raw));
  }
  const ok = { amount: "20", paidTo: "  Vercel  ", category: "hosting", paidOn: "2026-11-28", repeats: "monthly", note: "  Pro   plan " };
  const valid = types.validateCompanyCostInput(ok, "2026-11-28");
  check("a good cost passes, trimmed", "value" in valid && valid.value.paidTo === "Vercel" && valid.value.note === "Pro plan" && valid.value.amountCents === 2000, valid);
  check("a future date is refused", "error" in types.validateCompanyCostInput({ ...ok, paidOn: "2026-11-29" }, "2026-11-28"));
  check("Feb 30 is refused", "error" in types.validateCompanyCostInput({ ...ok, paidOn: "2026-02-30" }, "2026-11-28"));
  check("before 2020 is refused", "error" in types.validateCompanyCostInput({ ...ok, paidOn: "2019-12-31" }, "2026-11-28"));
  check("an unknown category is refused", "error" in types.validateCompanyCostInput({ ...ok, category: "beer" }, "2026-11-28"));
  check("an unknown repeat is refused", "error" in types.validateCompanyCostInput({ ...ok, repeats: "weekly" }, "2026-11-28"));
  check("an empty name is refused", "error" in types.validateCompanyCostInput({ ...ok, paidTo: "   " }, "2026-11-28"));
  check("the twelve approved categories, in order", types.COMPANY_COST_CATEGORIES.map((c) => c.label).join("|") === "Hosting|Database|AI services|Email and texting|Video and creative|Software|Marketing and ads|Domains|Contractors|Legal and accounting|Equipment|Other");
  const migration = read("supabase/migrations/225_platform_company_costs.sql");
  for (const entry of types.COMPANY_COST_CATEGORIES) {
    check(`migration allows category '${entry.key}'`, (migration.match(new RegExp(`'${entry.key}'`, "g")) ?? []).length === 2);
  }
  check("the database ceiling matches the app's ($1,000,000)", /amount_cents between 1 and 100000000/.test(migration) && types.COMPANY_COST_LIMITS.maxAmountCents === 100_000_000);
  check("receipts: the expense receipt types and 10 MB", types.COMPANY_COST_RECEIPT_MAX_BYTES === 10 * 1024 * 1024 && types.isCompanyCostReceiptMimeType("image/HEIC") && !types.isCompanyCostReceiptMimeType("text/html"));
}

/* ------------------------------------------------------------------ */
console.log("\n6. Only a platform admin");
{
  const actions = code("app/actions/platform-company-costs.ts");
  check("the actions file is a Server Action module", actions.trimStart().startsWith('"use server"'));
  check("the gate is the platform-admin allowlist", /async function requireCostsAdmin\(\)[\s\S]*?canAccessPlatformAdmin\(user\)/.test(actions));
  // name, then everything up to the end of its signature ("): Promise<...> {"), then the body.
  const exported = [...actions.matchAll(/export async function (\w+)\(([\s\S]*?)\): Promise<[\s\S]*?> \{\n([\s\S]*?)\n\}/g)];
  check("there are seven actions", exported.length === 7, exported.map((m) => m[1]));
  for (const [, name, , body] of exported) {
    const firstStatement = body.trim().split("\n")[0];
    check(`${name}: the gate is its first statement`, /requireCostsAdmin\(\)/.test(firstStatement), firstStatement);
  }
  const page = code("app/(admin)/platform/costs/page.tsx");
  check("the page calls requirePlatformAdmin before loading", /await requirePlatformAdmin\(\);[\s\S]*loadCompanyCostsPage/.test(page));
  check("the platform layout gates the whole area too", /await requirePlatformAdmin\(\)/.test(code("app/(admin)/platform/layout.tsx")));
  for (const path of ["app/api/platform/company-costs/export/route.ts", "app/api/platform/company-costs/receipt/[id]/route.ts"]) {
    const source = code(path);
    const gate = source.indexOf("if (!user || !canAccessPlatformAdmin(user)) return notFound();");
    const firstRead = Math.min(...["listCostsForExport(", "getCostReceiptPath(", "createCompanyCostReceiptReadUrl("].map((s) => source.indexOf(s)).filter((i) => i > -1));
    check(`${path}: 404 for anyone else, before any read`, gate > -1 && gate < firstRead);
  }
  const receiptRoute = code("app/api/platform/company-costs/receipt/[id]/route.ts");
  check("the receipt route checks the id shape and never caches the redirect", /UUID\.test\(id\)/.test(receiptRoute) && /"Cache-Control": "private, no-store"/.test(receiptRoute));
  check("a receipt read link lives one minute", receipts.COMPANY_COST_RECEIPT_READ_TTL_SECONDS === 60);
  check("store and receipts are server-only", /^import "server-only";/.test(read("lib/company-costs/store.ts")) && /^import "server-only";/.test(read("lib/company-costs/receipts.ts")));

  console.log("\n   Receipt keys");
  const key = receipts.buildCompanyCostReceiptPath("33333333-3333-4333-8333-333333333333", "my receipt (1).pdf");
  check("a receipt key is platform/company-costs/<uuid>/<clean name>", key === "platform/company-costs/33333333-3333-4333-8333-333333333333/my_receipt_1_.pdf", key);
  check("our own keys are accepted", receipts.isCompanyCostReceiptPath(key));
  for (const bad of [
    "company/33333333-3333-4333-8333-333333333333/expenses/x/a.pdf",
    "platform/company-costs/../company/a.pdf",
    "platform/company-costs/not-a-uuid/a.pdf",
    "platform/company-costs/33333333-3333-4333-8333-333333333333/a b.pdf",
    "platform/company-costs/33333333-3333-4333-8333-333333333333/x/a.pdf",
    "",
    null,
  ]) {
    check(`refused key ${JSON.stringify(bad)}`, !receipts.isCompanyCostReceiptPath(bad));
  }
  check("no company-files storage policy reaches 'platform/' (every one requires 'company')", (() => {
    const m021 = read("supabase/migrations/021_job_attachments_foundation.sql");
    const m153 = read("supabase/migrations/153_company_files_row_authorization.sql");
    return /\(storage\.foldername\(name\)\)\[1\] = 'company'/.test(m021) && !/'platform'/.test(m021 + m153);
  })());

  console.log("\n   The tables");
  const sql = read("supabase/migrations/225_platform_company_costs.sql")
    .replace(/--[^\n]*/g, "")
    .toLowerCase();
  for (const table of ["platform_cost_bills", "platform_costs"]) {
    check(`${table}: RLS on`, new RegExp(`alter table public\\.${table} enable row level security`).test(sql));
    check(`${table}: nothing for anon or authenticated`, ["public", "anon", "authenticated"].every((role) => new RegExp(`revoke all on table public\\.${table} from ${role}`).test(sql)) && !new RegExp(`grant [^;]* on table public\\.${table} to [^;]*(anon|authenticated)`).test(sql));
    check(`${table}: no policy`, !new RegExp(`create policy[^;]*public\\.${table}\\b`).test(sql));
  }
  check("one row per bill per period", /constraint platform_costs_bill_period_key unique \(bill_id, period\)/.test(sql));
  check("receipts may only point under platform/company-costs/", /receipt_path like 'platform\/company-costs\/%'/.test(sql));
  check("registered as platform-only in the migration verifier", /"platform_cost_bills",\s*\n\s*"platform_costs",/.test(read("scripts/verify-integration-migrations.mjs")));
  check("the page never writes: no fill in a render path", !/fillRepeatingBills/.test(code("app/(admin)/platform/costs/page.tsx")) && !/fillRepeatingBills\(/.test(store.loadCompanyCostsPage.toString()));
  check("the daily cron fills repeating bills", /await fillRepeatingBills\(\)/.test(code("app/api/cron/billing-maintenance/route.ts")));
  check("Company costs is next to Analytics in the Platform menu", /"\/platform\/analytics"[\s\S]{0,300}"\/platform\/costs"/.test(read("shared/components/platform-admin/PlatformAdminSubNav.tsx")));
}

/* ------------------------------------------------------------------ */
console.log("\n7. One MRR rule");
{
  const analytics = code("lib/database/services/platform-analytics.ts");
  const revenue = code("lib/database/services/platform-subscription-revenue.ts");
  check("Analytics uses the shared MRR sum", /sumMonthlyRecurringRevenue\(/.test(analytics) && /isPayingSubscription\(/.test(analytics));
  check("Company costs uses the same", /sumMonthlyRecurringRevenue\(/.test(revenue) && /isPayingSubscription\(/.test(revenue));
  const paying = { status: "active", access_grant: "none", plan_key: "x", stripe_subscription_id: "sub_1" };
  check("paying: active or past due, with Stripe, not comped", mrr.isPayingSubscription(paying) && mrr.isPayingSubscription({ ...paying, status: "past_due" }) && !mrr.isPayingSubscription({ ...paying, access_grant: "beta_comped" }) && !mrr.isPayingSubscription({ ...paying, stripe_subscription_id: null }) && !mrr.isPayingSubscription({ ...paying, status: "trialing" }));
  const items = new Map([
    ["sub_1", { data: [{ quantity: 1, price: { unit_amount: 9900, recurring: { interval: "month", interval_count: 1 } } }] }],
    ["sub_2", { data: [{ quantity: 1, price: { unit_amount: 120000, recurring: { interval: "year", interval_count: 1 } } }] }],
  ]);
  const sum = mrr.sumMonthlyRecurringRevenue([paying, { ...paying, stripe_subscription_id: "sub_2" }], items);
  check("monthly + yearly/12 from Stripe", sum.mrrCents === 9900 + 10000 && sum.estimated === false, sum);
}

console.log(`\n${passed}/${passed + failed} checks passed`);
if (failed > 0) process.exit(1);
