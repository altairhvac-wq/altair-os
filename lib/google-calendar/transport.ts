import "server-only";

import type { GoogleFetch } from "@/lib/google-calendar/api";
import { getGoogleCalendarConfig, isGoogleCalendarFakeEnabled } from "@/lib/google-calendar/env";
import { getPracticeGoogle } from "@/lib/google-calendar/fake";
import type { GoogleOAuthClient } from "@/lib/google-calendar/oauth";

/**
 * Which Google the app talks to: the real one, or on a developer machine
 * with GOOGLE_CALENDAR_FAKE=1 against the scratch database, the practice
 * Google (lib/google-calendar/fake.ts). The practice Google answers the same
 * addresses the real one does, so every other module is the same code
 * either way. isGoogleCalendarFakeEnabled() decides, and it is false in
 * production whatever the variables say.
 */
export function resolveGoogleFetch(): GoogleFetch {
  if (isGoogleCalendarFakeEnabled()) return getPracticeGoogle().fetch;
  return (url, init) => fetch(url, init);
}

export function resolveGoogleOAuthClient(): GoogleOAuthClient {
  return getGoogleCalendarConfig();
}
