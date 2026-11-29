import "server-only";

import { createHash } from "node:crypto";
import type { GoogleCalendarApi } from "@/lib/google-calendar/api";
import { GoogleCalendarError, isGoogleCalendarError } from "@/lib/google-calendar/errors";
import {
  buildGoogleEventForJob,
  googleEventFingerprintSource,
  googleEventIdForJob,
  jobBelongsToScope,
  jobIsPastWindow,
  type GoogleCalendarJobRow,
  type GoogleCalendarScopeFilter,
  type GoogleEventBody,
} from "@/shared/lib/calendar/google-events";
import type { CalendarFeedWindow } from "@/shared/lib/calendar/job-events";
import type { GoogleCalendarAttentionCode } from "@/shared/types/google-calendar";

/**
 * The Google Calendar sender: makes one person's Altair jobs calendar match
 * Altair, one queued job at a time. No database or HTTP code of its own: the
 * store and the API are handed in, so scripts/verify-google-calendar.mjs runs
 * this exact engine against an in-memory store and the practice Google.
 *
 * ============================== FOR EACH QUEUED JOB ==============================
 *   should it be on this calendar?  (in the person's choice, not cancelled,
 *                                    archived or trashed, scheduled from 30
 *                                    days ago to 180 days ahead)
 *     yes, and Altair wrote it before with the same content  -> nothing
 *     yes, otherwise                 -> write it (PATCH the event Altair
 *                                       made, or INSERT it with Altair's own
 *                                       id; a 409 means it is already there
 *                                       and is patched instead)
 *     no, and Altair wrote it before -> DELETE it (already gone is fine)
 *                                       except a job that only slipped more
 *                                       than 30 days into the past: its event
 *                                       stays as history, Altair forgets it
 *     no, never written              -> nothing
 *
 * "force" (the daily check, Sync now) writes even when the content is the
 * same, which is how an event somebody changed or deleted in Google is put
 * back: Altair never reads events back.
 *
 * ============================== WHEN GOOGLE SAYS NO ==============================
 *   401 twice / invalid_grant   stop; the run marks "connect again"
 *   rate limit (after waiting)  stop; this job and the rest wait two minutes
 *   400                         this job goes on the Needs attention list
 *   403 (not a rate limit)      the same
 *   500s / network              this job waits and is tried again later
 *                               (1, 2, 4, 8 minutes); after five tries it goes
 *                               on the list. Three in a row stop the run.
 *   insert says 404             the calendar is gone (the person deleted it
 *                               in Google): confirmed with a calendar read,
 *                               then a new calendar is made ONCE per run,
 *                               every job is queued again, and the card says
 *                               what happened.
 */

export type EngineConnection = {
  readonly id: string;
  readonly companyId: string;
  readonly userId: string;
  calendarId: string;
  readonly calendarName: string;
  readonly timeZone: string;
};

export type QueueItem = {
  readonly jobId: string;
  readonly force: boolean;
  readonly attempts: number;
  /** As read; the store takes the row out only if it is still this. */
  readonly queuedAt: string;
};

export type EventLink = {
  readonly jobId: string;
  readonly googleEventId: string;
  readonly contentHash: string;
};

export type CandidateJob = { readonly id: string; readonly scheduledAt: string };

export interface GoogleCalendarSyncStore {
  listDue(limit: number, now: Date): Promise<QueueItem[]>;
  /** The company's jobs with these ids (missing ids were deleted for good). */
  loadJobs(jobIds: readonly string[]): Promise<GoogleCalendarJobRow[]>;
  loadLinks(jobIds: readonly string[]): Promise<Map<string, EventLink>>;
  saveLink(link: EventLink): Promise<void>;
  removeLink(jobId: string): Promise<void>;
  /** Done: the row goes, unless the job changed again while it was written. */
  finish(item: QueueItem): Promise<void>;
  retryLater(item: QueueItem, nextAttemptAt: Date): Promise<void>;
  holdForAttention(item: QueueItem, code: GoogleCalendarAttentionCode): Promise<void>;
  /** A rate limit: wait, without counting a try. */
  postpone(items: readonly QueueItem[], nextAttemptAt: Date): Promise<void>;
  /** The person deleted the calendar: store the new one and forget every link. */
  replaceCalendar(newCalendarId: string): Promise<void>;
  /** Jobs that may belong on this calendar, in the window, by the choice. */
  listCandidateJobs(window: CalendarFeedWindow, filter: GoogleCalendarScopeFilter): Promise<CandidateJob[]>;
  listLinkedJobIds(): Promise<string[]>;
  /** Queue these (new rows only; a job on the attention list stays there). Returns how many. */
  enqueue(jobIds: readonly string[], forceJobIds: ReadonlySet<string>): Promise<number>;
}

