"use client";

import { Check } from "lucide-react";

/**
 * The moment between "saved" and the new record's own page.
 *
 * After a customer, job, estimate or invoice is created the list page sends
 * the browser to that record. Until the next page arrives (a second or two,
 * longer on a slow connection) the list is still on screen, and it used to
 * show its old state: "0 customers" above the customer just added, or "No
 * jobs scheduled for today" straight after booking one for tomorrow. A new
 * owner read that as "it did not save" (walk-through, 2026-12-09).
 *
 * This covers the list for that moment and says what happened and what is
 * about to happen. It unmounts with the page, so it needs no timer; `label`
 * null renders nothing.
 */
export function SavedHandOff({ label }: { readonly label: string | null }) {
  if (!label) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="saved-hand-off"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#f3ede1]/85 px-6 backdrop-blur-[2px]"
    >
      <div className="flex max-w-sm items-center gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-4 shadow-lg">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-stone-900">Saved</p>
          <p className="truncate text-sm text-stone-600">Opening {label}…</p>
        </div>
      </div>
    </div>
  );
}
