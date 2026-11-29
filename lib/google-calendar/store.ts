import "server-only";

import type { CandidateJob, EventLink, GoogleCalendarSyncStore, QueueItem } from "@/lib/google-calendar/engine";
import { markGoogleCalendarReauthRequired } from "@/lib/google-calendar/connection";
import type { ConnectionStateStore } from "@/lib/google-calendar/sync";
import { selectInChunks } from "@/lib/database/queries/chunked-in";
import { createServiceRoleClient } from "@/lib/supabase/service";
import type { GoogleCalendarJobRow, GoogleCalendarScopeFilter } from "@/shared/lib/calendar/google-events";
import type { CalendarFeedWindow } from "@/shared/lib/calendar/job-events";
import type { GoogleCalendarAttentionCode, GoogleCalendarConnectionError } from "@/shared/types/google-calendar";

/**
 * The sender's store on Supabase: the queue, which job is which event, and
 * the jobs themselves. Service role; every query is pinned to the
 * connection's company and, for the three Google tables, to the connection.
 *
 * The jobs query selects the calendar link's columns (lib/calendar/feeds.ts)
 * plus assigned_technician_id: no price, note, description, phone, email or
 * photo column.
 */

const JOB_COLUMNS = `
  id, job_number, job_type, scheduled_at, status,
  service_address, city, state, postal_code,
  archived_at, deleted_at, updated_at, assigned_technician_id,
  customers(name),
  assigned_technician:profiles!jobs_assigned_technician_id_fkey(full_name),
  dispatch_assignments(scheduled_end, status)
`;

/** The most jobs one calendar is filled with; the calendar link's limit. */
const MAX_CANDIDATES = 3000;
const MAX_LINKS = 5000;
const PAGE = 1000;
const INSERT_BATCH = 500;

function fail(what: string, code: string | undefined, companyId: string): never {
  console.error("[google-calendar] store failed:", { what, companyId, code });
  throw new Error("google_calendar_store_failed");
}

export class SupabaseGoogleCalendarStore implements GoogleCalendarSyncStore, ConnectionStateStore {
  private readonly companyId: string;
  private readonly connectionId: string;

  constructor(input: { companyId: string; connectionId: string }) {
    this.companyId = input.companyId;
    this.connectionId = input.connectionId;
  }

  private db() {
    return createServiceRoleClient();
  }

  /* ------------------------------------------------------------ queue */

  async listDue(limit: number, now: Date): Promise<QueueItem[]> {
    const { data, error } = await this.db()
      .from("google_calendar_sync_queue")
      .select("job_id, force, attempts, queued_at")
      .eq("company_id", this.companyId)
      .eq("connection_id", this.connectionId)
      .eq("state", "pending")
      .lte("next_attempt_at", now.toISOString())
      .order("next_attempt_at", { ascending: true })
      .order("queued_at", { ascending: true })
      .limit(limit);
    if (error) fail("list_due", error.code, this.companyId);
    return (data ?? []).map((row) => ({
      jobId: row.job_id,
      force: row.force,
      attempts: row.attempts,
      queuedAt: row.queued_at,
    }));
  }

  async finish(item: QueueItem): Promise<void> {
    const { error } = await this.db()
      .from("google_calendar_sync_queue")
      .delete()
      .eq("company_id", this.companyId)
      .eq("connection_id", this.connectionId)
      .eq("job_id", item.jobId)
      .eq("queued_at", item.queuedAt);
    if (error) fail("finish", error.code, this.companyId);
  }

  async retryLater(item: QueueItem, nextAttemptAt: Date): Promise<void> {
    await this.db()
      .from("google_calendar_sync_queue")
      .update({ attempts: item.attempts + 1, next_attempt_at: nextAttemptAt.toISOString(), last_error_code: "unavailable" })
      .eq("company_id", this.companyId)
      .eq("connection_id", this.connectionId)
      .eq("job_id", item.jobId)
      .eq("queued_at", item.queuedAt);
  }

