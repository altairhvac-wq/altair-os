import type { IcsEvent } from "@/shared/lib/calendar/ics";
import {
  CALENDAR_FEED_DEFAULT_DURATION_MINUTES,
  CALENDAR_FEED_FUTURE_DAYS,
  CALENDAR_FEED_PAST_DAYS,
} from "@/shared/types/calendar-feed";
import { formatJobStatus, type JobStatus } from "@/shared/types/job";

/**
 * Jobs to calendar events, for the private calendar link.
 *
 * ============ WHAT AN EVENT CARRIES (owner-approved 2026-11-28) ============
 * The kind of job and its number, the customer's name, the service address
 * (as the event's location, plus a Google Maps link), the scheduled time and
 * a link that opens the job in Altair. For a link that shows other people's
 * jobs, the technician's name.
 *
 * NOT carried, on purpose: prices, notes, phone numbers, emails, photos. The
 * row type below has no such field, so they cannot be added by accident; the
 * query in lib/calendar/feeds.ts does not select them either.
 *
 * ============ THE TIME ============
 * Start is jobs.scheduled_at, the field the dispatch board and the schedule
 * place a job by. Jobs store no end time; a dispatch assignment may
 * (dispatch_assignments.scheduled_end, null for nearly every live one). When
 * it is set and after the start, it is the end; otherwise one hour.
 *
 * Pure: scripts/verify-calendar-feed.mjs runs this exact code.
 */

export type CalendarFeedJobRow = {
  readonly id: string;
  readonly job_number: string;
  readonly job_type: string;
  readonly scheduled_at: string;
  readonly status: JobStatus;
  readonly service_address: string;
  readonly city: string;
  readonly state: string;
  readonly postal_code: string;
  readonly archived_at: string | null;
  readonly deleted_at: string | null;
  readonly updated_at: string | null;
  readonly customers: { readonly name: string | null } | null;
  readonly assigned_technician: { readonly full_name: string | null } | null;
  readonly dispatch_assignments:
    | readonly {
        readonly scheduled_end: string | null;
        readonly status: string;
      }[]
    | null;
};

export type CalendarFeedWindow = { readonly start: Date; readonly end: Date };

const DAY_MS = 24 * 60 * 60 * 1000;
/** A dispatch end more than this far after the start is treated as a typo. */
const MAX_EVENT_MS = 24 * 60 * 60 * 1000;

export function calendarFeedWindow(now: Date): CalendarFeedWindow {
  return {
    start: new Date(now.getTime() - CALENDAR_FEED_PAST_DAYS * DAY_MS),
    end: new Date(now.getTime() + CALENDAR_FEED_FUTURE_DAYS * DAY_MS),
  };
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function formatServiceAddress(row: Pick<CalendarFeedJobRow, "service_address" | "city" | "state" | "postal_code">): string {
  const street = clean(row.service_address);
  const stateZip = [clean(row.state), clean(row.postal_code)].filter(Boolean).join(" ");
  return [street, clean(row.city), stateZip].filter(Boolean).join(", ");
}

export function googleMapsSearchUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function resolveEnd(row: CalendarFeedJobRow, start: Date): Date {
  const assignments = row.dispatch_assignments ?? [];
  const preferred =
    assignments.find((assignment) => assignment.status === "active") ??
    assignments.find((assignment) => assignment.status === "completed");
  const end = parseDate(preferred?.scheduled_end);
  if (end && end.getTime() > start.getTime() && end.getTime() - start.getTime() <= MAX_EVENT_MS) {
    return end;
  }
  return new Date(start.getTime() + CALENDAR_FEED_DEFAULT_DURATION_MINUTES * 60 * 1000);
}

/** True when a job belongs on a calendar link at all. */
export function isCalendarFeedJob(row: CalendarFeedJobRow, window: CalendarFeedWindow): boolean {
  if (row.status === "cancelled") return false;
  if (row.archived_at || row.deleted_at) return false;
  const start = parseDate(row.scheduled_at);
  if (!start) return false;
  return start.getTime() >= window.start.getTime() && start.getTime() < window.end.getTime();
}

export type BuildJobEventsOptions = {
  readonly window: CalendarFeedWindow;
  /** Absolute address that opens this job in Altair for the link's owner. */
  readonly jobUrl: (jobId: string) => string;
  /** Name the technician on each event (links that show other people's jobs). */
  readonly includeTechnician: boolean;
};

export function buildJobCalendarEvents(
  rows: readonly CalendarFeedJobRow[],
  options: BuildJobEventsOptions,
): IcsEvent[] {
  const events: IcsEvent[] = [];

  for (const row of rows) {
    if (!isCalendarFeedJob(row, options.window)) continue;
    const start = parseDate(row.scheduled_at) as Date;
    const end = resolveEnd(row, start);

    const jobType = clean(row.job_type) || "Job";
    const customer = clean(row.customers?.name) || "Customer";
    const jobNumber = clean(row.job_number);
    const address = formatServiceAddress(row);
    const url = options.jobUrl(row.id);

    const description: string[] = [];
    if (jobNumber) description.push(`Job number: ${jobNumber}`);
    description.push(`Customer: ${customer}`);
    if (options.includeTechnician) {
      const technician = clean(row.assigned_technician?.full_name);
      description.push(technician ? `Technician: ${technician}` : "Technician: not assigned yet");
    }
    description.push(`Status: ${formatJobStatus(row.status)}`);
    if (address) description.push(`Directions: ${googleMapsSearchUrl(address)}`);
    description.push(`Open in Altair: ${url}`);

    events.push({
      uid: `job-${row.id}@altair-op.com`,
      start,
      end,
      summary: [jobType, customer, jobNumber].filter(Boolean).join(" · "),
      location: address || null,
      description: description.join("\n"),
      url,
      lastModified: parseDate(row.updated_at),
    });
  }

  events.sort((left, right) => left.start.getTime() - right.start.getTime());
  return events;
}
