import "server-only";

import { after } from "next/server";
import { shouldUseTechnicianHome } from "@/lib/auth/redirects";
import {
  getGoogleCalendarConnectionById,
  getValidGoogleAccessToken,
  googleApiForConnection,
  googleCalendarNeedsKeepalive,
  type GoogleCalendarConnectionRow,
} from "@/lib/google-calendar/connection";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar/env";
import { SupabaseGoogleCalendarStore } from "@/lib/google-calendar/store";
import { scopeFilterForOwner, syncConnectionWith, type SyncMode, type SyncOutcome } from "@/lib/google-calendar/sync";
import { loadResolvedCompanyTimeZone } from "@/lib/database/queries/company-timezone";
import { buildCompanyPermissionMap, normalizeCompanyRole } from "@/lib/database/types/roles";
import type { CompanyRole } from "@/lib/database/types/enums";
import { resolveAppBaseUrl } from "@/lib/email/env";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { calendarFeedWindow } from "@/shared/lib/calendar/job-events";
import { buildWorkJobHref } from "@/shared/lib/work/work-hub";
import { googleCalendarNameFor } from "@/shared/types/google-calendar";

/**
 * Running the Google Calendar sender: claim a connection, write, let go.
 *
 * Four callers, one path:
 *   - right after a change, in the background (scheduleGoogleCalendarSync,
 *     via Next's after(), so nobody's click waits on Google). The change was
 *     already queued by the database trigger (migration 226), whatever made
 *     it;
 *   - right after connecting (the callback), which fills the new calendar;
 *   - the person's "Sync now" button;
 *   - the daily job (runDueGoogleCalendarSyncs, hosted by the existing
 *     accounting-sync cron), which re-checks every connection's whole window,
 *     writes the next two weeks again so an event changed in Google is put
 *     back, and keeps quiet keys alive.
 *
 * One sender per connection: sync_lock_until is claimed with a conditional
 * update; a second caller returns "busy".
 *
 * Every run re-checks that the connection's owner is still an active member
 * whose role allows what it shows (the calendar link's rule,
 * getCalendarFeedScopeAccess). If not, the run takes Altair's events out of
 * their calendar instead of writing more.
 */

const LOCK_MS = 90_000;
const DEFAULT_BUDGET_MS = 25_000;
const DEFAULT_MAX_ITEMS = 300;

export type ConnectionRunOutcome =
  | SyncOutcome
  | { readonly ran: false; readonly reason: "not_configured" | "not_connected" | "busy" };

type Owner = {
  readonly role: CompanyRole | null;
  readonly companyName: string | null;
  readonly timeZone: string;
};

async function resolveOwner(companyId: string, userId: string): Promise<Owner> {
  const db = createServiceRoleClient();
  const [membership, company, timeZone] = await Promise.all([
    db
      .from("company_memberships")
      .select("role")
      .eq("company_id", companyId)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle(),
    db.from("companies").select("name").eq("id", companyId).maybeSingle(),
    loadResolvedCompanyTimeZone(db, companyId, "google-calendar"),
  ]);
  if (membership.error || company.error) throw new Error("google_calendar_owner_read_failed");
  return {
    role: normalizeCompanyRole((membership.data as { role?: string } | null)?.role),
    companyName: (company.data as { name?: string } | null)?.name ?? null,
    timeZone,
  };
}

/** The job opens where its owner works, the calendar link's rule. */
function jobUrlFor(role: CompanyRole | null): (jobId: string) => string {
  const resolved = resolveAppBaseUrl();
  const base = (resolved.ok ? resolved.url : "https://app.altair-op.com").replace(/\/+$/, "");
  const technicianHome = role ? shouldUseTechnicianHome({ role, permissions: buildCompanyPermissionMap(role) }) : false;
  return (jobId) =>
    technicianHome
      ? `${base}/technician/schedule?jobId=${encodeURIComponent(jobId)}`
      : `${base}${buildWorkJobHref(encodeURIComponent(jobId))}`;
}

async function claim(connectionId: string): Promise<boolean> {
  const now = new Date();
  const { data } = await createServiceRoleClient()
    .from("google_calendar_connections")
    .update({ sync_lock_until: new Date(now.getTime() + LOCK_MS).toISOString() })
    .eq("id", connectionId)
    .in("status", ["setup", "active"])
    .or(`sync_lock_until.is.null,sync_lock_until.lt.${now.toISOString()}`)
    .select("id");
  return (data?.length ?? 0) > 0;
}

