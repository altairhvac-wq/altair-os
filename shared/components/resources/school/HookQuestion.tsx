"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { Question, type PreparedQuestion } from "./LessonCheck";

/** The question on the School's first screen. Getting it right opens the lesson that explains it. */
export function HookQuestion({ item, lessonHref }: { readonly item: PreparedQuestion; readonly lessonHref: string }) {
  const [right, setRight] = useState(false);

  // A link to a level (#troubleshooting) opens it: the levels are folded, and a fold does not open itself.
  useEffect(() => {
    const openLevel = () => {
      const level = window.location.hash.length > 1 ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null;
      const fold = level?.querySelector("details");
      if (!level || !fold) return;
      fold.open = true;
      level.scrollIntoView({ block: "start" });
    };
    openLevel();
    window.addEventListener("hashchange", openLevel);
    return () => window.removeEventListener("hashchange", openLevel);
  }, []);

  return (
    <>
      <p className="mb-2 text-[14px] font-medium text-[#77591B]">Try one</p>
      <Question
        item={item}
        onRight={() => {
          trackEngagement("calculator_used", "school-hook");
          setRight(true);
        }}
      />
      {right ? (
        <Link
          href={lessonHref}
          data-track="school-hook-lesson"
          className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0d0f0c] px-4 py-2 text-sm font-semibold text-[#fff9ea] hover:bg-[#25281f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2"
        >
          Watch it happen, 3 min <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      ) : null}
    </>
  );
}
