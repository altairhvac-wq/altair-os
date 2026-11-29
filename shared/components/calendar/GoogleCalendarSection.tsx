"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Zap } from "lucide-react";
import {
  disconnectGoogleCalendarAction,
  retryGoogleCalendarAttentionAction,
  saveGoogleCalendarChoiceAction,
  startGoogleCalendarConnectAction,
  syncGoogleCalendarNowAction,
  type GoogleCalendarActionResult,
} from "@/app/actions/google-calendar";
import { CalendarScopePicker, sameCalendarChoice } from "@/shared/components/calendar/CalendarScopePicker";
import { SettingsAlertBanner } from "@/shared/components/settings/SettingsAlertBanner";
import { buttonClassName } from "@/shared/design-system/components/button-styles";
import { fieldCheckboxClass } from "@/shared/design-system/components/field-styles";
import { StatusPill } from "@/shared/design-system/components/StatusPill";
import { CALENDAR_FEED_SCOPE_LABELS, type CalendarFeedChoice } from "@/shared/types/calendar-feed";
import {
  GOOGLE_CALENDAR_FLASH_TEXT,
  GOOGLE_CALENDAR_ONE_WAY_NOTE,
  type GoogleCalendarFlash,
  type GoogleCalendarPanelView,
  type GoogleCalendarReturnPath,
} from "@/shared/types/google-calendar";

/**
 * "Instant: Connect Google Calendar", the first option on the calendar card.
 *
 * One way: Altair writes the person's jobs into one calendar it made in
 * their Google account, within seconds of a change. Nothing comes back from
 * Google. The page works out the state on the server
 * (lib/google-calendar/panel.ts); every action checks permission itself, so
 * this is presentation, not authorisation.
 */

type Flash = { tone: "success" | "error" | "info"; message: string } | null;

type Visible = Exclude<GoogleCalendarPanelView, { kind: "hidden" }>;

export function GoogleCalendarSection({
  view,
  flash: initialFlash,
  returnTo,
}: {
  view: Visible;
  flash: GoogleCalendarFlash | null;
  returnTo: GoogleCalendarReturnPath;
}) {
  const [flash, setFlash] = useState<Flash>(initialFlash ? GOOGLE_CALENDAR_FLASH_TEXT[initialFlash] : null);

  // The word the sign-in came back with is shown once: take it out of the
  // address so a reload or a later visit does not show it again.
  useEffect(() => {
    if (!initialFlash) return;
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has("google_calendar")) return;
      url.searchParams.delete("google_calendar");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Leaving the word in the address is harmless.
    }
  }, [initialFlash]);

  return (
    <section aria-labelledby="google-calendar-heading" className="mt-3 min-w-0 rounded-xl border border-altair-border bg-altair-paper px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Zap className="h-3.5 w-3.5 shrink-0 text-altair-brass" aria-hidden="true" />
        <h4 id="google-calendar-heading" className="text-sm font-semibold text-altair-ink">
          Instant: Connect Google Calendar
        </h4>
        {view.kind === "not_connected" ? (
          <StatusPill tone="info" size="sm">
            Recommended for Google users
          </StatusPill>
        ) : null}
      </div>

      {flash ? (
        <SettingsAlertBanner tone={flash.tone} className="mt-2">
          {flash.message}
        </SettingsAlertBanner>
      ) : null}

      {view.kind === "error" ? (
        <SettingsAlertBanner tone="error" className="mt-2">
          Your Google Calendar connection could not be loaded. Reload the page to try again.
        </SettingsAlertBanner>
      ) : view.kind === "not_connected" ? (
        <NotConnected view={view} returnTo={returnTo} setFlash={setFlash} />
      ) : (
        <Connected view={view} returnTo={returnTo} setFlash={setFlash} />
      )}
    </section>
  );
}

function useActionRunner(setFlash: (flash: Flash) => void) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<GoogleCalendarActionResult>, failure: string) {
    setFlash(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) setFlash({ tone: "error", message: result.error });
        else if (result.notice) setFlash({ tone: "success", message: result.notice });
        router.refresh();
      } catch {
        setFlash({ tone: "error", message: failure });
      }
    });
  }
  return { pending, run, startTransition };
}

