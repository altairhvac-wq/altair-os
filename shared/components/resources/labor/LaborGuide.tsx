"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BarChart3, Check, Link2, Pencil, Plus, Printer, RotateCcw, Save, Trash2 } from "lucide-react";
import { FindHelp, ToolButton, focusRing, rowId } from "@/shared/components/resources/tools/ToolControls";
import { formatMoney } from "@/shared/components/resources/labor/LaborCharts";
import { num, toWorkspaceInput, type LaborState, type NumericKey } from "@/shared/components/resources/labor/labor-state";
import {
  MARKET_RATE_BENCHMARK,
  MARKET_RATE_RANGE,
  sumOverhead,
  sumUnbillable,
  type WorkspaceResult,
} from "@/shared/lib/resources/labor-workspace";
import { RESOURCES_FLAT_RATE_PATH } from "@/shared/lib/resources/catalog";
import { USE_MY_RATE_HASH } from "@/shared/components/resources/calc/carry";

/**
 * The guided way through the Labor Cost Workspace: a start screen, one
 * question per screen, then the answer.
 *
 * ============ WHY IT EXISTS (owner, 2026-12-04) ============
 * The workspace opened with a sample answer already on screen and every
 * input, chart and table visible at once: 17 boxes, about 30 buttons and
 * about 700 words on step 1, five and a half phone screens. The owner got
 * lost in it himself. So nothing here shows a rate until the five questions
 * are answered, each screen asks one thing in plain words, and the answer
 * screen says the rate in one sentence with one next step. The full
 * workspace (charts, what-if table, rate card, price builder) is still one
 * press away for the owner who wants it.
 *
 * It edits the same `LaborState` the workspace does, so both views always
 * agree, a saved copy or a shared link opens straight on the answer, and
 * "Print" prints the workspace's own worksheet.
 */

export type GuideView = "start" | "questions" | "answer";

const QUESTIONS = [
  { id: "team", label: "Technician pay" },
  { id: "burden", label: "Payroll costs" },
  { id: "time", label: "Billed hours" },
  { id: "overhead", label: "Shop costs" },
  { id: "margin", label: "Profit" },
] as const;

type QuestionId = (typeof QUESTIONS)[number]["id"];

const OVERHEAD_ROWS: readonly { key: NumericKey; label: string; hint: string }[] = [
  { key: "rent", label: "Rent and utilities", hint: "Shop, office, storage." },
  { key: "office", label: "Office staff", hint: "Dispatch, bookkeeping, with their payroll costs." },
  { key: "insurance", label: "Business insurance", hint: "General liability, umbrella, property." },
  { key: "software", label: "Software and phones", hint: "Field service software, accounting, phones." },
  { key: "marketing", label: "Marketing", hint: "Ads, website, wraps, directories." },
  { key: "vehicles", label: "Shared vehicles", hint: "Trucks not assigned to a technician." },
  { key: "otherOverhead", label: "Everything else", hint: "Accounting, licenses, bank fees, owner's office pay." },
];
const NAMED_OVERHEAD_KEYS = OVERHEAD_ROWS.filter((row) => row.key !== "otherOverhead").map((row) => row.key);

/** Trims a computed number for a text box: 30, 28.5, 66.67. */
function tidy(value: number, places = 2): string {
  if (!Number.isFinite(value)) return "";
  return String(Number(value.toFixed(places)));
}

/** The paid week the billed-hours question is asked against: the crew's average, 40 when nothing is typed yet. */
function paidWeek(state: LaborState): number {
  const hours = state.techs.map((tech) => num(tech.paidHours)).filter((value) => value > 0);
  if (hours.length === 0) return 40;
  return hours.reduce((sum, value) => sum + value, 0) / hours.length;
}

/** Billed hours a week per technician, as the state stands (either way of counting). */
function billedHours(state: LaborState): number {
  const paid = paidWeek(state);
  if (state.billableMode === "efficiency") return (paid * num(state.efficiencyPct)) / 100;
  return Math.max(0, paid - sumUnbillable(toWorkspaceInput(state).unbillable));
}

/** $30 for a whole-dollar wage, $28.50 otherwise. */
function wageText(value: number): string {
  return formatMoney(value, Number.isInteger(value) ? 0 : 2);
}

function pricedTechs(state: LaborState) {
  return state.techs.filter((tech) => num(tech.wage) > 0 && num(tech.paidHours) > 0);
}