export type EngineOptions = {
  readonly store: GoogleCalendarSyncStore;
  readonly api: GoogleCalendarApi;
  readonly connection: EngineConnection;
  /** Null when the person may no longer show these jobs: everything Altair wrote comes out. */
  readonly filter: GoogleCalendarScopeFilter | null;
  readonly window: CalendarFeedWindow;
  readonly jobUrl: (jobId: string) => string;
  readonly deadline: Date;
  readonly maxItems: number;
  readonly now?: () => Date;
};

export type EngineStop = "deadline" | "rate_limit" | "auth" | "server" | "calendar_gone";

export type EngineResult = {
  written: number;
  removed: number;
  unchanged: number;
  forgotten: number;
  attention: number;
  deferred: number;
  calendarRecreated: boolean;
  stoppedBecause: EngineStop | null;
};

const PAGE_SIZE = 50;
const MAX_ATTEMPTS = 5;
const RATE_LIMIT_WAIT_MS = 2 * 60_000;
const SERVER_FAILURES_TO_STOP = 3;

export function contentHash(body: GoogleEventBody): string {
  return createHash("sha256").update(googleEventFingerprintSource(body), "utf8").digest("hex");
}

function retryDelayMs(attempts: number): number {
  return Math.min(60, 2 ** Math.max(0, attempts)) * 60_000;
}

class CalendarGoneSignal extends Error {
  constructor() {
    super("calendar_gone");
  }
}

async function writeEvent(
  api: GoogleCalendarApi,
  calendarId: string,
  eventId: string,
  body: GoogleEventBody,
  linked: boolean,
): Promise<void> {
  const payload = body.id === eventId ? body : { ...body, id: eventId };
  if (linked) {
    try {
      await api.patchEvent(calendarId, eventId, payload);
      return;
    } catch (error) {
      if (!isGoogleCalendarError(error) || (error.kind !== "not_found" && error.kind !== "gone")) throw error;
      // Gone from Google for good: make it again below.
    }
  }
  try {
    await api.insertEvent(calendarId, payload);
  } catch (error) {
    if (isGoogleCalendarError(error) && error.kind === "conflict") {
      // Already there: an earlier try that lost its answer, or one the
      // person deleted in Google (Google keeps the id). Write over it.
      await api.patchEvent(calendarId, eventId, payload);
      return;
    }
    if (isGoogleCalendarError(error) && (error.kind === "not_found" || error.kind === "gone")) {
      throw new CalendarGoneSignal();
    }
    throw error;
  }
}

/**
 * Queue every job that should be on the calendar, and every job Altair
 * wrote before (so ones that no longer belong come out). Jobs from yesterday
 * to two weeks ahead are queued with force when `forceNearTerm` is set.
 */
export async function enqueueReconcile(options: {
  store: GoogleCalendarSyncStore;
  filter: GoogleCalendarScopeFilter | null;
  window: CalendarFeedWindow;
  now: Date;
  forceNearTerm: boolean;
  /** Force every job in the window ("Sync now"). */
  forceAll?: boolean;
}): Promise<number> {
  const candidates = options.filter ? await options.store.listCandidateJobs(options.window, options.filter) : [];
  const linked = await options.store.listLinkedJobIds();
  const ids = new Set<string>([...candidates.map((job) => job.id), ...linked]);
  const force = new Set<string>();
  const nearStart = options.now.getTime() - 24 * 60 * 60_000;
  const nearEnd = options.now.getTime() + 14 * 24 * 60 * 60_000;
  for (const job of candidates) {
    const at = Date.parse(job.scheduledAt);
    if (options.forceAll || (options.forceNearTerm && at >= nearStart && at < nearEnd)) force.add(job.id);
  }
  if (ids.size === 0) return 0;
  return options.store.enqueue([...ids], force);
}