function NotConnected({
  view,
  returnTo,
  setFlash,
}: {
  view: Extract<Visible, { kind: "not_connected" }>;
  returnTo: GoogleCalendarReturnPath;
  setFlash: (flash: Flash) => void;
}) {
  const [choice, setChoice] = useState<CalendarFeedChoice>(view.defaultChoice);
  const [pending, startTransition] = useTransition();
  const needsTechnician = choice.scope === "technician" && !choice.technicianId;

  function connect() {
    setFlash(null);
    startTransition(async () => {
      try {
        const result = await startGoogleCalendarConnectAction({ choice, returnTo });
        if (result.url) {
          window.location.assign(result.url);
          return;
        }
        setFlash({ tone: "error", message: result.error ?? "Google Calendar could not be connected. Try again in a minute." });
      } catch {
        setFlash({ tone: "error", message: "Google Calendar could not be connected. Try again in a minute." });
      }
    });
  }

  return (
    <>
      <p className="mt-1.5 text-xs leading-5 text-altair-ink-secondary">
        Altair makes a calendar called “Altair jobs” in your Google account and puts your jobs in it within seconds of a
        change. It can only touch that one calendar, never your others. {GOOGLE_CALENDAR_ONE_WAY_NOTE}
      </p>
      <CalendarScopePicker
        legend="Jobs to show in Google"
        access={view.access}
        technicians={view.technicians}
        choice={choice}
        disabled={pending}
        onChange={setChoice}
      />
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          type="button"
          onClick={connect}
          disabled={pending || needsTechnician}
          className={buttonClassName("primary", "sm", "w-full sm:w-auto")}
        >
          {pending ? "Opening Google…" : "Connect Google Calendar"}
        </button>
        <span className="text-xs text-altair-ink-muted">You sign in with Google next. Only you see your connection.</span>
      </div>
    </>
  );
}

