"use client";

import { createContext } from "react";
import { focusRing } from "@/shared/components/resources/tools/ToolControls";

/**
 * The pieces every guided tool shares: the start screen, one question per
 * screen, then the answer (owner, 2026-12-04: "They need to be crystal clear
 * to someone using them or they won't take the time to actually use it").
 * Used by the Labor Cost Workspace's guide (labor/LaborGuide.tsx) and the
 * calculators' guide (calc/CalcGuide.tsx).
 */

export const guideEyebrow = "text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]";
export const guideHeading = "mt-2 text-[1.6rem] font-semibold leading-[1.15] tracking-tight text-[#0A0A0A] outline-none sm:text-[2rem]";
export const guideHelp = "mt-3 text-[15px] leading-relaxed text-stone-600 sm:text-base";
export const guideBigButton = "min-h-12 w-full px-5 text-[15px] sm:w-auto";
export const guideCard =
  "scroll-mt-24 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_40px_100px_-60px_rgba(28,25,23,0.55)] print:hidden";
export const guideBody = "mx-auto w-full max-w-2xl px-4 py-7 sm:px-8 sm:py-10";

/** One large box for one number, typed as text so clearing it never snaps to 0. */
export function BigNumber({
  id,
  value,
  onChange,
  prefix,
  suffix,
  labelledBy,
  ariaLabel,
  describedBy,
  placeholder,
  invalid,
  first,
}: {
  readonly id?: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly prefix?: string;
  readonly suffix?: string;
  readonly labelledBy?: string;
  readonly ariaLabel?: string;
  readonly describedBy?: string;
  readonly placeholder?: string;
  readonly invalid?: boolean;
  /** The box a keyboard user lands in when this question opens. */
  readonly first?: boolean;
}) {
  return (
    <div
      className={`flex items-center rounded-xl border-2 bg-white transition-colors focus-within:border-[#A4823A] focus-within:ring-2 focus-within:ring-[#C2A05A]/30 ${
        invalid ? "border-red-400" : "border-stone-800"
      }`}
    >
      {prefix ? (
        <span className="pl-4 text-xl font-semibold text-stone-500" aria-hidden="true">
          {prefix}
        </span>
      ) : null}
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        data-first={first ? "" : undefined}
        value={value}
        placeholder={placeholder}
        aria-labelledby={labelledBy}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.target.value.replace(/[^0-9.]/g, ""))}
        className="min-h-14 w-full min-w-0 bg-transparent px-3 py-2 text-2xl font-semibold tabular-nums text-stone-900 outline-none placeholder:font-normal placeholder:text-stone-300"
      />
      {suffix ? (
        <span className="whitespace-nowrap pr-4 text-sm text-stone-500" aria-hidden="true">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

/** "Not sure? Use 25% for now": a way past a question the visitor cannot answer yet. */
export function UseForNow({ label, onClick, note }: { readonly label: string; readonly onClick: () => void; readonly note?: string }) {
  return (
    <p className="mt-3 text-sm leading-relaxed text-stone-600">
      Not sure?{" "}
      <button type="button" onClick={onClick} className={`rounded font-semibold text-[#77591B] underline underline-offset-2 ${focusRing}`}>
        {label}
      </button>
      {note ? <> {note}</> : null}
    </p>
  );
}

/**
 * Set around a guided question's fields. A calculator's own field component
 * reads it and draws itself as one large box (same key, same help text),
 * so the guided screens and the full calculator never describe a field
 * two different ways.
 */
export const GuideFieldContext = createContext<{
  /** Keys still empty after the visitor pressed Next. */
  readonly missing: ReadonlySet<string>;
  /** The key whose box takes the cursor when the question opens. */
  readonly firstKey: string | null;
} | null>(null);

/**
 * After the visitor moves between guided screens: bring the top of the tool
 * back into view, then put the cursor in the first box on a computer. A phone
 * keeps the keyboard closed until the box is tapped, so the question stays
 * readable; there the heading takes focus.
 */
export function settleGuideScreen(card: HTMLElement | null, heading: HTMLElement | null): void {
  if (card) {
    const top = card.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.4) card.scrollIntoView({ block: "start" });
  }
  const box = window.matchMedia("(pointer: fine)").matches ? card?.querySelector<HTMLInputElement>("input[data-first]") : null;
  (box ?? heading)?.focus({ preventScroll: true });
}
