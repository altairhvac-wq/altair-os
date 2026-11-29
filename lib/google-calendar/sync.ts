import "server-only";

import type { GoogleCalendarApi } from "@/lib/google-calendar/api";
import {
  enqueueReconcile,
  runGoogleCalendarQueue,
  type EngineResult,
  type GoogleCalendarSyncStore,
} from "@/lib/google-calendar/engine";
import { isGoogleCalendarError } from "@/lib/google-calendar/errors";
import { getCalendarFeedScopeAccess } from "@/lib/database/access-control";
import type { CompanyRole } from "@/lib/database/types/enums";
import { buildCompanyPermissionMap } from "@/lib/database/types/roles";
import type { GoogleCalendarScopeFilter } from "@/shared/lib/calendar/google-events";
import type { CalendarFeedWindow } from "@/shared/lib/calendar/job-events";
import { isCalendarFeedScopeAllowed, type CalendarFeedScope } from "@/shared/types/calendar-feed";
import type { GoogleCalendarConnectionError } from "@/shared/types/google-calendar";

/**
 * What a connection may show today, from its owner's CURRENT role (null when
 * they are no longer an active member). Null when the role no longer allows
 * the choice: the run then takes Altair's events out instead of writing.
 * The calendar link's rule, getCalendarFeedScopeAccess.
 */
export function scopeFilterForOwner(
  connection: { scope: string; userId: string; technicianId: string | null },
  role: CompanyRole | null,
): GoogleCalendarScopeFilter | null {
  if (!role) return null;
  const scope = connection.scope as CalendarFeedScope;
  const access = getCalendarFeedScopeAccess({ permissions: buildCompanyPermissionMap(role) });
  if (!isCalendarFeedScopeAllowed(access, scope)) return null;
  if (scope === "technician" && !connection.technicianId) return null;
  return { scope, ownerId: connection.userId, technicianId: connection.technicianId };
}

/**
 * One run for one connection, and a disconnect, with every dependency
 * handed in. lib/google-calendar/run.ts wires in Supabase, the lock and the
 * role check; scripts/verify-google-calendar.mjs wires in memory and the
 * practice Google. The decisions are made here, once.
 */

export type ConnectionState = {
  readonly id: string;
  readonly companyId: string;
  readonly userId: string;
  readonly status: "setup" | "active";
  readonly calendarId: string | null;
  readonly calendarName: string;
  readonly timeZone: string;
};

export interface ConnectionStateStore {
  /** The calendar exists: store it and start writing (status active). */
  saveCalendar(input: { calendarId: string; calendarName: string; ownerEmail: string | null; recreated: boolean }): Promise<void>;
  setError(code: GoogleCalendarConnectionError | null): Promise<void>;
  markSynced(at: Date): Promise<void>;
  markReauthRequired(): Promise<void>;
}

/** queue: what is waiting. reconcile: everything in the window too. force: and write it all again. */
export type SyncMode = "queue" | "reconcile" | "reconcile_force_near" | "force_all";

export type SyncOutcome =
  | { readonly ran: true; readonly result: EngineResult; readonly queued: number; readonly calendarMade: boolean }
  | { readonly ran: false; readonly reason: "reauth_required" | "calendar_failed" | "error" };

