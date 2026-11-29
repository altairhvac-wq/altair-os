/**
 * "Connect Google Calendar" (instant, one way): the words, the states and
 * the attention reasons, with no server code, so the card, the actions, the
 * sender and scripts/verify-google-calendar.mjs all read the same rules.
 *
 * Which jobs a connection shows uses the calendar link's three choices and
 * the same rule for who may pick which (shared/types/calendar-feed.ts and
 * getCalendarFeedScopeAccess).
 *
 * See docs/product/GOOGLE_CALENDAR_SYNC.md.
 */

import type {
  CalendarFeedChoice,
  CalendarFeedScopeAccess,
  CalendarFeedTechnicianOption,
} from "@/shared/types/calendar-feed";

export const GOOGLE_CALENDAR_STATUSES = ["setup", "active", "reauth_required", "disconnected"] as const;
export type GoogleCalendarStatus = (typeof GOOGLE_CALENDAR_STATUSES)[number];

/** What the calendar in the person's Google account is called. */
export const GOOGLE_CALENDAR_NAME_PREFIX = "Altair jobs";
const MAX_CALENDAR_NAME = 120;

export function googleCalendarNameFor(companyName: string | null | undefined): string {
  const company = (companyName ?? "").replace(/\s+/g, " ").trim();
  const name = company ? `${GOOGLE_CALENDAR_NAME_PREFIX} · ${company}` : GOOGLE_CALENDAR_NAME_PREFIX;
  return name.length > MAX_CALENDAR_NAME ? `${name.slice(0, MAX_CALENDAR_NAME - 1)}…` : name;
}

/** The one-line promise the card makes, in the owner's words. */
export const GOOGLE_CALENDAR_ONE_WAY_NOTE = "Change jobs in Altair; the calendar follows.";

/**
 * Why a job is on the Needs attention list, in plain words. The sender
 * stores the code, never Google's own words.
 */
export const GOOGLE_CALENDAR_ATTENTION_CODES = ["rejected", "forbidden", "unavailable"] as const;
export type GoogleCalendarAttentionCode = (typeof GOOGLE_CALENDAR_ATTENTION_CODES)[number];

export const GOOGLE_CALENDAR_ATTENTION_TEXT: Record<GoogleCalendarAttentionCode, string> = {
  rejected: "Google would not take this job. Check its time and address, then try again.",
  forbidden: "Google would not let Altair change this event.",
  unavailable: "Google did not answer after several tries.",
};

export function describeGoogleCalendarAttention(code: string | null | undefined): string {
  return (GOOGLE_CALENDAR_ATTENTION_TEXT as Record<string, string>)[code ?? ""] ?? GOOGLE_CALENDAR_ATTENTION_TEXT.unavailable;
}

/** Connection-level problems, shown under the status line. */
export const GOOGLE_CALENDAR_CONNECTION_ERRORS = ["rate_limit", "unavailable", "scope_not_allowed", "calendar_failed"] as const;
export type GoogleCalendarConnectionError = (typeof GOOGLE_CALENDAR_CONNECTION_ERRORS)[number];

export const GOOGLE_CALENDAR_CONNECTION_ERROR_TEXT: Record<GoogleCalendarConnectionError, string> = {
  rate_limit: "Google asked Altair to slow down. The rest goes in a few minutes.",
  unavailable: "Google did not answer the last time. Altair tries again on its own.",
  scope_not_allowed: "Your role can no longer show these jobs, so Altair took them out of the calendar. Pick what it shows again.",
  calendar_failed: "The Altair jobs calendar could not be made in your Google account. Press Sync now to try again.",
};

export function describeGoogleCalendarConnectionError(code: string | null | undefined): string | null {
  return (GOOGLE_CALENDAR_CONNECTION_ERROR_TEXT as Record<string, string>)[code ?? ""] ?? null;
}

/**
 * Where the sign-in may send the person back to: the three pages the card is
 * on. Anything else becomes Settings > Integrations.
 */
