"use client";

import { createContext } from "react";
import { Check } from "lucide-react";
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
/** The start screen's body: wider than a question screen, so its two columns fit (see StartScreenLayout). */
export const guideBodyStart = "mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8";
export const guideStartNote = "mt-3 text-[13px] leading-relaxed text-stone-600";

/**
 * The start screen: what the tool asks, what you get, and the two buttons.
 *
 * ============ WHY TWO COLUMNS (owner, 2026-12-12) ============
 * On a laptop the start screen stacked the heading, the three "you get"
 * lines, the note and the buttons in one 42rem column, about 440px, and the
 * page hero stacked above it, so "Start with my numbers" sat at or under the
 * bottom edge of the screen on every guided calculator. The owner wanted the
 * words kept and the tool brought up. From sm the same pieces sit in two
 * columns: the heading, the buttons and the note on the left, the "you get"
 * list on the right; the buttons now come before the note. A phone keeps one
 * column in the order it had: heading, list, buttons, note.
 */
export function StartScreenLayout({
  intro,
  get,
  actions,
  footer,
}: {
  /** Eyebrow, the heading and the "Answer N questions" line. */
  readonly intro: React.ReactNode;
  /** What you get, one line each. */
  readonly get: readonly string[];
  /** The buttons and the note under them. */
  readonly actions: React.ReactNode;
  /** Anything that spans both columns under the rest. */
  readonly footer?: React.ReactNode;
}) {
  return (
    <div className="sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] sm:items-center sm:gap-x-10 sm:gap-y-5">
      <div className="sm:col-start-1 sm:row-start-1">{intro}</div>
      <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0">
        {get.map((item) => (
          <li key={item} className="flex items-start gap-3 py-2.5 text-[15px] leading-snug text-stone-800">
            <Check aria-hidden="true" className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#A4823A]" />
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-5 sm:col-start-1 sm:row-start-2 sm:mt-0">{actions}</div>
      {footer ? <div className="mt-6 sm:col-span-2 sm:mt-1">{footer}</div> : null}
    </div>
  );
}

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
