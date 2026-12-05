"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BarChart3, Check, ChevronDown, Link2, Mail, Pencil, Printer, RotateCcw, Save } from "lucide-react";
import { ResultsEmailForm } from "@/shared/components/resources/ResultsEmailForm";
import { ToolButton, focusRing } from "@/shared/components/resources/tools/ToolControls";
import {
  GuideFieldContext,
  UseForNow,
  guideBigButton,
  guideBody,
  guideCard,
  guideEyebrow,
  guideHeading,
  guideHelp,
  settleGuideScreen,
} from "@/shared/components/resources/tools/GuideParts";
import { CARRY_SOURCE_NAMES, carryText, type CarriedNumbers, type CarryKey } from "@/shared/components/resources/calc/carry";
import type { CalculatorTool as Tool } from "@/shared/components/resources/calc/useCalculatorTool";
import { CALCULATOR_NEXT_STEPS } from "@/shared/lib/site/next-steps";

/**
 * The guided way through a calculator: a start screen, one question per
 * screen, then the answer.
 *
 * ============ WHY IT EXISTS (owner, 2026-12-04) ============
 * Every calculator opened with a sample answer already on screen and every
 * field, tile, chart and table visible at once, and the owner got lost in
 * them himself. So no result shows until the questions are answered, each
 * screen asks one thing in plain words, and the answer screen gives the
 * result, what it means and one next step. The full calculator is one press
 * away ("See the full breakdown") and is unchanged.
 *
 * A calculator describes its guide with a `CalcGuideSpec`: the questions are
 * built from the calculator's own field elements, so a field's label, hint
 * and "Where do I find this?" are written once and read the same in both
 * views. The guide edits the same values as the full calculator, so share
 * links, the saved copy, the printed worksheet and "Email me this result"
 * all work as before.
 */

export type GuideQuestion<K extends string> = {
  /** Short name: the line over the question, and its row under "Your answers". */
  readonly label: string;
  /** The question, in the owner's words. */
  readonly title: string;
  readonly help?: React.ReactNode;
  /** The calculator's own field elements for this screen. */
  readonly body: React.ReactNode;
  /** Every key asked on this screen, in order. */
  readonly keys: readonly K[];
  /** Of those, the keys that may stay empty. */
  readonly optionalKeys?: readonly K[];
  /** Nothing here is needed for a result: the screen can be skipped. */
  readonly optional?: boolean;
  /** A check once the boxes are filled; returns what is wrong, in words. */
  readonly check?: () => string | null;
  /** "Not sure? Use ... for now": a value from the page's own worked example. */
  readonly forNow?: { readonly label: string; readonly values: Partial<Record<K, string>>; readonly note?: string };
  /** The answer read back in a few words; null when it was left empty. */
  readonly recap: () => string | null;
};

export type GuideCarryField<K extends string> = {
  readonly key: K;
  readonly from: CarryKey;
  readonly label: string;
  readonly format: (value: number) => string;
};

export type CalcGuideSpec<K extends string> = {
  /** The start screen's headline: the question this calculator answers. */
  readonly headline: string;
  /** What the visitor gets, two or three short lines. */
  readonly get: readonly string[];
  readonly questions: readonly GuideQuestion<K>[];
  /** The result and its plain-words reading; null while the answers give no result. */
  readonly answer: React.ReactNode | null;
  /** Why there is no result, when `answer` is null. */
  readonly problem: string;
  /** The one next step after the answer. Left out, it is the calculator's first hand-chosen next step. */
  readonly next?: { readonly href: string; readonly label: string; readonly note?: string };
  /** Numbers the labor tools saved in this browser that fit a question here. */
  readonly carry?: { readonly carried: CarriedNumbers | null; readonly fields: readonly GuideCarryField<K>[] };
};

/** True when the visitor typed something in this box. */
export function typed(raw: string | undefined): boolean {
  return (raw ?? "").trim() !== "";
}

/** Dollars for a recap line: $30 for a whole amount, $28.50 otherwise. */
export function cash(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 });
}

/** A recap line from the parts that were answered; null when none were. */
export function recapOf(...parts: readonly (string | false | null | undefined)[]): string | null {
  const said = parts.filter((part): part is string => typeof part === "string" && part !== "");
  return said.length > 0 ? said.join(" · ") : null;
}