export async function runGoogleCalendarQueue(options: EngineOptions): Promise<EngineResult> {
  const { store, api, connection, filter, window } = options;
  const now = options.now ?? (() => new Date());
  const result: EngineResult = {
    written: 0,
    removed: 0,
    unchanged: 0,
    forgotten: 0,
    attention: 0,
    deferred: 0,
    calendarRecreated: false,
    stoppedBecause: null,
  };
  let processed = 0;
  let serverFailuresInARow = 0;

  pages: while (processed < options.maxItems) {
    if (now().getTime() >= options.deadline.getTime()) {
      result.stoppedBecause = "deadline";
      break;
    }
    const items = await store.listDue(Math.min(PAGE_SIZE, options.maxItems - processed), now());
    if (items.length === 0) break;

    const ids = items.map((item) => item.jobId);
    const [jobs, links] = await Promise.all([store.loadJobs(ids), store.loadLinks(ids)]);
    const jobsById = new Map(jobs.map((job) => [job.id, job]));
    let linksById = links;

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]!;
      if (now().getTime() >= options.deadline.getTime()) {
        result.stoppedBecause = "deadline";
        break pages;
      }
      processed += 1;

      const job = jobsById.get(item.jobId) ?? null;
      const inScope = Boolean(job && filter && jobBelongsToScope(job, filter));
      const body =
        job && inScope
          ? buildGoogleEventForJob(job, {
              window,
              jobUrl: options.jobUrl,
              includeTechnician: filter!.scope !== "mine",
              timeZone: connection.timeZone,
            })
          : null;
      const link = linksById.get(item.jobId) ?? null;

      try {
        if (!body) {
          if (link) {
            const onlyAged =
              job !== null &&
              inScope &&
              job.status !== "cancelled" &&
              !job.archived_at &&
              !job.deleted_at &&
              jobIsPastWindow(job, window);
            if (onlyAged) {
              await store.removeLink(item.jobId);
              result.forgotten += 1;
            } else {
              await api.deleteEvent(connection.calendarId, link.googleEventId);
              await store.removeLink(item.jobId);
              result.removed += 1;
            }
          }
          await store.finish(item);
          serverFailuresInARow = 0;
          continue;
        }

        const hash = contentHash(body);
        if (link && link.contentHash === hash && !item.force) {
          result.unchanged += 1;
          await store.finish(item);
          serverFailuresInARow = 0;
          continue;
        }

        const eventId = link?.googleEventId ?? googleEventIdForJob(item.jobId);
        try {
          await writeEvent(api, connection.calendarId, eventId, body, Boolean(link));
        } catch (error) {
          if (!(error instanceof CalendarGoneSignal)) throw error;
          if (result.calendarRecreated) {
            result.stoppedBecause = "calendar_gone";
            break pages;
          }
          // Is it really gone, or did one event go missing?
          const stillThere = await api.getCalendar(connection.calendarId);
          if (stillThere) throw new GoogleCalendarError({ kind: "rejected", status: 404 });
          const replacement = await api.insertCalendar({
            summary: connection.calendarName,
            description: "Jobs from Altair. Change jobs in Altair; this calendar follows.",
            timeZone: connection.timeZone,
          });
          await store.replaceCalendar(replacement.id);
          connection.calendarId = replacement.id;
          result.calendarRecreated = true;
          linksById = new Map();
          await enqueueReconcile({ store, filter, window, now: now(), forceNearTerm: false });
          await writeEvent(api, connection.calendarId, googleEventIdForJob(item.jobId), body, false);
        }
        await store.saveLink({
          jobId: item.jobId,
          googleEventId: link && !result.calendarRecreated ? link.googleEventId : googleEventIdForJob(item.jobId),
          contentHash: hash,
        });
        await store.finish(item);
        result.written += 1;
        serverFailuresInARow = 0;
      } catch (error) {
        const kind = isGoogleCalendarError(error) ? error.kind : "server";
        if (kind === "auth") {
          result.stoppedBecause = "auth";
          break pages;
        }
        if (kind === "rate_limit") {
          const rest = items.slice(index);
          await store.postpone(rest, new Date(now().getTime() + RATE_LIMIT_WAIT_MS));
          result.deferred += rest.length;
          result.stoppedBecause = "rate_limit";
          break pages;
        }
        if (kind === "rejected" || kind === "forbidden" || kind === "conflict") {
          await store.holdForAttention(item, kind === "forbidden" ? "forbidden" : "rejected");
          result.attention += 1;
          serverFailuresInARow = 0;
          continue;
        }
        // server, network, a stray 404/410: try this one again later.
        if (item.attempts + 1 >= MAX_ATTEMPTS) {
          await store.holdForAttention(item, "unavailable");
          result.attention += 1;
        } else {
          await store.retryLater(item, new Date(now().getTime() + retryDelayMs(item.attempts)));
          result.deferred += 1;
        }
        serverFailuresInARow += 1;
        if (serverFailuresInARow >= SERVER_FAILURES_TO_STOP) {
          result.stoppedBecause = "server";
          break pages;
        }
      }
    }
  }

  if (!result.stoppedBecause && processed >= options.maxItems) result.stoppedBecause = "deadline";
  return result;
}