/** Each answer read back in a few words, for "So far" and "Your answers". Null until it is answered. */
function answerText(id: QuestionId, state: LaborState, result: WorkspaceResult | null): string | null {
  if (id === "team") {
    const techs = pricedTechs(state);
    if (techs.length === 0) return null;
    if (techs.length === 1) return `1 technician at ${wageText(num(techs[0].wage))} an hour`;
    const average = techs.reduce((sum, tech) => sum + num(tech.wage), 0) / techs.length;
    return `${techs.length} technicians, average ${wageText(Number(average.toFixed(2)))} an hour`;
  }
  if (id === "burden") {
    if (state.burdenMode === "advanced") {
      return result ? `Payroll costs about ${tidy(result.effectiveBurdenRate * 100, 0)}% of wages, itemized` : "Payroll costs itemized";
    }
    return state.burdenPct.trim() === "" ? null : `Payroll costs ${tidy(num(state.burdenPct))}% of wages`;
  }
  if (id === "time") {
    const answered = state.billableMode === "efficiency" ? state.efficiencyPct.trim() !== "" : true;
    const billed = billedHours(state);
    if (!answered || billed <= 0) return null;
    return `${tidy(billed, 1)} billed hours out of ${tidy(paidWeek(state), 1)} paid each week`;
  }
  if (id === "overhead") {
    const typed = OVERHEAD_ROWS.some((row) => state[row.key].trim() !== "");
    return typed ? `Shop costs ${formatMoney(sumOverhead(toWorkspaceInput(state).overhead), 0)} a month` : null;
  }
  return state.marginPct.trim() === "" ? null : `${tidy(num(state.marginPct))}% profit`;
}

