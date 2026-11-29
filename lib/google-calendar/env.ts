import "server-only";

import { resolveAppBaseUrl } from "@/lib/email/env";
import { GOOGLE_CALENDAR_CALLBACK_PATH } from "@/lib/google-calendar/env-constants";
import { isIntegrationEncryptionConfigured } from "@/lib/integrations/env";

export {
  GOOGLE_AUTHORIZE_URL,
  GOOGLE_CALENDAR_API_BASE,
  GOOGLE_CALENDAR_CALLBACK_PATH,
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_REVOKE_URL,
  GOOGLE_TOKEN_URL,
} from "@/lib/google-calendar/env-constants";

/**
 * Google Calendar settings, read in one place.
 *
 * Two secrets, both server-only, from the Google Cloud project "Altair
 * Calendar" (its own project, so a calendar review can never touch the
 * YouTube connection, whose client and variables are separate):
 *   GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET
 * One optional override:
 *   GOOGLE_CALENDAR_REDIRECT_URI pins every sign-in to one return address.
 *                                Leave it unset: the sign-in returns to the
 *                                Altair host it started on (app. or www.),
 *                                and both callbacks are registered with
 *                                Google, which matches them exactly.
 * The connection also needs INTEGRATIONS_ENCRYPTION_KEY.
 *
 * Until all of that is set the feature does not appear: the calendar card
 * shows only the calendar link.
 *
 * ============================== THE PRACTICE GOOGLE ==============================
 * GOOGLE_CALENDAR_FAKE=1 swaps Google for the in-memory practice Google in
 * lib/google-calendar/fake.ts, so the whole flow can be walked on a laptop
 * without real keys. It is honoured only when ALL of these hold, and ignored
 * otherwise (scripts/verify-google-calendar.mjs proves each one):
 *   - NODE_ENV is not "production" (next build / next start, and every Vercel
 *     deployment, run as production);
 *   - VERCEL is not set (no Vercel deployment of any kind);
 *   - NEXT_PUBLIC_SUPABASE_URL is the scratch project, by its exact host.
 */

const CLIENT_ID_ENV = "GOOGLE_CALENDAR_CLIENT_ID";
const CLIENT_SECRET_ENV = "GOOGLE_CALENDAR_CLIENT_SECRET";
const REDIRECT_URI_ENV = "GOOGLE_CALENDAR_REDIRECT_URI";
const FAKE_ENV = "GOOGLE_CALENDAR_FAKE";

/** The scratch database the practice Google may run against, by host. */
const SCRATCH_SUPABASE_HOST = "pdqegctrwgexpameknju.supabase.co";

export type GoogleCalendarConfig = {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly fake: boolean;
};

function supabaseHost(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).host.toLowerCase();
  } catch {
    return null;
  }
}

/** True only on a developer machine pointed at the scratch database. See above. */
export function isGoogleCalendarFakeEnabled(): boolean {
  if (process.env[FAKE_ENV]?.trim() !== "1") return false;
  if (process.env.NODE_ENV === "production") return false;
  if (process.env.VERCEL) return false;
  return supabaseHost() === SCRATCH_SUPABASE_HOST;
}

/** Env var NAMES (never values) that are missing. */
export function getMissingGoogleCalendarEnvVars(): string[] {
  const missing: string[] = [];
  if (!isGoogleCalendarFakeEnabled()) {
    if (!process.env[CLIENT_ID_ENV]?.trim()) missing.push(CLIENT_ID_ENV);
    if (!process.env[CLIENT_SECRET_ENV]?.trim()) missing.push(CLIENT_SECRET_ENV);
  }
  if (!isIntegrationEncryptionConfigured()) missing.push("INTEGRATIONS_ENCRYPTION_KEY");
  return missing;
}

export function isGoogleCalendarConfigured(): boolean {
  return getMissingGoogleCalendarEnvVars().length === 0;
}

export function getGoogleCalendarConfig(): GoogleCalendarConfig {
  if (isGoogleCalendarFakeEnabled()) {
    return { clientId: "practice-client.apps.googleusercontent.com", clientSecret: "practice-secret", fake: true };
  }
  const clientId = process.env[CLIENT_ID_ENV]?.trim();
  const clientSecret = process.env[CLIENT_SECRET_ENV]?.trim();
  if (!clientId || !clientSecret) {
    throw new Error(`Google Calendar is not configured (missing: ${getMissingGoogleCalendarEnvVars().join(", ")})`);
  }
  return { clientId, clientSecret, fake: false };
}

/**
 * The return address for a sign-in started at `origin` (the request's own
 * origin when it belongs to the site, from resolveAuthRedirectOrigin). The
 * state cookie and the session are host-only, so the sign-in must come back
 * to the host it left from. Google refuses any address not registered for
 * the client, so an unexpected origin fails closed at Google.
 */
export function googleCalendarRedirectUriFor(origin: string | null): string | null {
  const explicit = process.env[REDIRECT_URI_ENV]?.trim();
  if (explicit) return explicit;
  if (origin) return `${new URL(origin).origin}${GOOGLE_CALENDAR_CALLBACK_PATH}`;
  const base = resolveAppBaseUrl();
  return base.ok ? `${base.url}${GOOGLE_CALENDAR_CALLBACK_PATH}` : null;
}