  async holdForAttention(item: QueueItem, code: GoogleCalendarAttentionCode): Promise<void> {
    await this.db()
      .from("google_calendar_sync_queue")
      .update({
        state: "attention",
        attempts: item.attempts + 1,
        last_error_code: code,
        attention_at: new Date().toISOString(),
      })
      .eq("company_id", this.companyId)
      .eq("connection_id", this.connectionId)
      .eq("job_id", item.jobId)
      .eq("queued_at", item.queuedAt);
  }

  async postpone(items: readonly QueueItem[], nextAttemptAt: Date): Promise<void> {
    await selectInChunks(
      items.map((item) => item.jobId),
      (chunk) =>
        this.db()
          .from("google_calendar_sync_queue")
          .update({ next_attempt_at: nextAttemptAt.toISOString() })
          .eq("company_id", this.companyId)
          .eq("connection_id", this.connectionId)
          .eq("state", "pending")
          .in("job_id", chunk)
          .select("job_id"),
    );
  }

  async enqueue(jobIds: readonly string[], forceJobIds: ReadonlySet<string>): Promise<number> {
    const client = this.db();
    const nowIso = new Date().toISOString();
    for (let index = 0; index < jobIds.length; index += INSERT_BATCH) {
      const rows = jobIds.slice(index, index + INSERT_BATCH).map((jobId) => ({
        connection_id: this.connectionId,
        company_id: this.companyId,
        job_id: jobId,
        force: forceJobIds.has(jobId),
        queued_at: nowIso,
        next_attempt_at: nowIso,
      }));
      // New rows only: a job already waiting keeps its place, and one on the
      // Needs attention list stays there until it changes or Try again.
      const { error } = await client
        .from("google_calendar_sync_queue")
        .upsert(rows, { onConflict: "connection_id,job_id", ignoreDuplicates: true });
      if (error) fail("enqueue", error.code, this.companyId);
    }
    if (forceJobIds.size > 0) {
      const { error } = await selectInChunks([...forceJobIds], (chunk) =>
        client
          .from("google_calendar_sync_queue")
          .update({ force: true })
          .eq("company_id", this.companyId)
          .eq("connection_id", this.connectionId)
          .eq("state", "pending")
          .in("job_id", chunk)
          .select("job_id"),
      );
      if (error) fail("enqueue_force", error.code, this.companyId);
    }
    return jobIds.length;
  }

  /* ------------------------------------------------------------ jobs */

  async loadJobs(jobIds: readonly string[]): Promise<GoogleCalendarJobRow[]> {
    const { data, error } = await selectInChunks([...jobIds], (chunk) =>
      this.db().from("jobs").select(JOB_COLUMNS).eq("company_id", this.companyId).in("id", chunk),
    );
    if (error) fail("load_jobs", error.code, this.companyId);
    return data as unknown as GoogleCalendarJobRow[];
  }

