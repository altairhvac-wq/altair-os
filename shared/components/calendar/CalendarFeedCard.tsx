"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CalendarDays } from "lucide-react";
import {
  resetCalendarFeedAction,
  saveCalendarFeedAction,
  type CalendarFeedActionResult,
} from "@/app/actions/calendar-feed";
import { SettingsAlertBanner } from "@/shared/components/settings/SettingsAlertBanner";
import { buttonClassName } from "@/shared/design-system/components/button-styles";
import {
  fieldLabelClass,
  fieldRadioClass,
  fieldSelectClass,
} from "@/shared/design-system/components/field-styles";
import { StatusPill } from "@/shared/design-system/components/StatusPill";
import {
  CALENDAR_FEED_REFRESH_NOTE,
  CALENDAR_FEED_SCOPE_LABELS,
  CALENDAR_FEED_SCOPES,
  type CalendarFeedChoice,
  type CalendarFeedLinkView,
  type CalendarFeedPanelView,
  type CalendarFeedScope,
} from "@/shared/types/calendar-feed";

/**
 * "Add to my calendar": the person's own private calendar link.
 *
 * Shown on Settings > Integrations (owners and admins), on Schedule >
 * Add to my calendar in the office app, and on the technician app's
 * Schedule. The page works out the state on the server; the actions check
 * permission themselves, so this is presentation, not authorisation.
 */

type Flash = { tone: "success" | "error" | "info"; message: string } | null;

const linkButtonClass =
  "text-xs font-semibold text-altair-ink underline decoration-altair-border-strong underline-offset-2 hover:decoration-altair-ink disabled:opacity-60";

const SCOPE_HINTS: Record<CalendarFeedScope, string> = {
  mine: "The jobs assigned to you.",
  all: "Every scheduled job in the company.",
  technician: "The jobs assigned to one person.",
};

function sameChoice(left: CalendarFeedChoice, right: CalendarFeedChoice): boolean {
  return left.scope === right.scope && (left.technicianId ?? null) === (right.technicianId ?? null);
}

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

export function CalendarFeedCard({ view }: { view: CalendarFeedPanelView }) {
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
      <Shell status={{ label: "Could not load", tone: "warning" }}>
        <SettingsAlertBanner tone="error" className="mt-2">
          Your calendar link could not be loaded. Reload the page to try again.
        </SettingsAlertBanner>
      </Shell>
    );
  }
  return <ReadyCard view={view} />;
}

function ReadyCard({ view }: { view: Extract<CalendarFeedPanelView, { kind: "ready" }> }) {
  const ids = { scope: useId(), technician: useId(), url: useId() };
  const urlInput = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [link, setLink] = useState<CalendarFeedLinkView | null>(view.link);
  const [choice, setChoice] = useState<CalendarFeedChoice>(
    view.link ? { scope: view.link.scope, technicianId: view.link.technicianId } : view.defaultChoice,
  );
  const [flash, setFlash] = useState<Flash>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);

  const scopes = CALENDAR_FEED_SCOPES.filter(
    (scope) => view.access[scope] && (scope !== "technician" || view.technicians.length > 0),
  );
  const savedChoice = link ? { scope: link.scope, technicianId: link.technicianId } : null;
  const choiceChanged = savedChoice ? !sameChoice(savedChoice, choice) : false;
  const needsTechnician = choice.scope === "technician" && !choice.technicianId;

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

  return (
    <Shell status={link ? { label: "Link ready", tone: "success" } : { label: "No link yet", tone: "neutral" }}>
      {flash ? (
        <SettingsAlertBanner tone={flash.tone} className="mt-2">
          {flash.message}
        </SettingsAlertBanner>
      ) : null}

      {scopes.length > 1 ? (
        <fieldset className="mt-3 min-w-0" aria-describedby={ids.scope}>
          <legend className={fieldLabelClass}>What it shows</legend>
          <div className="mt-1.5 grid min-w-0 gap-2 sm:grid-cols-3">
            {scopes.map((scope) => (
              <label
                key={scope}
                className={`flex min-w-0 cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${choice.scope === scope ? "border-altair-ink" : "border-altair-border"}`}
              >
                <input
                  type="radio"
                  name={ids.scope}
                  className={`${fieldRadioClass} mt-0.5`}
                  checked={choice.scope === scope}
                  disabled={pending}
                  onChange={() =>
                    setChoice({
                      scope,
                      technicianId:
                        scope === "technician"
                          ? (savedChoice?.technicianId ?? view.technicians[0]?.id ?? null)
                          : null,
                    })
                  }
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-altair-ink">{CALENDAR_FEED_SCOPE_LABELS[scope]}</span>
                  <span className="block text-xs leading-5 text-altair-ink-secondary">{SCOPE_HINTS[scope]}</span>
                </span>
              </label>
            ))}
          </div>
          {choice.scope === "technician" ? (
            <div className="mt-2 min-w-0">
              <label htmlFor={ids.technician} className={fieldLabelClass}>
                Technician
              </label>
              <select
                id={ids.technician}
                className={`${fieldSelectClass} mt-1.5 w-full max-w-sm`}
                value={choice.technicianId ?? ""}
                disabled={pending}
                onChange={(event) => setChoice({ scope: "technician", technicianId: event.target.value || null })}
              >
                {view.technicians.map((technician) => (
                  <option key={technician.id} value={technician.id}>
                    {technician.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <p id={ids.scope} className="sr-only">
            Changing this keeps the same link. Your calendar shows the new jobs the next time it checks.
          </p>
        </fieldset>
      ) : scopes.length === 1 ? (
        <p className="mt-2 text-xs leading-5 text-altair-ink-secondary">
          Shows: <b className="font-semibold text-altair-ink">{CALENDAR_FEED_SCOPE_LABELS[scopes[0]!]}</b>, {SCOPE_HINTS[scopes[0]!].toLowerCase()}
        </p>
      ) : null}

      {!link ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            onClick={save}
            disabled={pending || needsTechnician}
            className={buttonClassName("primary", "sm", "w-full sm:w-auto")}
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
              className={buttonClassName("primary", "sm", "w-full sm:w-auto")}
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
    </Shell>
  );
}