async function release(connectionId: string): Promise<void> {
  await createServiceRoleClient()
    .from("google_calendar_connections")
    .update({ sync_lock_until: null })
    .eq("id", connectionId);
}

export async function runGoogleCalendarSyncForConnection(
  ref: Pick<GoogleCalendarConnectionRow, "id" | "company_id">,
  options: { mode?: SyncMode; budgetMs?: number; maxItems?: number } = {},
): Promise<ConnectionRunOutcome> {
  if (!isGoogleCalendarConfigured()) return { ran: false, reason: "not_configured" };
  if (!(await claim(ref.id))) {
    const latest = await getGoogleCalendarConnectionById(ref.company_id, ref.id).catch(() => null);
    if (!latest || latest.status === "disconnected") return { ran: false, reason: "not_connected" };
    if (latest.status === "reauth_required") return { ran: false, reason: "reauth_required" };
    return { ran: false, reason: "busy" };
  }

  try {
    // Read again under the lock: an earlier round may have made the
    // calendar, and a disconnect may have happened since the caller looked.
    const connection = await getGoogleCalendarConnectionById(ref.company_id, ref.id);
    if (!connection || (connection.status !== "setup" && connection.status !== "active")) {
      return { ran: false, reason: connection?.status === "reauth_required" ? "reauth_required" : "not_connected" };
    }
    const owner = await resolveOwner(connection.company_id, connection.user_id);
    const store = new SupabaseGoogleCalendarStore({ companyId: connection.company_id, connectionId: connection.id });
    return await syncConnectionWith({
      state: {
        id: connection.id,
        companyId: connection.company_id,
        userId: connection.user_id,
        status: connection.status === "setup" ? "setup" : "active",
        calendarId: connection.google_calendar_id,
        calendarName: connection.calendar_name ?? googleCalendarNameFor(owner.companyName),
        timeZone: owner.timeZone,
      },
      stateStore: store,
      store,
      api: googleApiForConnection(connection),
      filter: scopeFilterForOwner(
        { scope: connection.scope, userId: connection.user_id, technicianId: connection.technician_id },
        owner.role,
      ),
      window: calendarFeedWindow(new Date()),
      jobUrl: jobUrlFor(owner.role),
      mode: options.mode ?? "queue",
      deadline: new Date(Date.now() + (options.budgetMs ?? DEFAULT_BUDGET_MS)),
      maxItems: options.maxItems ?? DEFAULT_MAX_ITEMS,
    });
  } catch {
    // A store failure: logged inside with a fixed word; nothing of Google's.
    return { ran: false, reason: "error" };
  } finally {
    await release(ref.id);
  }
}

async function listCompanyConnections(companyId: string): Promise<GoogleCalendarConnectionRow[]> {
  const { data } = await createServiceRoleClient()
    .from("google_calendar_connections")
    .select("*")
    .eq("company_id", companyId)
    .in("status", ["setup", "active"])
    .limit(200);
  return data ?? [];
}

async function hasDueWork(connection: GoogleCalendarConnectionRow): Promise<boolean> {
  if (connection.status === "setup") return true;
  const { count } = await createServiceRoleClient()
    .from("google_calendar_sync_queue")
    .select("job_id", { count: "exact", head: true })
    .eq("company_id", connection.company_id)
    .eq("connection_id", connection.id)
    .eq("state", "pending")
    .lte("next_attempt_at", new Date().toISOString());
  return (count ?? 0) > 0;
}

/**
 * Everything due for one company's connections, within the budget. A
 * connection another sender holds is tried again a few seconds later, so a
 * change that lands while it writes is not left for the daily job.
 */
export async function runGoogleCalendarSyncsForCompany(companyId: string, options: { budgetMs: number }): Promise<number> {
  if (!isGoogleCalendarConfigured()) return 0;
  const deadline = Date.now() + options.budgetMs;
  let ran = 0;
  for (const connection of await listCompanyConnections(companyId)) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining < 4_000) return ran;
      if (!(await hasDueWork(connection))) break;
      const outcome = await runGoogleCalendarSyncForConnection(connection, {
        budgetMs: Math.min(20_000, remaining - 2_000),
        maxItems: 100,
      });
      if (outcome.ran) {
        ran += 1;
        if (outcome.result.stoppedBecause !== "deadline") break;
        continue;
      }
      if (outcome.reason !== "busy") break;
      await new Promise((resolve) => setTimeout(resolve, 3_000));
    }
  }
  return ran;
}