  async listCandidateJobs(window: CalendarFeedWindow, filter: GoogleCalendarScopeFilter): Promise<CandidateJob[]> {
    const assignee = filter.scope === "mine" ? filter.ownerId : filter.scope === "technician" ? filter.technicianId : null;
    if (filter.scope !== "all" && !assignee) return [];
    const out: CandidateJob[] = [];
    for (let from = 0; from < MAX_CANDIDATES; from += PAGE) {
      let query = this.db()
        .from("jobs")
        .select("id, scheduled_at")
        .eq("company_id", this.companyId)
        .neq("status", "cancelled")
        .is("archived_at", null)
        .is("deleted_at", null)
        .gte("scheduled_at", window.start.toISOString())
        .lt("scheduled_at", window.end.toISOString());
      if (assignee) query = query.eq("assigned_technician_id", assignee);
      const { data, error } = await query
        .order("scheduled_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, Math.min(from + PAGE, MAX_CANDIDATES) - 1);
      if (error) fail("candidates", error.code, this.companyId);
      const page = (data ?? []) as { id: string; scheduled_at: string }[];
      out.push(...page.map((row) => ({ id: row.id, scheduledAt: row.scheduled_at })));
      if (page.length < PAGE) break;
    }
    return out;
  }

  /* ------------------------------------------------------------ links */

  async loadLinks(jobIds: readonly string[]): Promise<Map<string, EventLink>> {
    const { data, error } = await selectInChunks([...jobIds], (chunk) =>
      this.db()
        .from("google_calendar_events")
        .select("job_id, google_event_id, content_hash")
        .eq("company_id", this.companyId)
        .eq("connection_id", this.connectionId)
        .in("job_id", chunk),
    );
    if (error) fail("load_links", error.code, this.companyId);
    return new Map(
      (data as { job_id: string; google_event_id: string; content_hash: string }[]).map((row) => [
        row.job_id,
        { jobId: row.job_id, googleEventId: row.google_event_id, contentHash: row.content_hash },
      ]),
    );
  }

  async listLinkedJobIds(): Promise<string[]> {
    const out: string[] = [];
    for (let from = 0; from < MAX_LINKS; from += PAGE) {
      const { data, error } = await this.db()
        .from("google_calendar_events")
        .select("job_id")
        .eq("company_id", this.companyId)
        .eq("connection_id", this.connectionId)
        .order("job_id", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) fail("linked", error.code, this.companyId);
      const page = (data ?? []) as { job_id: string }[];
      out.push(...page.map((row) => row.job_id));
      if (page.length < PAGE) break;
    }
    return out;
  }

  async saveLink(link: EventLink): Promise<void> {
    const { error } = await this.db()
      .from("google_calendar_events")
      .upsert(
        {
          connection_id: this.connectionId,
          company_id: this.companyId,
          job_id: link.jobId,
          google_event_id: link.googleEventId,
          content_hash: link.contentHash,
          sent_at: new Date().toISOString(),
        },
        { onConflict: "connection_id,job_id" },
      );
    if (error) fail("save_link", error.code, this.companyId);
  }

  async removeLink(jobId: string): Promise<void> {
    const { error } = await this.db()
      .from("google_calendar_events")
      .delete()
      .eq("company_id", this.companyId)
      .eq("connection_id", this.connectionId)
      .eq("job_id", jobId);
    if (error) fail("remove_link", error.code, this.companyId);
  }

  async replaceCalendar(newCalendarId: string): Promise<void> {
    const client = this.db();
    const { error } = await client
      .from("google_calendar_connections")
      .update({ google_calendar_id: newCalendarId, calendar_recreated_at: new Date().toISOString() })
      .eq("company_id", this.companyId)
      .eq("id", this.connectionId);
    if (error) fail("replace_calendar", error.code, this.companyId);
    const { error: linksError } = await client
      .from("google_calendar_events")
      .delete()
      .eq("company_id", this.companyId)
      .eq("connection_id", this.connectionId);
    if (linksError) fail("replace_calendar_links", linksError.code, this.companyId);
  }

  /* ------------------------------------------------------------ the connection row */

  async saveCalendar(input: { calendarId: string; calendarName: string; ownerEmail: string | null; recreated: boolean }): Promise<void> {
    const { error } = await this.db()
      .from("google_calendar_connections")
      .update({
        status: "active",
        google_calendar_id: input.calendarId,
        calendar_name: input.calendarName,
        ...(input.ownerEmail ? { connected_email: input.ownerEmail.slice(0, 320) } : {}),
        ...(input.recreated ? { calendar_recreated_at: new Date().toISOString() } : { calendar_recreated_at: null }),
        last_error_code: null,
        last_error_at: null,
      })
      .eq("company_id", this.companyId)
      .eq("id", this.connectionId)
      .in("status", ["setup", "active"]);
    if (error) fail("save_calendar", error.code, this.companyId);
  }

  async setError(code: GoogleCalendarConnectionError | null): Promise<void> {
    await this.db()
      .from("google_calendar_connections")
      .update({ last_error_code: code, last_error_at: code ? new Date().toISOString() : null })
      .eq("company_id", this.companyId)
      .eq("id", this.connectionId);
  }

  async markSynced(at: Date): Promise<void> {
    await this.db()
      .from("google_calendar_connections")
      .update({ last_synced_at: at.toISOString() })
      .eq("company_id", this.companyId)
      .eq("id", this.connectionId);
  }

  async markReauthRequired(): Promise<void> {
    await markGoogleCalendarReauthRequired(this.connectionId);
  }
}
