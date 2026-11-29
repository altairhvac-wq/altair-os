import "server-only";

import { GOOGLE_CALENDAR_API_BASE } from "@/lib/google-calendar/env-constants";
import {
  classifyGoogleFailure,
  GoogleCalendarError,
  isRetryableRateLimit,
} from "@/lib/google-calendar/errors";
import type { GoogleEventBody } from "@/shared/lib/calendar/google-events";

/**
 * The Google Calendar API, the few calls Altair makes, over plain fetch.
 *
 * Only calendars Altair made can be reached: the permission Altair holds
 * (calendar.app.created) gives no access to any other calendar, and every
 * call here names the connection's own calendar id.
 *
 * ============================== RETRIES ==============================
 *   - 401: the access token is asked for again, forced fresh, once. A
 *     second 401 is "auth" (connect again).
 *   - 403 rateLimitExceeded / userRateLimitExceeded, and 429: wait and try
 *     again, 1 s, 2 s, 4 s (plus a little jitter), then give up with
 *     "rate_limit" so the sender stops for now and leaves the rest queued.
 *     dailyLimitExceeded is not retried.
 *   - 500 / 502 / 503 / 504 and network failures: once more after a second.
 *
 * Nothing thrown here carries a token or Google's words.
 *
 * `fetch` is injectable: lib/google-calendar/transport.ts hands in the
 * practice Google on a developer machine, and the verifier does the same.
 */

export type GoogleFetch = (url: string, init: RequestInit) => Promise<Response>;

export type AccessTokenProvider = (options?: { force?: boolean }) => Promise<string>;

export interface GoogleCalendarApi {
  /** Makes a calendar; returns its id and, when Google says, the account it is in. */
  insertCalendar(input: { summary: string; description: string; timeZone: string }): Promise<{ id: string; ownerEmail: string | null }>;
  /** The calendar, or null when it is gone (404 / 410). */
  getCalendar(calendarId: string): Promise<{ id: string } | null>;
  /** Deletes a calendar Altair made. Already gone counts as done. */
  deleteCalendar(calendarId: string): Promise<void>;
  insertEvent(calendarId: string, body: GoogleEventBody): Promise<void>;
  /** Writes the whole body over an existing event (and brings back one deleted in Google). */
  patchEvent(calendarId: string, eventId: string, body: GoogleEventBody): Promise<void>;
  /** Takes an event out. Already gone counts as done. */
  deleteEvent(calendarId: string, eventId: string): Promise<"deleted" | "already_gone">;
  /** The address of the calendar's owner, from its sharing rules; null when Google will not say. */
  readOwnerEmail(calendarId: string): Promise<string | null>;
}

const REQUEST_TIMEOUT_MS = 15_000;
const RATE_LIMIT_DELAYS_MS = [1_000, 2_000, 4_000];
const SERVER_RETRY_DELAY_MS = 1_000;

