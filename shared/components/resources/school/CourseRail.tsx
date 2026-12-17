"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * One course's lessons as a sideways row. Touch and trackpads scroll it
 * natively (with snap); from md up two arrow buttons page it for a mouse.
 * The lessons are rendered on the server and passed in as children, so the
 * row works, and every link is crawlable, before this script loads.
 */
export function CourseRail({ label, children }: { readonly label: string; readonly children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const page = (direction: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: reduce ? "auto" : "smooth" });
  };

  const button =
    "hidden h-10 w-10 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 shadow-sm transition-colors hover:border-[#C2A05A] disabled:cursor-default disabled:opacity-35 md:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60";

  return (
    <div className="relative">
      <div className="absolute -top-12 right-0 flex gap-2">
        <button type="button" className={button} onClick={() => page(-1)} disabled={edges.start} aria-label={`Previous lessons in ${label}`}>
          <ChevronLeft aria-hidden="true" className="h-5 w-5" />
        </button>
        <button type="button" className={button} onClick={() => page(1)} disabled={edges.end} aria-label={`More lessons in ${label}`}>
          <ChevronRight aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
      <ul
        ref={ref}
        aria-label={`${label} lessons`}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-8 sm:scroll-px-8 sm:px-8"
      >
        {children}
      </ul>
    </div>
  );
}