export function CalcGuide<K extends string>({
  name,
  tool,
  guide,
  emailValues,
}: {
  readonly name: string;
  readonly tool: Tool<K>;
  readonly guide: CalcGuideSpec<K>;
  /** The fields as "Email me this result" sends them. */
  readonly emailValues: Record<string, string>;
}) {
  const [index, setIndex] = useState(0);
  // Reached a question from "Change" on the answer screen: Next goes straight back to the answer.
  const [editing, setEditing] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const view = tool.view;
  const count = guide.questions.length;

  // After the visitor moves (never on first load).
  useEffect(() => {
    if (!moved.current) return;
    settleGuideScreen(cardRef.current, headingRef.current);
  }, [view, index]);

  const go = (nextView: "start" | "questions" | "answer", nextIndex = index) => {
    moved.current = true;
    setIndex(nextIndex);
    tool.setView(nextView);
  };

  const start = () => {
    tool.trackGuide("start");
    setEditing(false);
    tool.startBlank();
    go("questions", 0);
  };
  const showExample = () => {
    tool.trackGuide("example");
    tool.showExample();
    go("answer");
  };
  const change = (questionIndex: number) => {
    tool.trackGuide("change");
    setEditing(true);
    go("questions", questionIndex);
  };
  const answered = (questionIndex: number) => {
    tool.trackGuide(`q${questionIndex + 1}`);
    if (editing || questionIndex === count - 1) {
      setEditing(false);
      tool.trackGuide("answer");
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

  const example = tool.isExample;
  const status =
    view === "start" ? "Free · no sign-up" : view === "questions" ? `Question ${index + 1} of ${count}` : example ? "Example" : "Your result";

  return (
    <div ref={cardRef} className={guideCard}>
      <div className="flex items-center justify-between gap-3 bg-[#0d0f0c] px-4 py-3 sm:px-6">
        <p className="truncate text-sm font-semibold text-[#fff9ea]">{name}</p>
        <p className="shrink-0 text-xs font-medium text-[#c9bfae]">{status}</p>
      </div>
      {view === "questions" ? (
        <div role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index} className="h-1.5 bg-stone-200">
          <div className="h-full bg-[#A4823A] transition-[width] duration-300" style={{ width: `${((index + 1) / count) * 100}%` }} />
        </div>
      ) : null}

      <div className={guideBody}>
        {view === "start" ? (
          <div>
            <p className={guideEyebrow}>
              {count} {count === 1 ? "question" : "questions"}
            </p>
            <h2 ref={headingRef} tabIndex={-1} className={guideHeading}>
              {guide.headline}
            </h2>
            <p className={guideHelp}>
              Answer {count} short {count === 1 ? "question" : "questions"} about your shop. You get:
            </p>
            <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
              {guide.get.map((item) => (
                <li key={item} className="flex items-start gap-3 py-3 text-[15px] leading-snug text-stone-800 sm:text-base">
                  <Check aria-hidden="true" className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#A4823A]" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-stone-600">
              A good guess is fine: you can change any answer later. Your numbers stay in this browser unless you email them to yourself.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <ToolButton variant="primary" onClick={start} className={guideBigButton}>
                Start with my numbers
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </ToolButton>
              <ToolButton onClick={showExample} className={guideBigButton}>
                Show me an example first
              </ToolButton>
            </div>
          </div>
        ) : null}

        {view === "questions" ? (
          <QuestionScreen
            key={index}
            tool={tool}
            question={guide.questions[index]}
            earlier={guide.questions.slice(0, index)}
            carry={guide.carry}
            last={index === count - 1}
            editing={editing}
            headingRef={headingRef}
            onAnswered={() => answered(index)}
            onBack={() => back(index)}
          />
        ) : null}

        {view === "answer" ? (
          <AnswerScreen
            tool={tool}
            guide={guide}
            example={example}
            emailValues={emailValues}
            headingRef={headingRef}
            onStart={start}
            onChange={change}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ====================== one question ====================== */

function QuestionScreen<K extends string>({
  tool,
  question,
  earlier,
  carry,
  last,
  editing,
  headingRef,
  onAnswered,
  onBack,
}: {
  readonly tool: Tool<K>;
  readonly question: GuideQuestion<K>;
  readonly earlier: readonly GuideQuestion<K>[];
  readonly carry: CalcGuideSpec<K>["carry"];
  readonly last: boolean;
  readonly editing: boolean;
  readonly headingRef: React.RefObject<HTMLHeadingElement | null>;
  readonly onAnswered: () => void;
  readonly onBack: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());
  const values = tool.values;
  const required = question.optional ? [] : question.keys.filter((key) => !question.optionalKeys?.includes(key));
  const empty = (key: K) => (values[key] ?? "").trim() === "";
  const untouched = question.keys.every(empty);

  const context = useMemo(() => ({ missing, firstKey: question.keys[0] ?? null }), [missing, question.keys]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const left = required.filter(empty);
    if (left.length > 0) {
      setMissing(new Set(left));
      setError(left.length === 1 && required.length === 1 ? "Type a number to go on. A good guess is fine." : "Fill in the marked boxes to go on. A good guess is fine.");
      return;
    }
    const problem = question.check?.() ?? null;
    if (problem) {
      setMissing(new Set());
      setError(problem);
      return;
    }
    onAnswered();
  };

  const fill = (next: Partial<Record<K, string>>) => {
    setError(null);
    setMissing(new Set());
    tool.patch(next);
  };

  const offers = carry?.carried
    ? carry.fields.flatMap((field) => {
        const value = carry.carried?.[field.from];
        return question.keys.includes(field.key) && typeof value === "number" ? [{ ...field, value }] : [];
      })
    : [];
  const offersApplied = offers.every((field) => values[field.key] === carryText(field.value));

  const soFar = earlier.map((item) => item.recap()).filter((text): text is string => text !== null);

  return (
    <form onSubmit={submit} noValidate onChange={() => (error ? setError(null) : undefined)}>
      <p className={guideEyebrow}>
        {question.label}
        {question.optional ? " · optional" : ""}
      </p>
      <h2 ref={headingRef} tabIndex={-1} className={guideHeading}>
        {question.title}
      </h2>
      {question.help ? <p className={guideHelp}>{question.help}</p> : null}

      <div className="mt-6 space-y-5">
        <GuideFieldContext.Provider value={context}>{question.body}</GuideFieldContext.Provider>
      </div>

      {offers.length > 0 && carry?.carried && !offersApplied ? (
        <div className="mt-4 rounded-xl border border-[#C2A05A]/50 bg-amber-50/70 px-4 py-3">
          <p className="text-sm leading-relaxed text-stone-700">
            You worked this out in the {CARRY_SOURCE_NAMES[carry.carried.source]}:{" "}
            {offers.map((field, position) => (
              <span key={field.key}>
                {position > 0 ? ", " : ""}
                {field.label.toLowerCase()} <strong className="tabular-nums text-stone-900">{field.format(field.value)}</strong>
              </span>
            ))}
            .
          </p>
          <ToolButton
            size="sm"
            variant="primary"
            className="mt-2"
            onClick={() => {
              tool.trackAction("carry");
              const next: Partial<Record<K, string>> = {};
              for (const field of offers) next[field.key] = carryText(field.value);
              fill(next);
            }}
          >
            Use {offers.length === 1 ? "it" : "them"} here
          </ToolButton>
        </div>
      ) : null}

      {question.forNow ? <UseForNow label={question.forNow.label} onClick={() => fill(question.forNow?.values ?? {})} note={question.forNow.note} /> : null}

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
          {editing ? "Back to my result" : question.optional && untouched ? (last ? "Skip and see my result" : "Skip") : last ? "See my result" : "Next"}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </ToolButton>
      </div>
    </form>
  );
}

/* ====================== the answer ====================== */

function AnswerScreen<K extends string>({
  tool,
  guide,
  example,
  emailValues,
  headingRef,
  onStart,
  onChange,
}: {
  readonly tool: Tool<K>;
  readonly guide: CalcGuideSpec<K>;
  readonly example: boolean;
  readonly emailValues: Record<string, string>;
  readonly headingRef: React.RefObject<HTMLHeadingElement | null>;
  readonly onStart: () => void;
  readonly onChange: (questionIndex: number) => void;
}) {
  const chosen = CALCULATOR_NEXT_STEPS[tool.slug][0];
  const next = guide.next ?? { href: chosen.href, label: `Next: ${chosen.title}`, note: chosen.text };

  if (!guide.answer) {
    return (
      <div>
        <p className={guideEyebrow}>Almost there</p>
        <h2 ref={headingRef} tabIndex={-1} className={guideHeading}>
          One answer needs another look.
        </h2>
        <p className={guideHelp}>{guide.problem}</p>
        <div className="mt-6">
          <ToolButton variant="primary" onClick={() => onChange(0)} className={guideBigButton}>
            Go through the questions
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </ToolButton>
        </div>
      </div>
    );
  }

  return (
    <div>
      {example ? (
        <div className="mb-5 rounded-xl border border-[#C2A05A]/50 bg-amber-50/70 px-4 py-3 text-sm leading-relaxed text-stone-700">
          <strong className="text-stone-900">This is an example shop, not yours.</strong> Its numbers are listed under the result.
        </div>
      ) : tool.restored ? (
        <p className="mb-5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-[13px] text-stone-700">
          {tool.restored === "link" ? "These are the numbers from a shared link." : "These are the numbers you saved in this browser."}
        </p>
      ) : null}

      <p className={guideEyebrow}>{example ? "The example's result" : "Your result"}</p>
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        {example ? "The example's result" : "Your result"}
      </h2>
      <div className="mt-2 space-y-4">{guide.answer}</div>

      {example ? (
        <div className="mt-6">
          <ToolButton variant="primary" onClick={onStart} className={`${guideBigButton} sm:w-full`}>
            Now work out mine
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </ToolButton>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <Link
              href={next.href}
              onClick={() => tool.trackGuide("next-tool")}
              className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#A4823A] px-5 py-3 text-center text-[15px] font-semibold text-[#080907] hover:bg-[#C2A05A] ${focusRing}`}
            >
              {next.label}
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
            {next.note ? <p className="mt-2 text-center text-xs leading-relaxed text-stone-500">{next.note}</p> : null}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <ToolButton icon={Printer} onClick={tool.print} ariaLabel="Print or save as PDF" className="w-full max-sm:px-2">
              <span className="sm:hidden">Print</span>
              <span className="max-sm:hidden">Print or save as PDF</span>
            </ToolButton>
            <ToolButton icon={Save} onClick={tool.save} ariaLabel="Save in this browser" className="w-full max-sm:px-2">
              <span className="sm:hidden">Save</span>
              <span className="max-sm:hidden">Save in this browser</span>
            </ToolButton>
            <ToolButton icon={Link2} onClick={tool.copyLink} ariaLabel="Copy a link to it" className="w-full max-sm:px-2">
              <span className="sm:hidden">Link</span>
              <span className="max-sm:hidden">Copy a link to it</span>
            </ToolButton>
          </div>
          <p className="mt-2 text-center text-xs text-stone-500 sm:hidden">Print it, save it in this browser, or copy a link to these numbers.</p>
          <details className="group mt-3 rounded-xl border border-stone-200 bg-white">
            <summary className={`flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[13px] font-semibold text-stone-800 [&::-webkit-details-marker]:hidden ${focusRing}`}>
              <span className="flex items-center gap-2">
                <Mail aria-hidden="true" className="h-4 w-4 text-stone-500" /> Email me this result
              </span>
              <ChevronDown aria-hidden="true" className="h-4 w-4 text-stone-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-stone-100 px-4 pb-4 pt-3">
              <ResultsEmailForm slug={tool.slug} values={emailValues} bare />
            </div>
          </details>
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
          {guide.questions.map((question, questionIndex) => {
            const recap = question.recap();
            return (
              <li key={question.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <span className={`min-w-0 ${recap ? "text-stone-700" : "text-stone-500"}`}>{recap ?? `${question.label}: skipped`}</span>
                {example ? null : (
                  <button
                    type="button"
                    onClick={() => onChange(questionIndex)}
                    aria-label={`Change: ${question.label}`}
                    className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded px-1 text-[13px] font-semibold text-[#77591B] hover:underline ${focusRing}`}
                  >
                    <Pencil aria-hidden="true" className="h-3.5 w-3.5" /> {recap ? "Change" : "Add"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-5">
        <ToolButton
          icon={BarChart3}
          onClick={() => {
            tool.trackGuide("full");
            tool.setView("full");
          }}
          className="min-h-12 w-full"
        >
          See the full breakdown
        </ToolButton>
        <p className="mt-2 text-center text-xs leading-relaxed text-stone-500">
          Every number side by side, a chart, a what-if table and the math worked with your numbers.
        </p>
      </div>
    </div>
  );
}
