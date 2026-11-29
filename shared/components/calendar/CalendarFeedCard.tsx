"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CalendarDays, Link2 } from "lucide-react";
import {
  resetCalendarFeedAction,
  saveCalendarFeedAction,
  type CalendarFeedActionResult,
} from "@/app/actions/calendar-feed";
import { CalendarScopePicker, sameCalendarChoice } from "@/shared/components/calendar/CalendarScopePicker";
import { GoogleCalendarSection } from "@/shared/components/calendar/GoogleCalendarSection";
import { SettingsAlertBanner } from "@/shared/components/settings/SettingsAlertBanner";
import { buttonClassName } from "@/shared/design-system/components/button-styles";
import { StatusPill } from "@/shared/design-system/components/StatusPill";
import {
  CALENDAR_FEED_REFRESH_NOTE,
  type CalendarFeedChoice,
  type CalendarFeedLinkView,
  type CalendarFeedPanelView,
} from "@/shared/types/calendar-feed";
import type {
  GoogleCalendarFlash,
  GoogleCalendarPanelView,
  GoogleCalendarReturnPath,
} from "@/shared/types/google-calendar";

/**
 * The Calendar card: a person's Altair jobs in the calendar app on their
 * phone, two ways.
 *
 *   1. Connect Google Calendar (GoogleCalendarSection): Altair writes the
 *      jobs into a calendar it made in the person's Google account, within
 *      seconds. Shown only where it is configured.
 *   2. The calendar link (below): a private address any calendar app can
 *      subscribe to, which the app re-reads on its own schedule.
 *
 * Shown on Settings > Integrations (owners and admins), on Schedule >
 * Add to my calendar in the office app, and on the technician app's
 * Schedule. The page works out the state on the server; the actions check
 * permission themselves, so this is presentation, not authorisation.
 */

type Flash = { tone: "success" | "error" | "info"; message: string } | null;

type GoogleProps = {
  /** The Google half; "hidden" when it is not configured here. */
  google?: GoogleCalendarPanelView;
  /** The word the Google sign-in came back with, if any. */
  googleFlash?: GoogleCalendarFlash | null;
  /** The page the card is on, so the Google sign-in comes back to it. */
  returnTo?: GoogleCalendarReturnPath;
};

const linkButtonClass =
  "text-xs font-semibold text-altair-ink underline decoration-altair-border-strong underline-offset-2 hover:decoration-altair-ink disabled:opacity-60";

