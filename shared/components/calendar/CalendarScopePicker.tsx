"use client";

import { useId } from "react";
import {
  fieldLabelClass,
  fieldRadioClass,
  fieldSelectClass,
} from "@/shared/design-system/components/field-styles";
import {
  CALENDAR_FEED_SCOPE_LABELS,
  CALENDAR_FEED_SCOPES,
  type CalendarFeedChoice,
  type CalendarFeedScope,
  type CalendarFeedScopeAccess,
  type CalendarFeedTechnicianOption,
} from "@/shared/types/calendar-feed";

/**
 * Which jobs a calendar shows: My jobs / All jobs / One technician's jobs,
 * offering only the choices this person may make. Used by the calendar link
 * and by Connect Google Calendar, so both read the same.
 */

export const CALENDAR_SCOPE_HINTS: Record<CalendarFeedScope, string> = {
  mine: "The jobs assigned to you.",
  all: "Every scheduled job in the company.",
  technician: "The jobs assigned to one person.",
};

export function sameCalendarChoice(left: CalendarFeedChoice, right: CalendarFeedChoice): boolean {
  return left.scope === right.scope && (left.technicianId ?? null) === (right.technicianId ?? null);
}

export function offeredCalendarScopes(
  access: CalendarFeedScopeAccess,
  technicians: readonly CalendarFeedTechnicianOption[],
): CalendarFeedScope[] {
  return CALENDAR_FEED_SCOPES.filter((scope) => access[scope] && (scope !== "technician" || technicians.length > 0));
}

export function CalendarScopePicker({
  legend,
  access,
  technicians,
  choice,
  savedTechnicianId,
  disabled,
  onChange,
  note,
}: {
  legend: string;
  access: CalendarFeedScopeAccess;
  technicians: readonly CalendarFeedTechnicianOption[];
  choice: CalendarFeedChoice;
  savedTechnicianId?: string | null;
  disabled: boolean;
  onChange: (choice: CalendarFeedChoice) => void;
  /** Read to screen readers with the choices. */
  note?: string;
}) {
  const ids = { group: useId(), technician: useId(), note: useId() };
  const scopes = offeredCalendarScopes(access, technicians);

  if (scopes.length === 0) return null;
  if (scopes.length === 1) {
    return (
      <p className="mt-2 text-xs leading-5 text-altair-ink-secondary">
        Shows: <b className="font-semibold text-altair-ink">{CALENDAR_FEED_SCOPE_LABELS[scopes[0]!]}</b>,{" "}
        {CALENDAR_SCOPE_HINTS[scopes[0]!].toLowerCase()}
      </p>
    );
  }

  return (
    <fieldset className="mt-3 min-w-0" aria-describedby={note ? ids.note : undefined}>
      <legend className={fieldLabelClass}>{legend}</legend>
      <div className="mt-1.5 grid min-w-0 gap-2 sm:grid-cols-3">
        {scopes.map((scope) => (
          <label
            key={scope}
            className={`flex min-w-0 cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${choice.scope === scope ? "border-altair-ink" : "border-altair-border"}`}
          >
            <input
              type="radio"
              name={ids.group}
              className={`${fieldRadioClass} mt-0.5`}
              checked={choice.scope === scope}
              disabled={disabled}
              onChange={() =>
                onChange({
                  scope,
                  technicianId: scope === "technician" ? (savedTechnicianId ?? technicians[0]?.id ?? null) : null,
                })
              }
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-altair-ink">{CALENDAR_FEED_SCOPE_LABELS[scope]}</span>
              <span className="block text-xs leading-5 text-altair-ink-secondary">{CALENDAR_SCOPE_HINTS[scope]}</span>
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
            disabled={disabled}
            onChange={(event) => onChange({ scope: "technician", technicianId: event.target.value || null })}
          >
            {technicians.map((technician) => (
              <option key={technician.id} value={technician.id}>
                {technician.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {note ? (
        <p id={ids.note} className="sr-only">
          {note}
        </p>
      ) : null}
    </fieldset>
  );
}