function Connected({
  view,
  returnTo,
  setFlash,
}: {
  view: Extract<Visible, { kind: "connected" }>;
  returnTo: GoogleCalendarReturnPath;
  setFlash: (flash: Flash) => void;
}) {
  const ids = { deleteCalendar: useId() };
  const { pending, run, startTransition } = useActionRunner(setFlash);
  const [choice, setChoice] = useState<CalendarFeedChoice>(view.choice);
  const [editingChoice, setEditingChoice] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [deleteCalendar, setDeleteCalendar] = useState(true);
  const choiceChanged = !sameCalendarChoice(choice, view.choice);
  const needsTechnician = choice.scope === "technician" && !choice.technicianId;

  const where = view.connectedEmail ? `in ${view.connectedEmail}` : "in your Google account";
  // The calendar is called "Altair jobs · <company>"; the line says it short.
  const calendarLabel = "Altair jobs calendar";
  const showsLabel =
    view.choice.scope === "technician" && view.technicianName
      ? `${view.technicianName}'s jobs`
      : CALENDAR_FEED_SCOPE_LABELS[view.choice.scope];

  function reconnect() {
    setFlash(null);
    startTransition(async () => {
      try {
        const result = await startGoogleCalendarConnectAction({ choice: view.choice, returnTo });
        if (result.url) {
          window.location.assign(result.url);
          return;
        }
        setFlash({ tone: "error", message: result.error ?? "Google Calendar could not be connected. Try again in a minute." });
      } catch {
        setFlash({ tone: "error", message: "Google Calendar could not be connected. Try again in a minute." });
      }
    });
  }

  return (
    <>
      {view.status === "reauth_required" ? (
        <SettingsAlertBanner tone="warning" className="mt-2">
          Google stopped letting Altair into your Altair jobs calendar (access was removed in your Google account, or it
          ran out). Your calendar is not being updated. Connect again to fix it.
        </SettingsAlertBanner>
      ) : null}

      <p className="mt-1.5 text-sm font-semibold leading-6 text-altair-ink" data-testid="google-calendar-status">
        {view.status === "setup" ? (
          <>Connected · making the {calendarLabel} {where}…</>
        ) : view.status === "reauth_required" ? (
          <>Needs you to connect again · {calendarLabel} {where}</>
        ) : (
          <>
            Connected · {calendarLabel} {where}
            {view.lastSyncedLabel ? <> · last synced {view.lastSyncedLabel}</> : null}
          </>
        )}
      </p>
      <p className="text-xs leading-5 text-altair-ink-secondary">
        Shows <b className="font-semibold text-altair-ink">{showsLabel}</b>.{" "}
        {view.waiting > 0 ? `${view.waiting} ${view.waiting === 1 ? "change is" : "changes are"} on the way. ` : null}
        {GOOGLE_CALENDAR_ONE_WAY_NOTE} An event changed or deleted in Google is put back.
      </p>

      {view.calendarRecreated && view.status !== "reauth_required" ? (
        <SettingsAlertBanner tone="info" className="mt-2">
          The Altair jobs calendar was removed in Google, so Altair made a new one and put your jobs back in it.
        </SettingsAlertBanner>
      ) : null}
      {view.connectionError && view.status !== "reauth_required" ? (
        <SettingsAlertBanner tone="warning" className="mt-2">
          {view.connectionError}
        </SettingsAlertBanner>
      ) : null}

      {view.attention.length > 0 ? (
        <div className="mt-2.5 min-w-0 rounded-lg border border-altair-warning/30 bg-altair-warning-surface px-3 py-2.5" data-testid="google-calendar-attention">
          <p className="text-xs font-semibold text-altair-ink">Needs attention</p>
          <ul className="mt-1 space-y-1">
            {view.attention.map((item) => (
              <li key={item.jobId} className="min-w-0 text-xs leading-5 text-altair-ink-secondary">
                <span className="font-semibold text-altair-ink">{item.label}</span>: {item.reason}
              </li>
            ))}
          </ul>
          {view.attentionMore > 0 ? (
            <p className="mt-1 text-xs text-altair-ink-muted">And {view.attentionMore} more.</p>
          ) : null}
          <button
            type="button"
            disabled={pending}
            onClick={() => run(retryGoogleCalendarAttentionAction, "That did not work. Try again in a minute.")}
            className={buttonClassName("secondary", "sm", "mt-2 w-full sm:w-auto")}
          >
            Try again
          </button>
        </div>
      ) : null}

      {editingChoice ? (
        <>
          <CalendarScopePicker
            legend="Jobs to show in Google"
            access={view.access}
            technicians={view.technicians}
            choice={choice}
            savedTechnicianId={view.choice.technicianId}
            disabled={pending}
            onChange={setChoice}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pending || !choiceChanged || needsTechnician}
              onClick={() =>
                run(async () => {
                  const result = await saveGoogleCalendarChoiceAction(choice);
                  if (!result.error) setEditingChoice(false);
                  return result;
                }, "That did not work. Try again in a minute.")
              }
              className={buttonClassName("primary", "sm", "w-full sm:w-auto")}
            >
              {pending ? "Saving…" : "Save what it shows"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setChoice(view.choice);
                setEditingChoice(false);
              }}
              className={buttonClassName("quiet", "sm", "w-full sm:w-auto")}
            >
              Cancel
            </button>
          </div>
        </>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-altair-border/60 pt-2.5">
        {confirmDisconnect ? (
          <div className="w-full min-w-0">
            <p className="text-xs leading-5 text-altair-ink">
              Disconnect Google Calendar? Altair stops updating it at once and deletes its access to your Google account.
            </p>
            <label htmlFor={ids.deleteCalendar} className="mt-2 flex min-w-0 cursor-pointer items-start gap-2 text-xs leading-5 text-altair-ink">
              <input
                id={ids.deleteCalendar}
                type="checkbox"
                className={`${fieldCheckboxClass} mt-0.5`}
                checked={deleteCalendar}
                disabled={pending || view.status === "reauth_required"}
                onChange={(event) => setDeleteCalendar(event.target.checked)}
              />
              <span>
                Also delete the Altair jobs calendar from my Google account
                {view.status === "reauth_required" ? " (connect again first, or delete it in Google Calendar)" : null}
              </span>
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  run(
                    () => disconnectGoogleCalendarAction({ deleteCalendar: deleteCalendar && view.status !== "reauth_required" }),
                    "The disconnect did not finish. Try again.",
                  )
                }
                className={buttonClassName("destructive", "sm")}
              >
                {pending ? "Disconnecting…" : "Yes, disconnect"}
              </button>
              <button type="button" disabled={pending} onClick={() => setConfirmDisconnect(false)} className={buttonClassName("quiet", "sm")}>
                Keep it connected
              </button>
            </div>
          </div>
        ) : (
          <>
            {view.status === "reauth_required" ? (
              <button type="button" disabled={pending} onClick={reconnect} className={buttonClassName("primary", "sm", "w-full sm:w-auto")}>
                Connect again
              </button>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() => run(syncGoogleCalendarNowAction, "That did not work. Try again in a minute.")}
                className={buttonClassName("secondary", "sm", "w-full sm:w-auto")}
              >
                {pending ? "Working…" : "Sync now"}
              </button>
            )}
            {!editingChoice && view.status !== "reauth_required" ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => setEditingChoice(true)}
                className={buttonClassName("quiet", "sm", "flex-1 sm:flex-none")}
              >
                Change what it shows
              </button>
            ) : null}
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirmDisconnect(true)}
              className={buttonClassName("quiet", "sm", "flex-1 sm:flex-none")}
            >
              Disconnect
            </button>
          </>
        )}
      </div>
    </>
  );
}