export const GOOGLE_CALENDAR_RETURN_PATHS = [
  "/settings/integrations",
  "/schedule/calendar",
  "/technician/calendar",
] as const;
export type GoogleCalendarReturnPath = (typeof GOOGLE_CALENDAR_RETURN_PATHS)[number];

export function normalizeGoogleCalendarReturnPath(value: unknown): GoogleCalendarReturnPath {
  return (GOOGLE_CALENDAR_RETURN_PATHS as readonly unknown[]).includes(value)
    ? (value as GoogleCalendarReturnPath)
    : "/settings/integrations";
}

/** The fixed words the callback puts in `google_calendar=` on the way back. */
export const GOOGLE_CALENDAR_FLASHES = [
  "connected",
  "reconnected",
  "cancelled",
  "expired",
  "denied",
  "scope_missing",
  "failed",
  "unavailable",
] as const;
export type GoogleCalendarFlash = (typeof GOOGLE_CALENDAR_FLASHES)[number];

export const GOOGLE_CALENDAR_FLASH_TEXT: Record<
  GoogleCalendarFlash,
  { readonly tone: "success" | "error" | "info"; readonly message: string }
> = {
  connected: { tone: "success", message: "Connected. Your jobs are on their way to the Altair jobs calendar in Google." },
  reconnected: { tone: "success", message: "Connected again. Altair is bringing the calendar up to date." },
  cancelled: { tone: "info", message: "Google Calendar was not connected." },
  expired: { tone: "error", message: "That took too long. Press Connect Google Calendar again." },
  denied: { tone: "error", message: "Sign in to Altair as the same person, then connect again." },
  scope_missing: {
    tone: "error",
    message: "Google did not give Altair permission to make its calendar. Connect again and leave that box ticked.",
  },
  failed: { tone: "error", message: "Google Calendar could not be connected. Try again in a minute." },
  unavailable: { tone: "error", message: "Google Calendar is not available yet." },
};

export function readGoogleCalendarFlash(value: unknown): GoogleCalendarFlash | null {
  return (GOOGLE_CALENDAR_FLASHES as readonly unknown[]).includes(value) ? (value as GoogleCalendarFlash) : null;
}

export type GoogleCalendarAttentionItem = {
  readonly jobId: string;
  /** "JOB-1042 · Smith, Jane", or "A job that was deleted". */
  readonly label: string;
  readonly reason: string;
};

/** The Google half of the calendar card. Worked out on the server (lib/google-calendar/panel.ts). */
export type GoogleCalendarPanelView =
  /** Not configured on this deployment: the card shows only the calendar link. */
  | { readonly kind: "hidden" }
  | {
      readonly kind: "not_connected";
      readonly access: CalendarFeedScopeAccess;
      readonly technicians: readonly CalendarFeedTechnicianOption[];
      readonly defaultChoice: CalendarFeedChoice;
    }
  | {
      readonly kind: "connected";
      readonly status: Exclude<GoogleCalendarStatus, "disconnected">;
      readonly access: CalendarFeedScopeAccess;
      readonly technicians: readonly CalendarFeedTechnicianOption[];
      readonly choice: CalendarFeedChoice;
      /** Name of the technician for scope "technician", for the summary line. */
      readonly technicianName: string | null;
      readonly calendarName: string;
      readonly connectedEmail: string | null;
      /** "9:14 AM" or "Nov 27, 9:14 AM", in the company's time zone. */
      readonly lastSyncedLabel: string | null;
      /** Jobs still waiting to go (not counting the attention list). */
      readonly waiting: number;
      readonly attention: readonly GoogleCalendarAttentionItem[];
      /** More on the list than are shown. */
      readonly attentionMore: number;
      readonly connectionError: string | null;
      /** The person deleted the calendar in Google and Altair made a new one. */
      readonly calendarRecreated: boolean;
    }
  | { readonly kind: "error" };

export const GOOGLE_CALENDAR_ATTENTION_LIMIT = 10;

