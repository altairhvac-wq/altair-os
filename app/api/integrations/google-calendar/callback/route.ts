import { NextResponse, type NextRequest } from "next/server";
import { getCalendarFeedScopeAccess } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { listTechnicians } from "@/lib/database/queries/technicians";
import { saveGoogleCalendarSignIn } from "@/lib/google-calendar/connection";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar/env";
import { isGoogleCalendarError } from "@/lib/google-calendar/errors";
import { exchangeGoogleCode, grantedCalendarScope } from "@/lib/google-calendar/oauth";
import {
  GOOGLE_CALENDAR_STATE_COOKIE,
  GOOGLE_CALENDAR_STATE_COOKIE_PATH,
  readGoogleCalendarReturnPath,
  readGoogleCalendarState,
} from "@/lib/google-calendar/oauth-state";
import { scheduleGoogleCalendarFill } from "@/lib/google-calendar/run";
import { resolveGoogleFetch, resolveGoogleOAuthClient } from "@/lib/google-calendar/transport";
import { isCalendarFeedScopeAllowed } from "@/shared/types/calendar-feed";
import type { GoogleCalendarFlash, GoogleCalendarReturnPath } from "@/shared/types/google-calendar";

/**
 * Where Google sends the person back after "Connect Google Calendar".
 *
 * A public URL, so it trusts nothing it is given:
 *   - `state` must match the encrypted, HttpOnly cookie set when THIS person
 *     pressed Connect, less than ten minutes ago (oauth-state.ts), and the
 *     code is exchanged with that cookie's PKCE verifier and redirect_uri;
 *   - the signed-in session must be that same person, in that same company,
 *     and their role must still allow the jobs they chose (the calendar
 *     link's rule), with a chosen technician still on the roster;
 *   - Google must have granted calendar.app.created (the consent screen lets
 *     a person untick it).
 * Only then are the keys stored, encrypted. Making the calendar and filling
 * it happen right after the redirect (after()), so the person is not kept
 * waiting on Google.
 *
 * It always answers with a redirect and never puts a token or Google's
 * words in the address: the card reads a fixed word from `google_calendar=`.
 */

export const dynamic = "force-dynamic";
/** The first fill runs in after(), inside this route's time. */
export const maxDuration = 60;

function back(request: NextRequest, path: GoogleCalendarReturnPath, flash: GoogleCalendarFlash): NextResponse {
  const url = new URL(path, request.url);
  url.searchParams.set("google_calendar", flash);
  url.hash = "calendar";
  const response = NextResponse.redirect(url, 302);
  response.cookies.set(GOOGLE_CALENDAR_STATE_COOKIE, "", { path: GOOGLE_CALENDAR_STATE_COOKIE_PATH, maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const cookieValue = request.cookies.get(GOOGLE_CALENDAR_STATE_COOKIE)?.value;
  const returnTo = readGoogleCalendarReturnPath(cookieValue);
  if (!isGoogleCalendarConfigured()) return back(request, returnTo, "unavailable");

  const params = request.nextUrl.searchParams;
  if (params.get("error")) return back(request, returnTo, "cancelled");

  const verified = readGoogleCalendarState(cookieValue, params.get("state"));
  if (!verified) return back(request, returnTo, "expired");

  const context = await getActiveCompanyContext();
  if (!context || context.user.id !== verified.userId || context.company.id !== verified.companyId) {
    return back(request, verified.returnTo, "denied");
  }
  if (!isCalendarFeedScopeAllowed(getCalendarFeedScopeAccess(context), verified.choice.scope)) {
    return back(request, verified.returnTo, "denied");
  }
  if (verified.choice.scope === "technician") {
    const roster = await listTechnicians(context.company.id, context);
    if (!roster.some((technician) => technician.id === verified.choice.technicianId)) {
      return back(request, verified.returnTo, "denied");
    }
  }

  const code = params.get("code");
  if (!code || code.length > 2048) return back(request, verified.returnTo, "failed");

  // Which step failed goes in the log with the error's kind and Google's
  // machine reason (never Google's words, never a token).
  let step = "exchange";
  try {
    const tokens = await exchangeGoogleCode({
      client: resolveGoogleOAuthClient(),
      fetch: resolveGoogleFetch(),
      code,
      redirectUri: verified.redirectUri,
      codeVerifier: verified.codeVerifier,
    });
    if (!grantedCalendarScope(tokens)) return back(request, verified.returnTo, "scope_missing");
    if (!tokens.refreshToken) {
      step = "no_refresh_token";
      throw new Error("Google sent no refresh token.");
    }

    step = "save";
    const connection = await saveGoogleCalendarSignIn({
      companyId: context.company.id,
      userId: context.user.id,
      choice: verified.choice,
      tokens: { ...tokens, refreshToken: tokens.refreshToken },
    });
    scheduleGoogleCalendarFill(connection, "reconcile");
    return back(request, verified.returnTo, connection.google_calendar_id ? "reconnected" : "connected");
  } catch (error) {
    console.error("[google-calendar-callback] connect failed", {
      companyId: context.company.id,
      step,
      kind: isGoogleCalendarError(error) ? error.kind : error instanceof Error ? error.name : "unknown",
      reason: isGoogleCalendarError(error) ? error.reason : null,
    });
    return back(request, verified.returnTo, "failed");
  }
}
