import "server-only";

import type { GoogleFetch } from "@/lib/google-calendar/api";
import {
  GOOGLE_AUTHORIZE_URL,
  GOOGLE_CALENDAR_PRACTICE_AUTHORIZE_PATH,
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_REVOKE_URL,
  GOOGLE_TOKEN_URL,
} from "@/lib/google-calendar/env-constants";
import { GoogleCalendarError, readGoogleErrorReason } from "@/lib/google-calendar/errors";

/**
 * Google OAuth 2.0 for a web server app: the sign-in link, the code
 * exchange, refresh and revoke.
 *
 *   - access_type=offline and prompt=consent: Google hands out a refresh
 *     token only on a consent screen, and a person reconnecting must get a
 *     new one.
 *   - include_granted_scopes=false: Altair never inherits a permission the
 *     person once gave some other part of the project.
 *   - PKCE (S256), on top of the client secret.
 *   - Google may let the person untick the calendar permission on the
 *     consent screen. The exchange returns which permissions were granted;
 *     the callback refuses to go on without calendar.app.created.
 *   - Nothing returned or thrown here contains a token or Google's words.
 *
 * `config` and `fetch` come from the caller (lib/google-calendar/transport.ts),
 * which hands in the practice Google on a developer machine.
 */

const REQUEST_TIMEOUT_MS = 20_000;

export type GoogleOAuthClient = {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly fake: boolean;
};

export type GoogleTokens = {
  readonly accessToken: string;
  readonly accessTokenExpiresAt: Date;
  /** Null on a refresh where Google kept the old refresh token. */
  readonly refreshToken: string | null;
  readonly grantedScopes: readonly string[];
};

export function buildGoogleAuthorizeUrl(input: {
  client: GoogleOAuthClient;
  state: string;
  redirectUri: string;
  codeChallenge: string;
}): string {
  // The practice Google's consent page is served by this same app, on the
  // host the sign-in will come back to.
  const base = input.client.fake
    ? `${new URL(input.redirectUri).origin}${GOOGLE_CALENDAR_PRACTICE_AUTHORIZE_PATH}`
    : GOOGLE_AUTHORIZE_URL;
  const url = new URL(base);
  url.searchParams.set("client_id", input.client.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_CALENDAR_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "false");
  url.searchParams.set("state", input.state);
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

async function tokenRequest(fetchImpl: GoogleFetch, form: Record<string, string>): Promise<GoogleTokens> {
  let response: Response;
  try {
    response = await fetchImpl(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(form).toString(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new GoogleCalendarError({ kind: "network" });
  }
  const body = (await response.json().catch(() => null)) as {
    access_token?: unknown;
    refresh_token?: unknown;
    expires_in?: unknown;
    scope?: unknown;
  } | null;

  if (!response.ok) {
    const reason = readGoogleErrorReason(body);
    // invalid_grant: the code or refresh token is used up, expired or
    // revoked (the person removed Altair in their Google account).
    if (response.status === 400 && reason === "invalid_grant") {
      throw new GoogleCalendarError({ kind: "auth", status: 400, reason });
    }
    if (response.status === 429) throw new GoogleCalendarError({ kind: "rate_limit", status: 429, reason });
    if (response.status >= 500) throw new GoogleCalendarError({ kind: "server", status: response.status, reason });
    // invalid_client, redirect_uri_mismatch, invalid_request: a setup fault
    // on Altair's side, not the person's.
    throw new GoogleCalendarError({ kind: "rejected", status: response.status, reason });
  }

  const accessToken = typeof body?.access_token === "string" ? body.access_token : "";
  if (!accessToken) throw new GoogleCalendarError({ kind: "server" });
  const seconds = typeof body?.expires_in === "number" && body.expires_in > 0 ? body.expires_in : 3600;
  return {
    accessToken,
    accessTokenExpiresAt: new Date(Date.now() + seconds * 1000),
    refreshToken: typeof body?.refresh_token === "string" && body.refresh_token ? body.refresh_token : null,
    grantedScopes: typeof body?.scope === "string" ? body.scope.split(/\s+/).filter(Boolean) : [],
  };
}

/** `redirectUri` and `codeVerifier` must be the ones the sign-in was started with. */
export function exchangeGoogleCode(input: {
  client: GoogleOAuthClient;
  fetch: GoogleFetch;
  code: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<GoogleTokens> {
  return tokenRequest(input.fetch, {
    grant_type: "authorization_code",
    code: input.code,
    redirect_uri: input.redirectUri,
    code_verifier: input.codeVerifier,
    client_id: input.client.clientId,
    client_secret: input.client.clientSecret,
  });
}

export function refreshGoogleTokens(input: { client: GoogleOAuthClient; fetch: GoogleFetch; refreshToken: string }): Promise<GoogleTokens> {
  return tokenRequest(input.fetch, {
    grant_type: "refresh_token",
    refresh_token: input.refreshToken,
    client_id: input.client.clientId,
    client_secret: input.client.clientSecret,
  });
}

/**
 * Tell Google to forget Altair's access (the refresh token and every access
 * token made from it). Best effort: a disconnect always deletes the stored
 * keys, whether or not Google answers.
 */
export async function revokeGoogleToken(input: { fetch: GoogleFetch; token: string }): Promise<boolean> {
  try {
    const response = await input.fetch(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: input.token }).toString(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function grantedCalendarScope(tokens: Pick<GoogleTokens, "grantedScopes">): boolean {
  return tokens.grantedScopes.includes(GOOGLE_CALENDAR_SCOPE);
}
