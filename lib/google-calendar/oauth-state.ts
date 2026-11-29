import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { decryptIntegrationSecret, encryptIntegrationSecret } from "@/lib/integrations/crypto";
import {
  normalizeCalendarFeedChoice,
  type CalendarFeedChoice,
} from "@/shared/types/calendar-feed";
import {
  normalizeGoogleCalendarReturnPath,
  type GoogleCalendarReturnPath,
} from "@/shared/types/google-calendar";

/**
 * The Google sign-in's `state` and PKCE verifier: proof that the person
 * coming back from Google is the one who pressed Connect, in the same
 * company, within ten minutes. The QuickBooks shape
 * (lib/accounting/quickbooks/oauth-state.ts), plus:
 *   - the PKCE code verifier (Google gets only its S256 hash);
 *   - which jobs the person chose to show;
 *   - which of the three calendar pages to go back to.
 *
 * Everything goes into one HttpOnly cookie, encrypted and authenticated with
 * the integrations key (AES-256-GCM), so it can be neither read nor forged.
 * Google sees only a random nonce as `state`. The callback deletes the
 * cookie: single use. The exact redirect_uri is carried too, because the app
 * is served on two hosts and Google requires the exchange to repeat it.
 */

export const GOOGLE_CALENDAR_STATE_COOKIE = "altair_gcal_oauth";
export const GOOGLE_CALENDAR_STATE_COOKIE_PATH = "/api/integrations/google-calendar";
export const GOOGLE_CALENDAR_STATE_TTL_SECONDS = 600;

type StatePayload = {
  readonly n: string;
  readonly c: string;
  readonly u: string;
  readonly e: number;
  readonly r: string;
  readonly v: string;
  readonly s: string;
  readonly t: string | null;
  readonly p: string;
};

export function pkceChallengeFor(verifier: string): string {
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}

export function createGoogleCalendarState(input: {
  companyId: string;
  userId: string;
  redirectUri: string;
  choice: CalendarFeedChoice;
  returnTo: GoogleCalendarReturnPath;
}): { state: string; codeChallenge: string; cookieValue: string } {
  const nonce = randomBytes(24).toString("base64url");
  // 32 bytes: 43 characters, inside PKCE's 43-128.
  const verifier = randomBytes(32).toString("base64url");
  const payload: StatePayload = {
    n: nonce,
    c: input.companyId,
    u: input.userId,
    e: Date.now() + GOOGLE_CALENDAR_STATE_TTL_SECONDS * 1000,
    r: input.redirectUri,
    v: verifier,
    s: input.choice.scope,
    t: input.choice.technicianId,
    p: input.returnTo,
  };
  return {
    state: nonce,
    codeChallenge: pkceChallengeFor(verifier),
    cookieValue: encryptIntegrationSecret(JSON.stringify(payload)),
  };
}

export type VerifiedGoogleCalendarState = {
  readonly companyId: string;
  readonly userId: string;
  readonly redirectUri: string;
  readonly codeVerifier: string;
  readonly choice: CalendarFeedChoice;
  readonly returnTo: GoogleCalendarReturnPath;
};

/** Where to send the person back to, even when the rest of the cookie is no good. */
export function readGoogleCalendarReturnPath(cookieValue: string | undefined): GoogleCalendarReturnPath {
  if (!cookieValue) return "/settings/integrations";
  try {
    const payload = JSON.parse(decryptIntegrationSecret(cookieValue)) as Partial<StatePayload>;
    return normalizeGoogleCalendarReturnPath(payload?.p);
  } catch {
    return "/settings/integrations";
  }
}

/** The sign-in this person started, or null if anything is off. */
export function readGoogleCalendarState(
  cookieValue: string | undefined,
  stateParam: string | null,
): VerifiedGoogleCalendarState | null {
  if (!cookieValue || !stateParam) return null;
  let payload: StatePayload;
  try {
    payload = JSON.parse(decryptIntegrationSecret(cookieValue)) as StatePayload;
  } catch {
    return null;
  }
  if (
    typeof payload?.n !== "string" ||
    typeof payload.c !== "string" ||
    typeof payload.u !== "string" ||
    typeof payload.e !== "number" ||
    typeof payload.r !== "string" ||
    typeof payload.v !== "string"
  ) {
    return null;
  }
  if (payload.e < Date.now()) return null;
  const expected = Buffer.from(payload.n);
  const given = Buffer.from(stateParam);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const choice = normalizeCalendarFeedChoice({ scope: payload.s, technicianId: payload.t });
  if (!choice) return null;
  return {
    companyId: payload.c,
    userId: payload.u,
    redirectUri: payload.r,
    codeVerifier: payload.v,
    choice,
    returnTo: normalizeGoogleCalendarReturnPath(payload.p),
  };
}