/**
 * Companies with a send already scheduled in this process. One request that
 * changes fifty jobs (a bulk action) schedules one send, not fifty: every
 * after() callback of a request runs once the response is out, by which
 * time all fifty are queued.
 */
const scheduled = new Map<string, number>();
/** A schedule older than this is treated as lost (its callback never ran). */
const SCHEDULE_STALE_MS = 60_000;

/** Send in the background after the response. Cheap when the company has no connection. */
export function scheduleGoogleCalendarSync(companyId: string): void {
  if (!isGoogleCalendarConfigured()) return;
  const pendingSince = scheduled.get(companyId);
  if (pendingSince !== undefined && Date.now() - pendingSince < SCHEDULE_STALE_MS) return;
  try {
    after(async () => {
      scheduled.delete(companyId);
      try {
        await runGoogleCalendarSyncsForCompany(companyId, { budgetMs: 45_000 });
      } catch {
        // The queue keeps the work; the next change or the daily job sends it.
      }
    });
    scheduled.set(companyId, Date.now());
  } catch {
    // Called outside a request (a script). The change is queued already.
  }
}

/** Right after connecting, or after the person changed what it shows: fill the calendar. */
export function scheduleGoogleCalendarFill(connection: GoogleCalendarConnectionRow, mode: SyncMode = "reconcile"): void {
  try {
    after(async () => {
      const startedAt = Date.now();
      let current: SyncMode = mode;
      for (let round = 0; round < 4; round += 1) {
        const remaining = 50_000 - (Date.now() - startedAt);
        if (remaining < 6_000) break;
        try {
          const outcome = await runGoogleCalendarSyncForConnection(connection, {
            mode: current,
            budgetMs: Math.min(20_000, remaining - 3_000),
            maxItems: 150,
          });
          if (!outcome.ran) {
            if (outcome.reason !== "busy") break;
            await new Promise((resolve) => setTimeout(resolve, 3_000));
            continue;
          }
          // The window is queued once; later rounds only drain it.
          current = "queue";
          if (outcome.result.stoppedBecause !== "deadline") break;
        } catch {
          break;
        }
      }
    });
  } catch {
    // Outside a request: the next run fills it.
  }
}

/**
 * The daily job: every connected person's calendar is checked against the
 * whole window, the next two weeks are written again (so an event dragged
 * or deleted in Google is put back), and keys that have been quiet for a
 * month are refreshed so Google never retires them for disuse.
 */
export async function runDueGoogleCalendarSyncs(options: { budgetMs: number }): Promise<{
  connections: number;
  written: number;
  removed: number;
  attention: number;
  keptAlive: number;
  reauth: number;
}> {
  const totals = { connections: 0, written: 0, removed: 0, attention: 0, keptAlive: 0, reauth: 0 };
  if (!isGoogleCalendarConfigured()) return totals;
  const deadline = Date.now() + options.budgetMs;
  const { data: connections } = await createServiceRoleClient()
    .from("google_calendar_connections")
    .select("*")
    .in("status", ["setup", "active"])
    .order("last_synced_at", { ascending: true, nullsFirst: true })
    .limit(500);

  for (const connection of connections ?? []) {
    const remaining = deadline - Date.now();
    if (remaining < 6_000) break;

    if (await googleCalendarNeedsKeepalive(connection.id)) {
      try {
        await getValidGoogleAccessToken(connection, { force: true });
        totals.keptAlive += 1;
      } catch {
        totals.reauth += 1;
        continue;
      }
    }

    const outcome = await runGoogleCalendarSyncForConnection(connection, {
      mode: "reconcile_force_near",
      budgetMs: Math.min(remaining - 3_000, 15_000),
      maxItems: 200,
    });
    totals.connections += 1;
    if (outcome.ran) {
      totals.written += outcome.result.written;
      totals.removed += outcome.result.removed;
      totals.attention += outcome.result.attention;
    } else if (outcome.reason === "reauth_required") {
      totals.reauth += 1;
    }
  }
  return totals;
}
