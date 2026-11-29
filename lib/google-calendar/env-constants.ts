/**
 * Google's endpoints and the one permission Altair asks for, pinned in code.
 * The client secret and the refresh token travel to these hosts, so which
 * host receives them is never an environment variable.
 *
 * No server-only import and no secrets: the practice Google
 * (lib/google-calendar/fake.ts) and scripts/verify-google-calendar.mjs read
 * the same constants.
 */

export const GOOGLE_CALENDAR_CALLBACK_PATH = "/api/integrations/google-calendar/callback";

export const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
export const GOOGLE_CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";

/**
 * The only permission Altair asks for: make its own calendars and change the
 * events on them. It gives no access to any other calendar, and Google lists
 * it as non-sensitive. No profile or email permission is asked for: the
 * account's address is read from the calendar Altair made.
 */
export const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";

/** Where the practice Google's stand-in consent page lives (developer machine only). */
export const GOOGLE_CALENDAR_PRACTICE_AUTHORIZE_PATH = "/api/dev/google-calendar-practice";
