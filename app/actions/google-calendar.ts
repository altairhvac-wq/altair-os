"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { resolveAuthRedirectOrigin } from "@/lib/auth/request-origin";
import { getCalendarFeedScopeAccess } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { NO_ACTIVE_COMPANY_MESSAGE } from "@/lib/database/errors";
import { listTechnicians } from "@/lib/database/queries/technicians";
import type { ActiveCompanyContext } from "@/lib/database/types/core-tables";
import {
  disconnectGoogleCalendar,
  getGoogleCalendarConnection,
  saveGoogleCalendarChoice,
} from "@/lib/google-calendar/connection";
import { googleCalendarRedirectUriFor, isGoogleCalendarConfigured } from "@/lib/google-calendar/env";
import { buildGoogleAuthorizeUrl } from "@/lib/google-calendar/oauth";
import {
  createGoogleCalendarState,
  GOOGLE_CALENDAR_STATE_COOKIE,
  GOOGLE_CALENDAR_STATE_COOKIE_PATH,
  GOOGLE_CALENDAR_STATE_TTL_SECONDS,
} from "@/lib/google-calendar/oauth-state";
import {
  runGoogleCalendarSyncForConnection,
  scheduleGoogleCalendarFill,
} from "@/lib/google-calendar/run";
import { resolveGoogleOAuthClient } from "@/lib/google-calendar/transport";
import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  hasAnyCalendarFeedScope,
  isCalendarFeedScopeAllowed,
  normalizeCalendarFeedChoice,
  type CalendarFeedChoice,
} from "@/shared/types/calendar-feed";
import { normalizeGoogleCalendarReturnPath } from "@/shared/types/google-calendar";

/**
 * "Connect Google Calendar": connect, change what it shows, sync now, try
 * the attention list again, disconnect.
 *
 * Each action is a public endpoint whether or not its button is on screen,
 * so each one resolves the signed-in company and person itself, checks which
 * jobs this person may put on a calendar (getCalendarFeedScopeAccess, the
 * calendar link's rule, which the sender re-checks on every run), and
 * validates the choice before anything is written. A person only ever acts
 * on their own connection: the company and user ids come from the session,
 * never from the browser. The service role is used only after those checks.
 */

export type GoogleCalendarActionResult = { error?: string; notice?: string };

const NOT_AVAILABLE = "Google Calendar is not available yet.";
const TRY_AGAIN = "That did not work. Try again in a minute.";

type Authorized = { context: ActiveCompanyContext; companyId: string; userId: string };

async function authorize(): Promise<{ error: string } | Authorized> {
  const context = await getActiveCompanyContext();
  if (!context) return { error: NO_ACTIVE_COMPANY_MESSAGE };
  if (!hasAnyCalendarFeedScope(getCalendarFeedScopeAccess(context))) {
    return { error: "Your role has no jobs to put on a calendar." };
  }
  if (!isGoogleCalendarConfigured()) return { error: NOT_AVAILABLE };
  return { context, companyId: context.company.id, userId: context.user.id };
}

async function validateChoice(context: ActiveCompanyContext, input: unknown): Promise<{ error: string } | { choice: CalendarFeedChoice }> {
  const choice = normalizeCalendarFeedChoice(input);
  if (!choice) return { error: "Choose which jobs the calendar shows." };
  if (!isCalendarFeedScopeAllowed(getCalendarFeedScopeAccess(context), choice.scope)) {
    return { error: "Your role can't put those jobs on a calendar." };
  }
  if (choice.scope === "technician") {
    const roster = await listTechnicians(context.company.id, context);
    if (!roster.some((technician) => technician.id === choice.technicianId)) {
      return { error: "Choose a technician from the list." };
    }
  }
  return { choice };
}

function revalidateCalendarPages() {
  revalidatePath("/settings/integrations");
  revalidatePath("/schedule/calendar");
  revalidatePath("/technician/calendar");
}

/** Step 1: where to send the person to sign in with Google. */
export async function startGoogleCalendarConnectAction(input: {
  choice: unknown;
  returnTo: unknown;
}): Promise<{ error?: string; url?: string }> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  const checked = await validateChoice(auth.context, input?.choice);
  if ("error" in checked) return { error: checked.error };

  // Back to this same host (app. or www.): the state cookie and the session
  // are host-only.
  const redirectUri = googleCalendarRedirectUriFor((await resolveAuthRedirectOrigin()).origin);
  if (!redirectUri) return { error: NOT_AVAILABLE };

  const { state, codeChallenge, cookieValue } = createGoogleCalendarState({
    companyId: auth.companyId,
    userId: auth.userId,
    redirectUri,
    choice: checked.choice,
    returnTo: normalizeGoogleCalendarReturnPath(input?.returnTo),
  });
  const jar = await cookies();
  jar.set(GOOGLE_CALENDAR_STATE_COOKIE, cookieValue, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: GOOGLE_CALENDAR_STATE_COOKIE_PATH,
    maxAge: GOOGLE_CALENDAR_STATE_TTL_SECONDS,
  });
  return { url: buildGoogleAuthorizeUrl({ client: resolveGoogleOAuthClient(), state, redirectUri, codeChallenge }) };
}

