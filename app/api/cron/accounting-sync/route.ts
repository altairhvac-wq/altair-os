import { NextResponse } from "next/server";
import { runDueAccountingSyncs } from "@/lib/accounting/run";
import { getCronSecret, isAuthorizedCronRequest } from "@/lib/automation/env";
import { runDueGoogleCalendarSyncs } from "@/lib/google-calendar/run";

/**
 * Daily integrations job (vercel.json, 10:30 UTC): QuickBooks Online first,
 * then Google Calendar in the time that is left.
 *
 * QuickBooks: records normally go the moment they change
 * (lib/accounting/run.ts, scheduleAccountingSync). This picks up whatever is
 * still waiting: a retry that came due, a change from a path that does not
 * send right away (the overdue sweep, a card payment), a company that was
 * busy. It also refreshes the keys of quiet connections so they never reach
 * Intuit's 100-day limit.
 *
 * Google Calendar (lib/google-calendar/run.ts, runDueGoogleCalendarSyncs):
 * jobs normally go the moment they change. This re-checks each connected
 * person's whole window (30 days back to 180 ahead), writes the next two
 * weeks again so an event somebody changed or deleted in Google is put back,
 * and refreshes keys that have been quiet for a month. It shares this route
 * instead of adding an eighth cron to vercel.json.
 *
 * Protected by CRON_SECRET like every cron route. Answers counts only.
 */

export const dynamic = "force-dynamic";
const ROUTE_NAME = "accounting-sync";
const TOTAL_BUDGET_MS = 52_000;
const ACCOUNTING_BUDGET_MS = 32_000;

export async function GET(request: Request) {
  if (!getCronSecret()) {
    return NextResponse.json({ ok: false, route: ROUTE_NAME, error: "Cron secret is not configured" }, { status: 503 });
  }
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ ok: false, route: ROUTE_NAME, error: "Unauthorized" }, { status: 401 });
  }
  const startedAt = Date.now();
  let accounting: Awaited<ReturnType<typeof runDueAccountingSyncs>> | null = null;
  let accountingFailed = false;
  try {
    accounting = await runDueAccountingSyncs({ budgetMs: ACCOUNTING_BUDGET_MS });
  } catch {
    accountingFailed = true;
  }

  let googleCalendar: Awaited<ReturnType<typeof runDueGoogleCalendarSyncs>> | null = null;
  let googleCalendarFailed = false;
  const remaining = TOTAL_BUDGET_MS - (Date.now() - startedAt);
  if (remaining > 8_000) {
    try {
      googleCalendar = await runDueGoogleCalendarSyncs({ budgetMs: remaining });
    } catch {
      googleCalendarFailed = true;
    }
  }

  if (accountingFailed && (googleCalendarFailed || !googleCalendar)) {
    return NextResponse.json({ ok: false, route: ROUTE_NAME, error: "Run failed" }, { status: 500 });
  }
  return NextResponse.json({
    ok: !accountingFailed && !googleCalendarFailed,
    route: ROUTE_NAME,
    ...(accounting ?? {}),
    googleCalendar: googleCalendar ?? { skipped: true },
  });
}
