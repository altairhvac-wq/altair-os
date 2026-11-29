import {
  buildJobCalendarEvents,
  type CalendarFeedJobRow,
  type CalendarFeedWindow,
} from "@/shared/lib/calendar/job-events";
import type { CalendarFeedScope } from "@/shared/types/calendar-feed";

/**
 * Jobs to Google Calendar events, for "Connect Google Calendar".
 *
 * The event is built by the calendar link's own builder
 * (buildJobCalendarEvents), so a job reads the same in both: kind of job,
 * customer and job number in the title; the service address as the place;
 * a Google Maps link, the status and a link back to the job in the
 * description; for All / One technician's jobs, the technician's name. No
 * price, note, job description, phone, email or photo: the row type has no
 * such field (shared/lib/calendar/job-events.ts).
 *
 * Pure: scripts/verify-google-calendar.mjs runs this exact code.
 */

/** A calendar row plus the one field the scope decision needs. */
export type GoogleCalendarJobRow = CalendarFeedJobRow & {
  readonly assigned_technician_id: string | null;
};

export type GoogleCalendarScopeFilter = {
  readonly scope: CalendarFeedScope;
  /** The connection's owner (for "mine"). */
  readonly ownerId: string;
  /** For "technician". */
  readonly technicianId: string | null;
};

/** Does this job belong on this person's calendar? The dispatch board's rule. */
export function jobBelongsToScope(row: Pick<GoogleCalendarJobRow, "assigned_technician_id">, filter: GoogleCalendarScopeFilter): boolean {
  switch (filter.scope) {
    case "all":
      return true;
    case "mine":
      return row.assigned_technician_id === filter.ownerId;
    case "technician":
      return filter.technicianId !== null && row.assigned_technician_id === filter.technicianId;
  }
}

/**
 * The event id Altair gives a job in a person's calendar. Google lets an app
 * pick the id (base32hex: a-v and 0-9, 5 to 1024 characters); a job id is
 * hex, so "altair" + its 32 hex digits always qualifies. The same job always
 * gets the same id, which is what makes a retry after a lost answer safe:
 * Google answers 409 instead of making a second event.
 */
export function googleEventIdForJob(jobId: string): string {
  const hex = jobId.toLowerCase().replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error("A job id must be a uuid.");
  return `altair${hex}`;
}

export const GOOGLE_EVENT_ID_PATTERN = /^[a-v0-9]{5,1024}$/;

/** The body Altair writes. Field order is fixed, so its hash is stable. */
export type GoogleEventBody = {
  readonly id: string;
  readonly status: "confirmed";
  readonly summary: string;
  readonly location: string;
  readonly description: string;
  readonly start: { readonly dateTime: string; readonly timeZone: string };
  readonly end: { readonly dateTime: string; readonly timeZone: string };
  readonly source: { readonly title: string; readonly url: string };
  readonly transparency: "opaque";
  readonly reminders: { readonly useDefault: true };
  readonly extendedProperties: { readonly private: { readonly altairJobId: string } };
};

export type GoogleEventOptions = {
  readonly window: CalendarFeedWindow;
  readonly jobUrl: (jobId: string) => string;
  readonly includeTechnician: boolean;
  /** The company's IANA time zone: how Google shows the time. */
  readonly timeZone: string;
};

/**
 * What a job should look like on this calendar: an event body, or null when
 * it does not belong there at all (cancelled, archived, trashed, not
 * scheduled in the window).
 */
export function buildGoogleEventForJob(row: GoogleCalendarJobRow, options: GoogleEventOptions): GoogleEventBody | null {
  const [event] = buildJobCalendarEvents([row], {
    window: options.window,
    jobUrl: options.jobUrl,
    includeTechnician: options.includeTechnician,
  });
  if (!event) return null;
  const url = event.url ?? options.jobUrl(row.id);
  return {
    id: googleEventIdForJob(row.id),
    status: "confirmed",
    summary: event.summary,
    location: event.location ?? "",
    description: [event.description ?? "", "", "Change jobs in Altair; this calendar follows."].join("\n").trim(),
    start: { dateTime: event.start.toISOString(), timeZone: options.timeZone },
    end: { dateTime: event.end.toISOString(), timeZone: options.timeZone },
    source: { title: "Open in Altair", url },
    transparency: "opaque",
    reminders: { useDefault: true },
    extendedProperties: { private: { altairJobId: row.id } },
  };
}

/**
 * True when a job left the calendar's window by moving into the past (more
 * than 30 days ago). Its event is left in the person's calendar as history
 * and Altair simply stops looking after it; a cancelled, archived, trashed or
 * reassigned job is taken out instead.
 */
export function jobIsPastWindow(row: Pick<CalendarFeedJobRow, "scheduled_at">, window: CalendarFeedWindow): boolean {
  const start = Date.parse(row.scheduled_at);
  return Number.isFinite(start) && start < window.start.getTime();
}

/** The text a hash is taken of: the body as written, nothing else. */
export function googleEventFingerprintSource(body: GoogleEventBody): string {
  return JSON.stringify(body);
}
