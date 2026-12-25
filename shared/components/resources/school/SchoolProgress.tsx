"use client";

import Link from "next/link";
import { GOLD_PRIMARY_BUTTON_FILL } from "@/shared/lib/site/bands";
import { ArrowRight, Check } from "lucide-react";
import { markLessonDone, useSchoolProgress } from "@/shared/hooks/useSchoolProgress";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";

/** The check mark beside a finished lesson. Nothing until this device has finished it. */
export function LessonTick({ slug }: { readonly slug: string }) {
  if (!useSchoolProgress().includes(slug)) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-900">
      <Check aria-hidden="true" className="h-3 w-3" /> Done
    </span>
  );
}

/** "Pick up where you left off", only for someone who has finished a lesson here before. It sits on the School's dark first screen, as the lit card. */
export function ContinueBar({ lessons }: { readonly lessons: readonly { readonly slug: string; readonly title: string; readonly href: string }[] }) {
  const done = useSchoolProgress();
  const finished = lessons.filter((lesson) => done.includes(lesson.slug)).length;
  if (finished === 0) return null;
  const next = lessons.find((lesson) => !done.includes(lesson.slug));
  return (
    <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#c2a05a]/55 bg-[linear-gradient(165deg,rgba(50,42,25,0.6),rgba(14,17,13,0.92))] px-5 py-4 text-[#fff9ea] sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[15px] leading-snug">
        You have finished <strong>{finished} of {lessons.length}</strong> lessons.
      </p>
      {next ? (
        <Link href={next.href} data-track="school-continue" className={`${GOLD_PRIMARY_BUTTON_FILL} min-h-11 px-4 py-2 text-sm`}>
          Continue: {next.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </Link>
      ) : null}
    </div>
  );
}

/** The big Next button at the end of a lesson. Pressing it checks the lesson off. */
export function NextLesson({ slug, href, title, learn }: { readonly slug: string; readonly href: string; readonly title: string; readonly learn: string }) {
  return (
    <Link
      href={href}
      onClick={() => markLessonDone(slug)}
      data-track={`school-next-${slug}`.slice(0, 64)}
      className={`group flex items-center justify-between gap-4 rounded-2xl bg-[#0d0f0c] px-5 py-5 text-[#fff9ea] hover:bg-[#25281f] sm:px-7 ${focusRing}`}
    >
      <span className="min-w-0">
        <span className="block text-[12px] font-semibold text-[#e8d9ac]">Next lesson</span>
        <span className="mt-1 block text-lg font-semibold leading-snug sm:text-xl">{title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-[#c9bfae]">{learn}</span>
      </span>
      <ArrowRight aria-hidden="true" className="h-6 w-6 shrink-0 text-[#C2A05A] transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