export async function syncConnectionWith(input: {
  state: ConnectionState;
  stateStore: ConnectionStateStore;
  store: GoogleCalendarSyncStore;
  api: GoogleCalendarApi;
  /** Null when the person's role no longer allows the choice. */
  filter: GoogleCalendarScopeFilter | null;
  window: CalendarFeedWindow;
  jobUrl: (jobId: string) => string;
  mode: SyncMode;
  deadline: Date;
  maxItems: number;
  now?: () => Date;
}): Promise<SyncOutcome> {
  const now = input.now ?? (() => new Date());
  let calendarId = input.state.calendarId;
  let mode = input.mode;
  let calendarMade = false;

  try {
    // A fresh sign-in has no calendar yet; a person who connected again may
    // still have theirs. Use it when Google still has it, else make one.
    if (input.state.status === "setup" || !calendarId) {
      const existing = calendarId ? await input.api.getCalendar(calendarId) : null;
      if (existing && calendarId) {
        const ownerEmail = await input.api.readOwnerEmail(calendarId);
        await input.stateStore.saveCalendar({ calendarId, calendarName: input.state.calendarName, ownerEmail, recreated: false });
      } else {
        const made = await input.api.insertCalendar({
          summary: input.state.calendarName,
          description: "Jobs from Altair. Change jobs in Altair; this calendar follows.",
          timeZone: input.state.timeZone,
        });
        const ownerEmail = made.ownerEmail ?? (await input.api.readOwnerEmail(made.id));
        // An old calendar that is gone: nothing Altair remembered about it applies.
        if (calendarId) await input.store.replaceCalendar(made.id);
        await input.stateStore.saveCalendar({ calendarId: made.id, calendarName: input.state.calendarName, ownerEmail, recreated: false });
        calendarId = made.id;
        calendarMade = true;
      }
      // Everything in the window goes in on the first run.
      if (mode === "queue") mode = "reconcile";
    }
  } catch (error) {
    if (isGoogleCalendarError(error) && error.kind === "auth") {
      await input.stateStore.markReauthRequired();
      return { ran: false, reason: "reauth_required" };
    }
    await input.stateStore.setError("calendar_failed");
    return { ran: false, reason: "calendar_failed" };
  }

  let queued = 0;
  if (mode !== "queue" || !input.filter) {
    queued = await enqueueReconcile({
      store: input.store,
      filter: input.filter,
      window: input.window,
      now: now(),
      forceNearTerm: mode === "reconcile_force_near",
      forceAll: mode === "force_all",
    });
  }

  let result: EngineResult;
  try {
    result = await runGoogleCalendarQueue({
      store: input.store,
      api: input.api,
      connection: {
        id: input.state.id,
        companyId: input.state.companyId,
        userId: input.state.userId,
        calendarId: calendarId!,
        calendarName: input.state.calendarName,
        timeZone: input.state.timeZone,
      },
      filter: input.filter,
      window: input.window,
      jobUrl: input.jobUrl,
      deadline: input.deadline,
      maxItems: input.maxItems,
      now,
    });
  } catch (error) {
    if (isGoogleCalendarError(error) && error.kind === "auth") {
      await input.stateStore.markReauthRequired();
      return { ran: false, reason: "reauth_required" };
    }
    await input.stateStore.setError("unavailable");
    return { ran: false, reason: "error" };
  }

  if (result.stoppedBecause === "auth") {
    await input.stateStore.markReauthRequired();
    return { ran: false, reason: "reauth_required" };
  }
  // A calendar deleted in Google and made again mid-run was stored by the
  // engine (store.replaceCalendar), which also sets the card's notice.
  await input.stateStore.setError(
    !input.filter
      ? "scope_not_allowed"
      : result.stoppedBecause === "rate_limit"
        ? "rate_limit"
        : result.stoppedBecause === "server" || result.stoppedBecause === "calendar_gone"
          ? "unavailable"
          : null,
  );
  await input.stateStore.markSynced(now());
  return { ran: true, result, queued, calendarMade };
}

/**
 * Disconnect, in the order that keeps the promise: delete the Altair jobs
 * calendar while the keys still work (if the person asked), revoke the keys
 * at Google, then purge everything Altair kept. The purge happens even when
 * Google does not answer.
 */
export async function disconnectWith(input: {
  calendarId: string | null;
  deleteCalendar: boolean;
  api: GoogleCalendarApi | null;
  revoke: () => Promise<boolean>;
  purge: (options: { forgetCalendar: boolean }) => Promise<void>;
}): Promise<{ calendarDeleted: boolean; revoked: boolean }> {
  let calendarDeleted = false;
  if (input.deleteCalendar && input.calendarId && input.api) {
    try {
      await input.api.deleteCalendar(input.calendarId);
      calendarDeleted = true;
    } catch {
      // The keys were already refused, or Google is down. The card tells the
      // person to delete it in Google themselves.
    }
  }
  let revoked = false;
  try {
    revoked = await input.revoke();
  } catch {
    revoked = false;
  }
  await input.purge({ forgetCalendar: input.deleteCalendar });
  return { calendarDeleted, revoked };
}
