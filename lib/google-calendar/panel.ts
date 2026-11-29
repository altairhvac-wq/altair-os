import "server-only";

import { getGoogleCalendarConnection } from "@/lib/google-calendar/connection";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar/env";
import { getCalendarFeedScopeAccess } from "@/lib/database/access-control";
import { listTechnicians } from "@/lib/database/queries/technicians";
import type { ActiveCompanyContext } from "@/lib/database/types/core-tables";
import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  formatDateInTimeZone,
  formatTimeInTimeZone,
  isSameCalendarDayInTimeZone,
} from "@/shared/lib/datetime";
import {
  defaultCalendarFeedScope,
  hasAnyCalendarFeedScope,
  type CalendarFeedScope,
} from "@/shared/types/calendar-feed";
import {
  describeGoogleCalendarAttention,
  describeGoogleCalendarConnectionError,
  GOOGLE_CALENDAR_ATTENTION_LIMIT,
  googleCalendarNameFor,
  type GoogleCalendarAttentionItem,
  type GoogleCalendarPanelView,
} from "@/shared/types/google-calendar";

/**
 * The Google half of the calendar card, for the signed-in person: their own
 * connection only, read through the service role for context.company.id and
 * context.user.id, never for an id from the browser.
 */
export async function loadGoogleCalendarPanel(context: ActiveCompanyContext): Promise<GoogleCalendarPanelView> {
  if (!isGoogleCalendarConfigured()) return { kind: "hidden" };
  const access = getCalendarFeedScopeAccess(context);
  if (!hasAnyCalendarFeedScope(access)) return { kind: "hidden" };

  try {
    const [connection, roster] = await Promise.all([
      getGoogleCalendarConnection(context.company.id, context.user.id),
      access.technician ? listTechnicians(context.company.id, context) : Promise.resolve([]),
    ]);
    const technicians = roster.map((technician) => ({ id: technician.id, name: technician.name }));

    if (!connection || connection.status === "disconnected") {
      return {
        kind: "not_connected",
        access,
        technicians,
        defaultChoice: { scope: defaultCalendarFeedScope(access) ?? "all", technicianId: null },
      };
    }

    const db = createServiceRoleClient();
    const [waitingResult, attentionResult] = await Promise.all([
      db
        .from("google_calendar_sync_queue")
        .select("job_id", { count: "exact", head: true })
        .eq("company_id", context.company.id)
        .eq("connection_id", connection.id)
        .eq("state", "pending"),
      db
        .from("google_calendar_sync_queue")
        .select("job_id, last_error_code", { count: "exact" })
        .eq("company_id", context.company.id)
        .eq("connection_id", connection.id)
        .eq("state", "attention")
        .order("attention_at", { ascending: false })
        .limit(GOOGLE_CALENDAR_ATTENTION_LIMIT),
    ]);

    const attentionRows = (attentionResult.data ?? []) as { job_id: string; last_error_code: string | null }[];
    const attentionJobIds = attentionRows.map((row) => row.job_id);
    const labels = new Map<string, string>();
    if (attentionJobIds.length > 0) {
      const { data: jobs } = await db
        .from("jobs")
        .select("id, job_number, customers(name)")
        .eq("company_id", context.company.id)
        .in("id", attentionJobIds);
      for (const job of (jobs ?? []) as unknown as { id: string; job_number: string; customers: { name: string | null } | null }[]) {
        labels.set(job.id, [job.job_number, job.customers?.name].filter(Boolean).join(" · "));
      }
    }
    const attention: GoogleCalendarAttentionItem[] = attentionRows.map((row) => ({
      jobId: row.job_id,
      label: labels.get(row.job_id) || "A job that was deleted",
      reason: describeGoogleCalendarAttention(row.last_error_code),
    }));

    const timeZone = context.company.timezone;
    const now = new Date();
    const lastSyncedLabel = connection.last_synced_at
      ? isSameCalendarDayInTimeZone(connection.last_synced_at, now, timeZone)
        ? formatTimeInTimeZone(connection.last_synced_at, timeZone)
        : `${formatDateInTimeZone(connection.last_synced_at, timeZone, { month: "short", day: "numeric" })}, ${formatTimeInTimeZone(connection.last_synced_at, timeZone)}`
      : null;

    const scope = connection.scope as CalendarFeedScope;
    const technicianName =
      scope === "technician" ? (technicians.find((technician) => technician.id === connection.technician_id)?.name ?? null) : null;

    return {
      kind: "connected",
      status: connection.status,
      access,
      technicians,
      choice: { scope, technicianId: connection.technician_id },
      technicianName,
      calendarName: connection.calendar_name ?? googleCalendarNameFor(context.company.name),
      connectedEmail: connection.connected_email,
      lastSyncedLabel,
      waiting: waitingResult.count ?? 0,
      attention,
      attentionMore: Math.max(0, (attentionResult.count ?? attention.length) - attention.length),
      connectionError: describeGoogleCalendarConnectionError(connection.last_error_code),
      // Said for a week after it happened, then it is old news.
      calendarRecreated:
        Boolean(connection.calendar_recreated_at) &&
        now.getTime() - Date.parse(connection.calendar_recreated_at!) < 7 * 86_400_000,
    };
  } catch {
    return { kind: "error" };
  }
}