/** Change which jobs the connected calendar shows; the calendar is brought in line in the background. */
export async function saveGoogleCalendarChoiceAction(input: unknown): Promise<GoogleCalendarActionResult> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  const checked = await validateChoice(auth.context, input);
  if ("error" in checked) return { error: checked.error };
  try {
    const connection = await saveGoogleCalendarChoice({ companyId: auth.companyId, userId: auth.userId, choice: checked.choice });
    if (!connection) return { error: "Google Calendar is not connected. Reload the page." };
    if (connection.status === "active" || connection.status === "setup") scheduleGoogleCalendarFill(connection, "reconcile");
    revalidateCalendarPages();
    return { notice: "Saved. Your Google calendar changes to match in a minute." };
  } catch {
    return { error: TRY_AGAIN };
  }
}

/** "Sync now": the whole window is checked, the next two weeks are written again. */
export async function syncGoogleCalendarNowAction(): Promise<GoogleCalendarActionResult> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  try {
    const connection = await getGoogleCalendarConnection(auth.companyId, auth.userId);
    if (!connection || connection.status === "disconnected") return { error: "Google Calendar is not connected." };
    if (connection.status === "reauth_required") return { error: "Google needs you to connect again." };
    const outcome = await runGoogleCalendarSyncForConnection(connection, {
      mode: "reconcile_force_near",
      budgetMs: 20_000,
      maxItems: 150,
    });
    revalidateCalendarPages();
    if (!outcome.ran) {
      if (outcome.reason === "busy") return { notice: "Altair is already updating your calendar. Give it a minute." };
      if (outcome.reason === "reauth_required") return { error: "Google needs you to connect again." };
      if (outcome.reason === "calendar_failed") return { error: "The Altair jobs calendar could not be made in your Google account. Try again in a minute." };
      return { error: TRY_AGAIN };
    }
    const { stoppedBecause, attention } = outcome.result;
    if (stoppedBecause === "deadline") {
      scheduleGoogleCalendarFill(connection, "queue");
      return { notice: "Updating. The rest goes in the next minute or two." };
    }
    if (stoppedBecause === "rate_limit") return { notice: "Google asked Altair to slow down. The rest goes in a few minutes." };
    if (stoppedBecause === "server" || stoppedBecause === "calendar_gone") return { error: "Google did not answer. Altair tries again on its own." };
    if (outcome.result.calendarRecreated) return { notice: "The Altair jobs calendar was removed in Google, so Altair made a new one and filled it." };
    return { notice: attention > 0 ? `Up to date, except ${attention} that need a look.` : "Up to date." };
  } catch {
    return { error: TRY_AGAIN };
  }
}

/** "Try again" on the Needs attention list: every held job goes back in the queue. */
export async function retryGoogleCalendarAttentionAction(): Promise<GoogleCalendarActionResult> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  try {
    const connection = await getGoogleCalendarConnection(auth.companyId, auth.userId);
    if (!connection || connection.status !== "active") return { error: "Google Calendar is not connected." };
    const { error } = await createServiceRoleClient()
      .from("google_calendar_sync_queue")
      .update({
        state: "pending",
        attempts: 0,
        force: true,
        next_attempt_at: new Date().toISOString(),
        last_error_code: null,
        attention_at: null,
      })
      .eq("company_id", auth.companyId)
      .eq("connection_id", connection.id)
      .eq("state", "attention");
    if (error) return { error: TRY_AGAIN };
    scheduleGoogleCalendarFill(connection, "queue");
    revalidateCalendarPages();
    return { notice: "Trying again." };
  } catch {
    return { error: TRY_AGAIN };
  }
}

export async function disconnectGoogleCalendarAction(input: { deleteCalendar?: unknown }): Promise<GoogleCalendarActionResult> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  const deleteCalendar = input?.deleteCalendar === true;
  try {
    const { calendarDeleted } = await disconnectGoogleCalendar({ companyId: auth.companyId, userId: auth.userId, deleteCalendar });
    revalidateCalendarPages();
    if (deleteCalendar && !calendarDeleted) {
      return {
        notice:
          "Disconnected. Altair no longer has access to your Google account. The Altair jobs calendar could not be deleted from here; you can delete it in Google Calendar.",
      };
    }
    return {
      notice: calendarDeleted
        ? "Disconnected, and the Altair jobs calendar was deleted from your Google account."
        : "Disconnected. Altair no longer has access to your Google account. The Altair jobs calendar stays in Google Calendar until you delete it there.",
    };
  } catch {
    return { error: "The disconnect did not finish. Try again." };
  }
}