function Shell({
  status,
  children,
}: {
  status: { label: string; tone: "success" | "neutral" | "warning" | "danger" } | null;
  children: React.ReactNode;
}) {
  return (
    <div
      data-testid="integration-calendar"
      className="min-w-0 rounded-2xl border border-altair-border bg-altair-paper-elevated px-4 py-3.5"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-altair-brass" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-sm font-semibold text-altair-ink">Calendar</h3>
            {status ? (
              <StatusPill tone={status.tone} size="sm">
                {status.label}
              </StatusPill>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs leading-5 text-altair-ink-secondary">
            See your Altair jobs in the calendar app on your phone: Google Calendar, Apple Calendar or Outlook. It only shows jobs. Nothing you change there comes back to Altair.
          </p>
          {children}
        </div>
      </div>
    </div>
  );
}

function googleStatus(google: GoogleCalendarPanelView | undefined) {
  if (google?.kind !== "connected") return null;
  if (google.status === "reauth_required") return { label: "Google needs you", tone: "warning" as const };
  if (google.attention.length > 0) return { label: "Needs attention", tone: "warning" as const };
  return { label: "Google Calendar connected", tone: "success" as const };
}

function GoogleBlock({ google, googleFlash, returnTo }: GoogleProps) {
  if (!google || google.kind === "hidden") return null;
  return <GoogleCalendarSection view={google} flash={googleFlash ?? null} returnTo={returnTo ?? "/settings/integrations"} />;
}

export function CalendarFeedCard({ view, ...google }: { view: CalendarFeedPanelView } & GoogleProps) {
  if (view.kind === "unavailable") {
    return (
      <Shell status={{ label: "Not available", tone: "neutral" }}>
        <p className="mt-2 text-xs leading-5 text-altair-ink-muted">Calendar links are not available yet.</p>
      </Shell>
    );
  }
  if (view.kind === "not_allowed") {
    return (
      <Shell status={null}>
        <p className="mt-2 text-xs leading-5 text-altair-ink-muted">
          Your role has no jobs to put on a calendar.
        </p>
      </Shell>
    );
  }
  if (view.kind === "error") {
    return (
      <Shell status={googleStatus(google.google) ?? { label: "Could not load", tone: "warning" }}>
        <GoogleBlock {...google} />
        <SettingsAlertBanner tone="error" className="mt-2">
          Your calendar link could not be loaded. Reload the page to try again.
        </SettingsAlertBanner>
      </Shell>
    );
  }
  return <ReadyCard view={view} {...google} />;
}

function ReadyCard({ view, ...google }: { view: Extract<CalendarFeedPanelView, { kind: "ready" }> } & GoogleProps) {
  const ids = { url: useId(), heading: useId() };
  const urlInput = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [link, setLink] = useState<CalendarFeedLinkView | null>(view.link);
  const [choice, setChoice] = useState<CalendarFeedChoice>(
    view.link ? { scope: view.link.scope, technicianId: view.link.technicianId } : view.defaultChoice,
  );
  const [flash, setFlash] = useState<Flash>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);

  const savedChoice = link ? { scope: link.scope, technicianId: link.technicianId } : null;
  const choiceChanged = savedChoice ? !sameCalendarChoice(savedChoice, choice) : false;
  const needsTechnician = choice.scope === "technician" && !choice.technicianId;
  const googleShown = Boolean(google.google && google.google.kind !== "hidden");

  function apply(result: CalendarFeedActionResult) {
    if (result.error) {
      setFlash({ tone: "error", message: result.error });
      return;
    }
    if (result.link) {
      setLink(result.link);
      setChoice({ scope: result.link.scope, technicianId: result.link.technicianId });
    }
    setCopied(false);
    setFlash(result.notice ? { tone: "success", message: result.notice } : null);
  }

  function save() {
    setFlash(null);
    startTransition(async () => {
      try {
        apply(await saveCalendarFeedAction(choice));
      } catch {
        setFlash({ tone: "error", message: "Your calendar link could not be saved. Try again in a minute." });
      }
    });
  }

  function reset() {
    setFlash(null);
    setConfirmReset(false);
    const keep = savedChoice ?? choice;
    startTransition(async () => {
      try {
        apply(await resetCalendarFeedAction(keep));
      } catch {
        setFlash({ tone: "error", message: "Your calendar link could not be saved. Try again in a minute." });
      }
    });
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.feedUrl);
      setCopied(true);
      setFlash(null);
    } catch {
      urlInput.current?.select();
      setFlash({ tone: "info", message: "Copying did not work here. The link is selected: copy it yourself, or press and hold it." });
    }
  }

  const status =
    googleStatus(google.google) ??
    (link ? { label: "Link ready", tone: "success" as const } : { label: "No link yet", tone: "neutral" as const });

  return (
    <Shell status={status}>
      <GoogleBlock {...google} />

      <section
        aria-labelledby={ids.heading}
        className={googleShown ? "mt-3 min-w-0 rounded-xl border border-altair-border bg-altair-paper px-3.5 py-3" : "min-w-0"}
      >
        {googleShown ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-altair-brass" aria-hidden="true" />
            <h4 id={ids.heading} className="text-sm font-semibold text-altair-ink">
              Calendar link (any app, updates every few hours)
            </h4>
          </div>
        ) : (
          <h4 id={ids.heading} className="sr-only">
            Calendar link
          </h4>
        )}

        {flash ? (
          <SettingsAlertBanner tone={flash.tone} className="mt-2">
            {flash.message}
          </SettingsAlertBanner>
        ) : null}

        <CalendarScopePicker
          legend="What it shows"
          access={view.access}
          technicians={view.technicians}
          choice={choice}
          savedTechnicianId={savedChoice?.technicianId ?? null}
          disabled={pending}
          onChange={setChoice}
          note="Changing this keeps the same link. Your calendar shows the new jobs the next time it checks."
        />

        {!link ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              onClick={save}
              disabled={pending || needsTechnician}
              className={buttonClassName(googleShown ? "secondary" : "primary", "sm", "w-full sm:w-auto")}
            >
              {pending ? "Making your link…" : "Make my calendar link"}
            </button>
            <span className="text-xs text-altair-ink-muted">Only you get this link. It shows jobs from the last 30 days and the next 6 months.</span>
          </div>
        ) : (
          <>
            {choiceChanged ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={pending || needsTechnician}
                  className={buttonClassName("primary", "sm", "w-full sm:w-auto")}
                >
                  {pending ? "Saving…" : "Save what it shows"}
                </button>
                <span className="text-xs text-altair-ink-muted">The link stays the same.</span>
              </div>
            ) : null}

            <div className="mt-3 grid min-w-0 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <a
                href={link.googleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClassName(googleShown ? "secondary" : "primary", "sm", "w-full sm:w-auto")}
              >
                Add to Google Calendar
              </a>
              <a href={link.webcalUrl} className={buttonClassName("secondary", "sm", "w-full sm:w-auto")}>
                Add to iPhone / Apple Calendar
              </a>
              <button
                type="button"
                onClick={copy}
                className={buttonClassName("secondary", "sm", "w-full sm:w-auto")}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>

            <label htmlFor={ids.url} className="mt-2.5 block text-[11px] font-semibold text-altair-ink-muted">
              Your link, for Outlook or any other calendar (use “Add calendar from internet” or “Subscribe”)
            </label>
            <input
              id={ids.url}
              ref={urlInput}
              readOnly
              value={link.feedUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1 w-full min-w-0 truncate rounded-lg border border-altair-border bg-altair-paper-subtle px-2.5 py-1.5 font-mono text-[11px] text-altair-ink-secondary"
            />

            <p className="mt-2.5 text-xs leading-5 text-altair-ink-secondary">{CALENDAR_FEED_REFRESH_NOTE}</p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-altair-border/60 pt-2.5">
              {confirmReset ? (
                <>
                  <p className="w-full text-xs leading-5 text-altair-ink">
                    Reset your link? The old link stops working, and any calendar using it stops showing jobs. You then add the new link again.
                  </p>
                  <button type="button" disabled={pending} onClick={reset} className={buttonClassName("destructive", "sm")}>
                    Yes, reset it
                  </button>
                  <button type="button" disabled={pending} onClick={() => setConfirmReset(false)} className={buttonClassName("quiet", "sm")}>
                    Keep this link
                  </button>
                </>
              ) : (
                <>
                  <button type="button" disabled={pending} onClick={() => setConfirmReset(true)} className={linkButtonClass}>
                    Reset link
                  </button>
                  <span className="text-[11px] leading-5 text-altair-ink-muted">
                    Anyone with this link can see these jobs. Reset it if it was shared by mistake.
                  </span>
                </>
              )}
            </div>
          </>
        )}
      </section>
    </Shell>
  );
}
