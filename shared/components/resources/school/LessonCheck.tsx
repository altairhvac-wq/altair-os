"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { markLessonDone } from "@/shared/hooks/useSchoolProgress";
import { trackEngagement } from "@/shared/lib/analytics/client";

/** One question with its choices already in order. */
export type PreparedQuestion = { readonly q: string; readonly choices: readonly string[]; readonly answer: number; readonly why: string };

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";

/**
 * A single question. A wrong pick says so and lets you try again; the reason
 * shows once the right one is picked.
 */
export function Question({ item, number, onRight }: { readonly item: PreparedQuestion; readonly number?: number; readonly onRight?: () => void }) {
  const [picked, setPicked] = useState<readonly number[]>([]);
  const solved = picked.includes(item.answer);
  const pick = (index: number) => {
    if (solved || picked.includes(index)) return;
    setPicked([...picked, index]);
    if (index === item.answer) onRight?.();
  };
  return (
    <fieldset className="min-w-0">
      <legend className="text-[15.5px] font-semibold leading-snug text-stone-900">
        {number ? <span className="mr-2 tabular-nums text-stone-500">{number}.</span> : null}
        {item.q}
      </legend>
      <div className="mt-3 grid gap-2">
        {item.choices.map((choice, index) => {
          const right = solved && index === item.answer;
          const wrong = picked.includes(index) && index !== item.answer;
          return (
            <button
              key={choice}
              type="button"
              onClick={() => pick(index)}
              aria-pressed={picked.includes(index)}
              className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-[15px] leading-snug transition-colors ${focusRing} ${
                right
                  ? "border-emerald-600 bg-emerald-50 font-semibold text-emerald-950"
                  : wrong
                    ? "border-red-300 bg-red-50 text-red-900"
                    : solved
                      ? "border-stone-200 bg-white text-stone-500"
                      : "border-stone-300 bg-white text-stone-800 hover:border-[#C2A05A] hover:bg-[#fbf6e9]"
              }`}
            >
              <span className="min-w-0">{choice}</span>
              {right ? <Check aria-hidden="true" className="h-4 w-4 shrink-0" /> : wrong ? <X aria-hidden="true" className="h-4 w-4 shrink-0" /> : null}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={`text-[15px] leading-relaxed ${picked.length ? "mt-3" : ""} ${solved ? "text-stone-700" : "text-red-800"}`}>
        {solved ? (
          <>
            <strong className="text-emerald-800">Right.</strong> {item.why}
          </>
        ) : picked.length ? (
          "Not that one. Try again."
        ) : null}
      </p>
    </fieldset>
  );
}

export function LessonCheck({
  slug,
  questions,
  next,
}: {
  readonly slug: string;
  readonly questions: readonly PreparedQuestion[];
  readonly next?: { readonly href: string; readonly title: string };
}) {
  const [right, setRight] = useState<readonly number[]>([]);
  const done = right.length === questions.length;
  const onRight = (index: number) => () => {
    trackEngagement("calculator_used", `school-check-${slug}`.slice(0, 64));
    const now = right.includes(index) ? right : [...right, index];
    setRight(now);
    if (now.length === questions.length) markLessonDone(slug);
  };
  return (
    <div>
      <div className="space-y-8">
        {questions.map((item, index) => (
          <Question key={item.q} item={item} number={index + 1} onRight={onRight(index)} />
        ))}
      </div>
      <div aria-live="polite">
        {done ? (
          <div className="mt-8 flex flex-col gap-3 rounded-xl bg-[#0d0f0c] px-5 py-4 text-[#fff9ea] sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] leading-snug">
              <strong>Lesson finished.</strong> It is checked off on this device.
            </p>
            {next ? (
              <Link href={next.href} data-track={`school-next-${slug}`.slice(0, 64)} className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#C2A05A] px-4 py-2 text-sm font-semibold text-[#0d0f0c] hover:bg-[#d2b26d] ${focusRing}`}>
                Next: {next.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