export type HttpGoogleCalendarApiOptions = {
  readonly getAccessToken: AccessTokenProvider;
  readonly fetch?: GoogleFetch;
  /** For the verifier: no real waiting. */
  readonly sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function calendarPath(calendarId: string): string {
  return `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}`;
}

export class HttpGoogleCalendarApi implements GoogleCalendarApi {
  private readonly getAccessToken: AccessTokenProvider;
  private readonly fetchImpl: GoogleFetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: HttpGoogleCalendarApiOptions) {
    this.getAccessToken = options.getAccessToken;
    this.fetchImpl = options.fetch ?? ((url, init) => fetch(url, init));
    this.sleep = options.sleep ?? defaultSleep;
  }

  private async send(method: string, url: string, body?: unknown): Promise<{ status: number; json: unknown }> {
    let token = await this.getAccessToken();
    let refreshed = false;
    let rateLimitTries = 0;
    let serverTries = 0;

    for (;;) {
      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          cache: "no-store",
        });
      } catch {
        if (serverTries < 1) {
          serverTries += 1;
          await this.sleep(SERVER_RETRY_DELAY_MS);
          continue;
        }
        throw new GoogleCalendarError({ kind: "network" });
      }

      const text = response.status === 204 ? "" : await response.text().catch(() => "");
      let json: unknown = null;
      if (text) {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }
      if (response.ok) return { status: response.status, json };

      const failure = classifyGoogleFailure(response.status, json);
      if (failure.kind === "auth" && response.status === 401 && !refreshed) {
        refreshed = true;
        token = await this.getAccessToken({ force: true });
        continue;
      }
      if (isRetryableRateLimit(failure) && rateLimitTries < RATE_LIMIT_DELAYS_MS.length) {
        const delay = RATE_LIMIT_DELAYS_MS[rateLimitTries]!;
        rateLimitTries += 1;
        await this.sleep(delay + Math.floor(Math.random() * 250));
        continue;
      }
      if (failure.kind === "server" && serverTries < 1) {
        serverTries += 1;
        await this.sleep(SERVER_RETRY_DELAY_MS);
        continue;
      }
      throw failure;
    }
  }

  async insertCalendar(input: { summary: string; description: string; timeZone: string }) {
    const { json } = await this.send("POST", `${GOOGLE_CALENDAR_API_BASE}/calendars`, input);
    const id = (json as { id?: unknown } | null)?.id;
    if (typeof id !== "string" || !id) throw new GoogleCalendarError({ kind: "server" });
    const owner = (json as { dataOwner?: unknown } | null)?.dataOwner;
    return { id, ownerEmail: typeof owner === "string" && owner.includes("@") ? owner : null };
  }

  async getCalendar(calendarId: string) {
    try {
      const { json } = await this.send("GET", calendarPath(calendarId));
      const id = (json as { id?: unknown } | null)?.id;
      return typeof id === "string" ? { id } : { id: calendarId };
    } catch (error) {
      if (error instanceof GoogleCalendarError && (error.kind === "not_found" || error.kind === "gone")) return null;
      throw error;
    }
  }

  async deleteCalendar(calendarId: string) {
    try {
      await this.send("DELETE", calendarPath(calendarId));
    } catch (error) {
      if (error instanceof GoogleCalendarError && (error.kind === "not_found" || error.kind === "gone")) return;
      throw error;
    }
  }

  async insertEvent(calendarId: string, body: GoogleEventBody) {
    await this.send("POST", `${calendarPath(calendarId)}/events?sendUpdates=none`, body);
  }

  async patchEvent(calendarId: string, eventId: string, body: GoogleEventBody) {
    // The id is in the address; Google refuses a body that tries to change it.
    const { id: _id, ...rest } = body;
    void _id;
    await this.send("PATCH", `${calendarPath(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`, rest);
  }

  async deleteEvent(calendarId: string, eventId: string): Promise<"deleted" | "already_gone"> {
    try {
      await this.send("DELETE", `${calendarPath(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`);
      return "deleted";
    } catch (error) {
      if (error instanceof GoogleCalendarError && (error.kind === "not_found" || error.kind === "gone")) return "already_gone";
      throw error;
    }
  }

  async readOwnerEmail(calendarId: string): Promise<string | null> {
    try {
      const { json } = await this.send("GET", `${calendarPath(calendarId)}/acl`);
      const items = (json as { items?: unknown } | null)?.items;
      if (!Array.isArray(items)) return null;
      for (const item of items) {
        const rule = item as { role?: unknown; scope?: { type?: unknown; value?: unknown } };
        if (rule.role === "owner" && rule.scope?.type === "user" && typeof rule.scope.value === "string" && rule.scope.value.includes("@")) {
          return rule.scope.value;
        }
      }
      return null;
    } catch {
      // Not every account lets an app read the sharing rules of its own
      // calendar; the card then says "in your Google account".
      return null;
    }
  }
}