export function LaborGuide({
  view,
  onView,
  state,
  setState,
  result,
  problem,
  example,
  restored,
  reading,
  onStartMine,
  onShowExample,
  onOpenFull,
  onPrint,
  onSave,
  onCopyLink,
  track,
}: {
  readonly view: GuideView;
  readonly onView: (view: GuideView) => void;
  readonly state: LaborState;
  readonly setState: React.Dispatch<React.SetStateAction<LaborState>>;
  readonly result: WorkspaceResult | null;
  /** Why there is no rate, in words, when `result` is null. */
  readonly problem: string | null;
  /** The made-up example shop is showing, not the visitor's own numbers. */
  readonly example: boolean;
  readonly restored: "link" | "saved" | null;
  /** The workspace's own "what this means" reading, once the visitor adds the rate they charge today. */
  readonly reading: React.ReactNode;
  readonly onStartMine: () => void;
  readonly onShowExample: () => void;
  readonly onOpenFull: () => void;
  readonly onPrint: () => void;
  readonly onSave: () => void;
  readonly onCopyLink: () => void;
  /** First-party analytics: a slug written here, never anything typed. */
  readonly track: (action: string) => void;
}) {
  const [index, setIndex] = useState(0);
  // Reached a question from "Change" on the answer screen: Next goes straight back to the answer.
  const [editing, setEditing] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // After the visitor moves (never on first load): bring the top of the tool
  // back into view and put focus on the new screen's heading.
  useEffect(() => {
    if (!moved.current) return;
    const card = cardRef.current;
    if (card) {
      const top = card.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.4) card.scrollIntoView({ block: "start" });
    }
    // A computer goes straight to the box to type in. A phone keeps the
    // keyboard closed until the box is tapped, so the question stays readable.
    const box = window.matchMedia("(pointer: fine)").matches ? card?.querySelector<HTMLInputElement>("input[data-first]") : null;
    (box ?? headingRef.current)?.focus({ preventScroll: true });
  }, [view, index]);

  const go = (nextView: GuideView, nextIndex = index) => {
    moved.current = true;
    setIndex(nextIndex);
    onView(nextView);
  };

  const start = () => {
    track("guide-start");
    setEditing(false);
    onStartMine();
    go("questions", 0);
  };
  const showExample = () => {
    track("guide-example");
    onShowExample();
    go("answer");
  };
  const change = (questionIndex: number) => {
    track("guide-change");
    setEditing(true);
    go("questions", questionIndex);
  };
  const answered = (questionIndex: number) => {
    track(`guide-q${questionIndex + 1}`);
    if (editing || questionIndex === QUESTIONS.length - 1) {
      setEditing(false);
      track("guide-answer");
      go("answer");
    } else {
      go("questions", questionIndex + 1);
    }
  };
  const back = (questionIndex: number) => {
    if (editing) {
      setEditing(false);
      go("answer");
    } else if (questionIndex === 0) {
      go("start");
    } else {
      go("questions", questionIndex - 1);
    }
  };

  const status =
    view === "start" ? "Free · no sign-up" : view === "questions" ? `Question ${index + 1} of ${QUESTIONS.length}` : example ? "Example" : "Your rate";

  return (
    <div
      ref={cardRef}
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_40px_100px_-60px_rgba(28,25,23,0.55)] print:hidden"
    >
      <div className="flex items-center justify-between gap-3 bg-[#0d0f0c] px-4 py-3 sm:px-6">
        <p className="truncate text-sm font-semibold text-[#fff9ea]">Labor Cost Workspace</p>
        <p className="shrink-0 text-xs font-medium text-[#c9bfae]">{status}</p>
      </div>
      {view === "questions" ? (
        <div
          role="progressbar"
          aria-label="Questions answered"
          aria-valuemin={0}
          aria-valuemax={QUESTIONS.length}
          aria-valuenow={index}
          className="h-1.5 bg-stone-200"
        >
          <div className="h-full bg-[#A4823A] transition-[width] duration-300" style={{ width: `${((index + 1) / QUESTIONS.length) * 100}%` }} />
        </div>
      ) : null}

      <div className="mx-auto w-full max-w-2xl px-4 py-7 sm:px-8 sm:py-10">
        {view === "start" ? <StartScreen headingRef={headingRef} onStart={start} onExample={showExample} /> : null}
        {view === "questions" ? (
          <Question
            key={QUESTIONS[index].id}
            id={QUESTIONS[index].id}
            index={index}
            editing={editing}
            state={state}
            setState={setState}
            result={result}
            headingRef={headingRef}
            onAnswered={() => answered(index)}
            onBack={() => back(index)}
          />
        ) : null}
        {view === "answer" ? (
          <AnswerScreen
            state={state}
            setState={setState}
            result={result}
            problem={problem}
            example={example}
            restored={restored}
            reading={reading}
            headingRef={headingRef}
            onStart={start}
            onChange={change}
            onOpenFull={() => {
              track("guide-full");
              onOpenFull();
            }}
            onPrint={onPrint}
            onSave={onSave}
            onCopyLink={onCopyLink}
            onNextTool={() => track("guide-next-tool")}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ====================== start ====================== */

const eyebrowClass = "text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]";
const headingClass = "mt-2 text-[1.6rem] font-semibold leading-[1.15] tracking-tight text-[#0A0A0A] outline-none sm:text-[2rem]";
const helpClass = "mt-3 text-[15px] leading-relaxed text-stone-600 sm:text-base";
const bigButton = "min-h-12 w-full px-5 text-[15px] sm:w-auto";

function StartScreen({
  headingRef,
  onStart,
  onExample,
}: {
  readonly headingRef: React.RefObject<HTMLHeadingElement | null>;
  readonly onStart: () => void;
  readonly onExample: () => void;
}) {
  return (
    <div>
      <p className={eyebrowClass}>5 questions</p>
      <h2 ref={headingRef} tabIndex={-1} className={headingClass}>
        What should you charge for an hour of labor?
      </h2>
      <p className={helpClass}>Answer five questions about your shop. You get:</p>
      <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
        {[
          "The hourly rate that covers every cost and your profit",
          "The rate below which every billed hour loses money",
          "A one-page worksheet to print or save",
        ].map((item) => (
          <li key={item} className="flex items-start gap-3 py-3 text-[15px] leading-snug text-stone-800 sm:text-base">
            <Check aria-hidden="true" className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#A4823A]" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-stone-600">
        A good guess is fine: you can change any answer later. Nothing you type is sent anywhere.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <ToolButton variant="primary" onClick={onStart} className={bigButton}>
          Start with my numbers
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </ToolButton>
        <ToolButton onClick={onExample} className={bigButton}>
          Show me an example first
        </ToolButton>
      </div>
      <p className="mt-7 border-t border-dashed border-stone-300 pt-4 text-[13px] leading-relaxed text-stone-600">
        <span className="font-semibold text-stone-900">Only want the going rate?</span> Published guides put HVAC labor at about $
        {MARKET_RATE_RANGE.low} to ${MARKET_RATE_RANGE.high} an hour (HVAC.com), and IBISWorld&apos;s 2026 benchmark is $
        {MARKET_RATE_BENCHMARK.value}. Your own costs decide whether that is enough.{" "}
        <a href="#averages" className={`rounded font-semibold text-[#77591B] underline underline-offset-2 ${focusRing}`}>
          See average rates
        </a>
      </p>
    </div>
  );
}

/* ====================== questions ====================== */

function BigNumber({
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

function UseForNow({ label, onClick, note }: { readonly label: string; readonly onClick: () => void; readonly note?: string }) {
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

function Question({
  id,
  index,
  editing,
  state,
  setState,
  result,
  headingRef,
  onAnswered,
  onBack,
}: {
  readonly id: QuestionId;
  readonly index: number;
  readonly editing: boolean;
  readonly state: LaborState;
  readonly setState: React.Dispatch<React.SetStateAction<LaborState>>;
  readonly result: WorkspaceResult | null;
  readonly headingRef: React.RefObject<HTMLHeadingElement | null>;
  readonly onAnswered: () => void;
  readonly onBack: () => void;
}) {
  const headingId = useId();
  const helpId = useId();
  const [error, setError] = useState<string | null>(null);
  const patch = (next: Partial<LaborState>) => {
    setError(null);
    setState((s) => ({ ...s, ...next }));
  };

  // Billed hours and the shop-cost total are asked as one number each and
  // written into the workspace's own fields, so the text being typed is kept
  // here (a number derived back from the state would swallow "28." mid-type).
  const [billedText, setBilledText] = useState(() => {
    const answeredAlready = state.billableMode === "hours" || state.efficiencyPct.trim() !== "";
    const billed = billedHours(state);
    return answeredAlready && billed > 0 ? tidy(billed) : "";
  });
  const [itemized, setItemized] = useState(() => NAMED_OVERHEAD_KEYS.some((key) => num(state[key]) > 0));
  const [totalText, setTotalText] = useState(() => {
    const typed = OVERHEAD_ROWS.some((row) => state[row.key].trim() !== "");
    return typed ? tidy(sumOverhead(toWorkspaceInput(state).overhead)) : "";
  });

  const paid = paidWeek(state);
  const marginValue = num(state.marginPct);

  const validate = (): string | null => {
    if (id === "team") {
      return pricedTechs(state).length > 0 ? null : "Type an hourly wage and the paid hours a week for at least one technician.";
    }
    if (id === "burden") {
      if (state.burdenMode === "advanced") return null;
      return state.burdenPct.trim() === "" ? "Type a percentage, or use 25% for now." : null;
    }
    if (id === "time") {
      const billed = num(billedText);
      if (billedText.trim() === "" || billed <= 0) return "Type the hours a technician bills in a normal week. A good guess is fine.";
      if (billed > paid) return `That is more than the ${tidy(paid, 1)} hours you pay for. Billed hours can't be higher than paid hours.`;
      return null;
    }
    if (id === "overhead") {
      if (itemized) return OVERHEAD_ROWS.some((row) => state[row.key].trim() !== "") ? null : "Fill in at least one line. Type 0 if the shop has no costs like these.";
      return totalText.trim() === "" ? "Type what the shop costs in a month. A good guess is fine; type 0 if there is nothing." : null;
    }
    if (state.marginPct.trim() === "") return "Type a percentage, or pick one of the buttons.";
    return marginValue < 0 || marginValue >= 100 ? "Profit has to be from 0% to 99%." : null;
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    onAnswered();
  };

  const setBilled = (text: string) => {
    setBilledText(text);
    const billed = num(text);
    patch({ billableMode: "efficiency", efficiencyPct: text.trim() === "" || paid <= 0 ? "" : tidy((billed / paid) * 100, 4) });
  };
  const setTotal = (text: string) => {
    setTotalText(text);
    patch({ rent: "", office: "", insurance: "", software: "", marketing: "", vehicles: "", otherOverhead: text });
  };

  const soFar = QUESTIONS.slice(0, index)
    .map((question) => answerText(question.id, state, result))
    .filter((text): text is string => text !== null);

  let title: string;
  let help: React.ReactNode;
  let body: React.ReactNode;

  if (id === "team") {
    const update = (techId: string, next: { wage?: string; paidHours?: string }) =>
      patch({ techs: state.techs.map((tech) => (tech.id === techId ? { ...tech, ...next } : tech)) });
    const many = state.techs.length > 1;
    title = many ? "What do you pay each technician per hour?" : "What do you pay your technician per hour?";
    help = "The hourly wage on the pay stub, before taxes. If you run calls yourself, count yourself at what you would pay someone to replace you.";
    body = (
      <>
        <ul className="space-y-4">
          {state.techs.map((tech, techIndex) => (
            <li key={tech.id} className={many ? "rounded-xl border border-stone-200 p-3 sm:p-4" : ""}>
              {many ? (
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold text-stone-900">Technician {techIndex + 1}</p>
                  <button
                    type="button"
                    onClick={() => patch({ techs: state.techs.filter((row) => row.id !== tech.id) })}
                    aria-label={`Remove technician ${techIndex + 1}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-700 ${focusRing}`}
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-stone-700">Hourly wage</p>
                  <BigNumber
                    value={tech.wage}
                    onChange={(value) => update(tech.id, { wage: value })}
                    prefix="$"
                    suffix="an hour"
                    ariaLabel={many ? `Technician ${techIndex + 1} hourly wage` : "Hourly wage"}
                    describedBy={helpId}
                    placeholder="0"
                    first={techIndex === 0}
                    invalid={error !== null && techIndex === 0 && pricedTechs(state).length === 0}
                  />
                </div>
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-stone-700">Hours a week you pay for</p>
                  <BigNumber
                    value={tech.paidHours}
                    onChange={(value) => update(tech.id, { paidHours: value })}
                    suffix="hours"
                    ariaLabel={many ? `Technician ${techIndex + 1} paid hours a week` : "Paid hours a week"}
                    placeholder="40"
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ToolButton
            icon={Plus}
            disabled={state.techs.length >= 25}
            onClick={() =>
              patch({ techs: [...state.techs, { id: rowId("t"), name: `Technician ${state.techs.length + 1}`, wage: "", paidHours: "40" }] })
            }
          >
            Add another technician
          </ToolButton>
        </div>
        <FindHelp label="Where do I find these?" className="mt-3">
          <strong className="font-semibold text-stone-900">Wage:</strong> the hourly rate on the technician&apos;s pay stub or in your payroll
          software, before any taxes. Paid a salary? Divide the yearly salary by 2,080.{" "}
          <strong className="font-semibold text-stone-900">Paid hours:</strong> the hours a week you pay for, drive and shop time included. For
          most full-time technicians that is 40.
        </FindHelp>
      </>
    );
  } else if (id === "burden") {
    title = "On top of the wage, what do payroll taxes, workers' comp and benefits add?";
    help = "As a share of wages. The trade calls it labor burden. $13,000 of those costs on $52,000 of wages is 25%.";
    body =
      state.burdenMode === "advanced" ? (
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm leading-relaxed text-stone-700">
          <p>
            You built this line by line in the full workspace
            {result ? (
              <>
                : it comes to about <strong className="text-stone-900">{tidy(result.effectiveBurdenRate * 100, 0)}% of wages</strong>
              </>
            ) : null}
            . Press Next to keep it.
          </p>
          <button
            type="button"
            onClick={() => patch({ burdenMode: "simple" })}
            className={`mt-2 rounded font-semibold text-[#77591B] underline underline-offset-2 ${focusRing}`}
          >
            Use one percentage instead
          </button>
        </div>
      ) : (
        <>
          <BigNumber
            value={state.burdenPct}
            onChange={(value) => patch({ burdenPct: value })}
            suffix="% of wages"
            labelledBy={headingId}
            describedBy={helpId}
            placeholder="0"
            first
            invalid={error !== null}
          />
          <UseForNow label="Use 25% for now" onClick={() => patch({ burdenPct: "25" })} note="and come back to it when you have the payroll report." />
          <FindHelp className="mt-2">
            Ask your payroll provider (Gusto, ADP, QuickBooks Payroll) for last year&apos;s employer-cost or total-cost-of-payroll report. Add up
            employer taxes, workers&apos; comp and benefits, then divide by gross wages for the same year.
          </FindHelp>
        </>
      );
  } else if (id === "time") {
    const suggestion = tidy(paid * 0.75, 0);
    title = `Of the ${tidy(paid, 1)} hours a week you pay a technician for, how many end up on an invoice?`;
    help = "Leave out driving, parts runs, free callbacks, meetings and shop time. This answer moves your rate more than any other.";
    body = (
      <>
        <BigNumber
          value={billedText}
          onChange={setBilled}
          suffix="hours a week"
          labelledBy={headingId}
          describedBy={helpId}
          placeholder="0"
          first
          invalid={error !== null}
        />
        <UseForNow label={`Use ${suggestion} for now`} onClick={() => setBilled(suggestion)} note="That is three of every four paid hours." />
        <FindHelp className="mt-2">
          Take one normal week. Add up the labor hours on that week&apos;s invoices and divide by the number of technicians. The rest of the
          timesheet is time nobody paid for.
        </FindHelp>
      </>
    );
  } else if (id === "overhead") {
    const total = sumOverhead(toWorkspaceInput(state).overhead);
    title = "What does the shop cost to run each month, before technician pay and parts?";
    help = "Rent, office staff, insurance, software, marketing, shared trucks and everything else. The trade calls it overhead.";
    body = itemized ? (
      <>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          {OVERHEAD_ROWS.map((row) => (
            <label key={row.key} className="block">
              <span className="text-[13px] font-medium text-stone-800">{row.label}</span>
              <span className="mt-1 flex items-center rounded-lg border border-stone-300 bg-white focus-within:border-[#A4823A] focus-within:ring-2 focus-within:ring-[#C2A05A]/30">
                <span className="pl-3 text-sm text-stone-500" aria-hidden="true">
                  $
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={state[row.key]}
                  placeholder="0"
                  onChange={(event) => patch({ [row.key]: event.target.value.replace(/[^0-9.]/g, "") })}
                  className="min-h-11 w-full min-w-0 bg-transparent px-2.5 py-2 text-[15px] tabular-nums text-stone-900 outline-none placeholder:text-stone-400"
                />
                <span className="whitespace-nowrap pr-3 text-xs text-stone-500" aria-hidden="true">
                  a month
                </span>
              </span>
              <span className="mt-1 block text-xs text-stone-500">{row.hint}</span>
            </label>
          ))}
        </div>
        <p className="mt-4 rounded-xl bg-stone-50 px-4 py-3 text-sm text-stone-700 ring-1 ring-inset ring-stone-200">
          Total: <strong className="text-base tabular-nums text-stone-900">{formatMoney(total, 0)}</strong> a month
        </p>
        <button
          type="button"
          onClick={() => {
            setTotalText(total > 0 ? tidy(total) : "");
            setItemized(false);
          }}
          className={`mt-3 rounded text-sm font-semibold text-[#77591B] underline underline-offset-2 ${focusRing}`}
        >
          I know the total, let me type one number
        </button>
      </>
    ) : (
      <>
        <BigNumber
          value={totalText}
          onChange={setTotal}
          prefix="$"
          suffix="a month"
          labelledBy={headingId}
          describedBy={helpId}
          placeholder="0"
          first
          invalid={error !== null}
        />
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          Not sure?{" "}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setItemized(true);
            }}
            className={`rounded font-semibold text-[#77591B] underline underline-offset-2 ${focusRing}`}
          >
            Add it up line by line
          </button>{" "}
          with seven short boxes.
        </p>
        <FindHelp className="mt-2">
          Last year&apos;s Profit and Loss report from your accounting software: total expenses, minus technician pay and parts, divided by 12. If
          you run calls yourself, only the part of your pay for running the office belongs here.
        </FindHelp>
      </>
    );
  } else {
    title = "How much of every dollar you bill do you want to keep as profit?";
    help = "After every cost is paid. $20 kept out of every $100 billed is 20%.";
    body = (
      <>
        <div className="flex flex-wrap gap-2">
          {["10", "15", "20", "25", "30"].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => patch({ marginPct: value })}
              aria-pressed={state.marginPct === value}
              className={`min-h-12 min-w-16 rounded-xl border-2 px-4 text-base font-semibold tabular-nums transition-colors ${
                state.marginPct === value ? "border-[#A4823A] bg-amber-50 text-[#77591B]" : "border-stone-300 text-stone-700 hover:border-[#C2A05A]"
              } ${focusRing}`}
            >
              {value}%
            </button>
          ))}
        </div>
        <div className="mt-3 max-w-[14rem]">
          <p className="mb-1.5 text-[13px] font-medium text-stone-700">Or type your own</p>
          <BigNumber
            value={state.marginPct}
            onChange={(value) => patch({ marginPct: value })}
            suffix="%"
            labelledBy={headingId}
            describedBy={helpId}
            placeholder="0"
            invalid={error !== null}
          />
        </div>
        <UseForNow label="Use 20% for now" onClick={() => patch({ marginPct: "20" })} note="You can change it on the next screen." />
        <FindHelp className="mt-2">
          This one is a choice, not a lookup. For a starting point, last year&apos;s net profit divided by revenue (the bottom line of your Profit
          and Loss) is what you kept.
        </FindHelp>
      </>
    );
  }

  const last = index === QUESTIONS.length - 1;
  return (
    <form onSubmit={submit} noValidate>
      <p className={eyebrowClass}>{QUESTIONS[index].label}</p>
      <h2 id={headingId} ref={headingRef} tabIndex={-1} className={headingClass}>
        {title}
      </h2>
      <p id={helpId} className={helpClass}>
        {help}
      </p>
      <div className="mt-6">{body}</div>
      {error ? (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
          {error}
        </p>
      ) : null}
      {soFar.length > 0 ? (
        <p className="mt-6 border-t border-dashed border-stone-300 pt-4 text-[13px] leading-relaxed text-stone-600">
          <span className="font-semibold text-stone-900">So far:</span> {soFar.join(" · ")}.
        </p>
      ) : null}
      <div className="mt-6 flex items-center justify-between gap-3">
        <ToolButton variant="ghost" icon={ArrowLeft} onClick={onBack} className="min-h-12">
          {editing ? "Cancel" : "Back"}
        </ToolButton>
        <ToolButton variant="primary" type="submit" className="min-h-12 flex-1 px-6 text-[15px] sm:flex-none">
          {editing ? "Back to my rate" : last ? "See my rate" : "Next"}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </ToolButton>
      </div>
    </form>
  );
}

/* ====================== answer ====================== */

function AnswerScreen({
  state,
  setState,
  result,
  problem,
  example,
  restored,
  reading,
  headingRef,
  onStart,
  onChange,
  onOpenFull,
  onPrint,
  onSave,
  onCopyLink,
  onNextTool,
}: {
  readonly state: LaborState;
  readonly setState: React.Dispatch<React.SetStateAction<LaborState>>;
  readonly result: WorkspaceResult | null;
  readonly problem: string | null;
  readonly example: boolean;
  readonly restored: "link" | "saved" | null;
  readonly reading: React.ReactNode;
  readonly headingRef: React.RefObject<HTMLHeadingElement | null>;
  readonly onStart: () => void;
  readonly onChange: (questionIndex: number) => void;
  readonly onOpenFull: () => void;
  readonly onPrint: () => void;
  readonly onSave: () => void;
  readonly onCopyLink: () => void;
  readonly onNextTool: () => void;
}) {
  const currentId = useId();
  const techs = pricedTechs(state).length;
  const crew = techs === 1 ? "your technician" : "your technicians";

  if (!result) {
    return (
      <div>
        <p className={eyebrowClass}>Almost there</p>
        <h2 ref={headingRef} tabIndex={-1} className={headingClass}>
          One answer is still missing.
        </h2>
        <p className={helpClass}>{problem}</p>
        <div className="mt-6">
          <ToolButton variant="primary" onClick={() => onChange(0)} className={bigButton}>
            Go through the questions
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </ToolButton>
        </div>
      </div>
    );
  }

  const rounded = formatMoney(result.recommendedRateRounded, 0);
  const margin = tidy(num(state.marginPct));
  return (
    <div>
      {example ? (
        <div className="mb-5 rounded-xl border border-[#C2A05A]/50 bg-amber-50/70 px-4 py-3 text-sm leading-relaxed text-stone-700">
          <strong className="text-stone-900">This is an example shop, not yours:</strong> one technician at $30 an hour, 30 billed hours a week and
          $6,000 a month to run the shop.
        </div>
      ) : restored ? (
        <p className="mb-5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-[13px] text-stone-700">
          {restored === "link" ? "These are the numbers from a shared link." : "These are the numbers you saved in this browser."}
        </p>
      ) : null}

      <p className={eyebrowClass}>{example ? "The example's rate" : "Your rate"}</p>
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        {example ? "The example shop should charge" : "You should charge"} {rounded} an hour
      </h2>
      <div className="mt-2 rounded-2xl bg-[#0d0f0c] p-5 text-[#f3ebdd] sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">Charge</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="text-[3.25rem] font-semibold leading-none tracking-tight tabular-nums text-[#fff9ea]">{rounded}</span>
          <span className="text-base text-[#c9bfae]">an hour</span>
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-[#e6dccb]">
          That covers {crew}, the shop and a {margin}% profit. Below{" "}
          <strong className="font-semibold text-[#fff9ea]">{formatMoney(result.breakEvenRate)}</strong> an hour, every billed hour loses money.
        </p>
        <p className="mt-2 text-xs text-[#a99f8f]">
          The exact figure is {formatMoney(result.recommendedRate)}; {rounded} is rounded up.
        </p>
      </div>

      <p className="mt-5 text-[13px] font-semibold text-stone-900">Where each billed hour goes</p>
      <dl className="mt-2 grid grid-cols-3 gap-2">
        {[
          { value: result.laborPerBillableHour, label: techs === 1 ? "pays the technician" : "pays the technicians" },
          { value: result.overheadPerBillableHour, label: "keeps the shop open" },
          { value: result.profitPerBillableHour, label: "is profit" },
        ].map((tile) => (
          <div key={tile.label} className="rounded-xl border border-stone-200 bg-white px-3 py-2.5">
            <dd className="text-lg font-semibold tabular-nums text-stone-900 sm:text-xl">{formatMoney(tile.value)}</dd>
            <dt className="text-xs leading-snug text-stone-600">{tile.label}</dt>
          </div>
        ))}
      </dl>

      {example ? (
        <div className="mt-6">
          <ToolButton variant="primary" onClick={onStart} className={`${bigButton} sm:w-full`}>
            Now work out mine
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </ToolButton>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <Link
              href={`${RESOURCES_FLAT_RATE_PATH}${USE_MY_RATE_HASH}`}
              onClick={onNextTool}
              className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#A4823A] px-5 py-3 text-center text-[15px] font-semibold text-[#080907] hover:bg-[#C2A05A] ${focusRing}`}
            >
              Next: price your common repairs at {rounded}
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
            <p className="mt-2 text-center text-xs text-stone-500">
              Your {rounded} is filled in when you get there. It stays in this browser.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <ToolButton icon={Printer} onClick={onPrint} ariaLabel="Print or save as PDF" className="w-full max-sm:px-2">
              <span className="sm:hidden">Print</span>
              <span className="max-sm:hidden">Print or save as PDF</span>
            </ToolButton>
            <ToolButton icon={Save} onClick={onSave} ariaLabel="Save in this browser" className="w-full max-sm:px-2">
              <span className="sm:hidden">Save</span>
              <span className="max-sm:hidden">Save in this browser</span>
            </ToolButton>
            <ToolButton icon={Link2} onClick={onCopyLink} ariaLabel="Copy a link to it" className="w-full max-sm:px-2">
              <span className="sm:hidden">Link</span>
              <span className="max-sm:hidden">Copy a link to it</span>
            </ToolButton>
          </div>
          <p className="mt-2 text-center text-xs text-stone-500 sm:hidden">Print it, save it in this browser, or copy a link to these numbers.</p>

          <div className="mt-7 border-t border-stone-200 pt-5">
            <label htmlFor={currentId} className="text-[15px] font-semibold text-stone-900">
              What do you charge an hour today?{" "}
              <span className="text-[13px] font-normal text-stone-500">Optional</span>
            </label>
            <p className="mt-1 text-sm text-stone-600">Type it to see whether it is enough, and what the gap is worth in a year.</p>
            <div className="mt-2 max-w-[16rem]">
              <BigNumber
                id={currentId}
                value={state.currentRate}
                onChange={(value) => setState((s) => ({ ...s, currentRate: value }))}
                prefix="$"
                suffix="an hour"
                placeholder="0"
              />
            </div>
            {state.currentRate.trim() !== "" && num(state.currentRate) > 0 ? <div className="mt-4">{reading}</div> : null}
          </div>
        </>
      )}

      <div className="mt-7 border-t border-stone-200 pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-semibold text-stone-900">{example ? "The example's answers" : "Your answers"}</p>
          {example ? null : (
            <button
              type="button"
              onClick={onStart}
              className={`inline-flex items-center gap-1 rounded text-[13px] font-semibold text-stone-600 hover:text-stone-900 hover:underline ${focusRing}`}
            >
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" /> Start over
            </button>
          )}
        </div>
        <ul className="mt-2 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
          {QUESTIONS.map((question, questionIndex) => (
            <li key={question.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
              <span className="min-w-0 text-stone-700">{answerText(question.id, state, result) ?? question.label}</span>
              {example ? null : (
                <button
                  type="button"
                  onClick={() => onChange(questionIndex)}
                  aria-label={`Change: ${question.label}`}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded px-1 text-[13px] font-semibold text-[#77591B] hover:underline ${focusRing}`}
                >
                  <Pencil aria-hidden="true" className="h-3.5 w-3.5" /> Change
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <ToolButton icon={BarChart3} onClick={onOpenFull} className="w-full min-h-12">
          See the full breakdown
        </ToolButton>
        <p className="mt-2 text-center text-xs leading-relaxed text-stone-500">
          Charts, a what-if table, the after-hours rate and a flat-rate price builder, with every number open to edit.
        </p>
      </div>
    </div>
  );
}
