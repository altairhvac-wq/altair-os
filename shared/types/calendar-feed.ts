/**
 * Calendar links ("Add to my calendar"): the words, the choices and the
 * addresses, with no server code, so the card, the actions, the public route
 * and scripts/verify-calendar-feed.mjs all read the same rules.
 *
 * See docs/product/CALENDAR_FEEDS.md.
 */

export const CALENDAR_FEED_SCOPES = ["mine", "all", "technician"] as const;
export type CalendarFeedScope = (typeof CALENDAR_FEED_SCOPES)[number];

/** Which choices a person may make. Worked out by lib/database/access-control.ts. */
export type CalendarFeedScopeAccess = {
  readonly mine: boolean;
  readonly all: boolean;
  readonly technician: boolean;
};

export type CalendarFeedChoice = {
  readonly scope: CalendarFeedScope;
  /** Set only when scope is "technician". */
  readonly technicianId: string | null;
};

export const CALENDAR_FEED_SCOPE_LABELS: Record<CalendarFeedScope, string> = {
  mine: "My jobs",
  all: "All jobs",
  technician: "One technician's jobs",
};

/** The jobs a link shows: from 30 days back to 180 days ahead. */
export const CALENDAR_FEED_PAST_DAYS = 30;
export const CALENDAR_FEED_FUTURE_DAYS = 180;

/** A job with a start and no end is shown as one hour long. */
export const CALENDAR_FEED_DEFAULT_DURATION_MINUTES = 60;

/** 32 random bytes as base64url: 43 characters. */
export const CALENDAR_FEED_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCalendarFeedScopeAllowed(
  access: CalendarFeedScopeAccess,
  scope: CalendarFeedScope,
): boolean {
  return access[scope] === true;
}

export function hasAnyCalendarFeedScope(access: CalendarFeedScopeAccess): boolean {
  return CALENDAR_FEED_SCOPES.some((scope) => access[scope]);
}

/** What a first link shows: your own jobs if you can have any, else all jobs. */
export function defaultCalendarFeedScope(
  access: CalendarFeedScopeAccess,
): CalendarFeedScope | null {
  if (access.mine) return "mine";
  if (access.all) return "all";
  return null;
}

/**
 * What the browser sent, made safe: a known scope, and a technician id only
 * when the scope needs one. Returns null for anything else. Whether the
 * person may make that choice is a separate check.
 */
export function normalizeCalendarFeedChoice(input: unknown): CalendarFeedChoice | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as { scope?: unknown; technicianId?: unknown };
  const scope = typeof raw.scope === "string" ? raw.scope.trim() : "";
  if (!(CALENDAR_FEED_SCOPES as readonly string[]).includes(scope)) return null;

  if (scope === "technician") {
    const technicianId =
      typeof raw.technicianId === "string" ? raw.technicianId.trim().toLowerCase() : "";
    if (!UUID_PATTERN.test(technicianId)) return null;
    return { scope: "technician", technicianId };
  }

  return { scope: scope as CalendarFeedScope, technicianId: null };
}

/** The token from the address, without the ".ics" ending; null if it cannot be one. */
export function parseCalendarFeedTokenParam(param: string | null | undefined): string | null {
  if (typeof param !== "string") return null;
  const token = param.endsWith(".ics") ? param.slice(0, -4) : param;
  return CALENDAR_FEED_TOKEN_PATTERN.test(token) ? token : null;
}

export function calendarFeedPath(token: string): string {
  return `/api/calendar/${token}.ics`;
}

/** https://... or http://... to webcal://..., the address calendar apps subscribe to. */
export function toWebcalUrl(feedUrl: string): string {
  return feedUrl.replace(/^https?:\/\//i, "webcal://");
}

/**
 * Google Calendar's "add by URL" page with the address filled in. Google
 * accepts the webcal:// form in `cid` and subscribes to it (it then fetches
 * over https). On a phone, Google's app has no "add by URL" screen, which is
 * why the card says to do it once on a computer.
 */
export function googleCalendarSubscribeUrl(webcalUrl: string): string {
  return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcalUrl)}`;
}

export type CalendarFeedLinkView = {
  readonly feedUrl: string;
  readonly webcalUrl: string;
  readonly googleUrl: string;
  readonly scope: CalendarFeedScope;
  readonly technicianId: string | null;
};

export function buildCalendarFeedLinkView(
  origin: string,
  token: string,
  choice: CalendarFeedChoice,
): CalendarFeedLinkView {
  const feedUrl = `${origin.replace(/\/+$/, "")}${calendarFeedPath(token)}`;
  const webcalUrl = toWebcalUrl(feedUrl);
  return {
    feedUrl,
    webcalUrl,
    googleUrl: googleCalendarSubscribeUrl(webcalUrl),
    scope: choice.scope,
    technicianId: choice.technicianId,
  };
}

export type CalendarFeedTechnicianOption = { readonly id: string; readonly name: string };

/** What the calendar card shows. Worked out on the server (lib/calendar/panel.ts). */
export type CalendarFeedPanelView =
  /** This deployment cannot store links (no encryption key). */
  | { readonly kind: "unavailable" }
  /** This role has no jobs a link could show (a customer login). */
  | { readonly kind: "not_allowed" }
  /** The link could not be read. */
  | { readonly kind: "error" }
  | {
      readonly kind: "ready";
      readonly access: CalendarFeedScopeAccess;
      /** Null until the person makes their link. */
      readonly link: CalendarFeedLinkView | null;
      /** For "One technician's jobs"; empty when that choice is not offered. */
      readonly technicians: readonly CalendarFeedTechnicianOption[];
      /** What the choice starts on before a link exists. */
      readonly defaultChoice: CalendarFeedChoice;
    };

/** The honest sentence about how often each calendar app looks again. */
export const CALENDAR_FEED_REFRESH_NOTE =
  "Google Calendar checks this link every 12 to 24 hours, so a change can take that long to show there. Apple and Outlook check more often. To add it to Google Calendar, do it once on a computer; it then shows on your phone.";
