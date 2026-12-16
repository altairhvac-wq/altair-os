"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Play } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";

/**
 * The lesson's video, played on our page.
 *
 * ============ WHY THE PLAYER WAITS FOR A TAP ============
 * The page opens with the cover picture only. YouTube's player (a frame and
 * its scripts) loads when someone presses play or a chapter, so a visitor who
 * never presses play never downloads it. The video streams from YouTube, not
 * from us. Before this script loads, or if it fails, every control is still a
 * plain link to the same moment on YouTube.
 *
 * Links elsewhere on the page with `data-lesson-part` (the pictures in the
 * written lesson) play that part here too.
 */

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function LessonVideo({
  slug,
  title,
  youtubeId,
  seconds,
  chapters,
}: {
  readonly slug: string;
  readonly title: string;
  readonly youtubeId: string;
  readonly seconds: number;
  readonly chapters: readonly (readonly [number, string])[];
}) {
  // `n` makes a fresh frame each time, so pressing the same chapter twice restarts it there.
  const [playing, setPlaying] = useState<{ start: number; n: number } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const watch = `https://www.youtube.com/watch?v=${youtubeId}`;

  const play = (event: Pick<MouseEvent, "metaKey" | "ctrlKey" | "shiftKey" | "preventDefault">, start: number) => {
    // Let "open in new tab" do what the visitor asked for.
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    trackEngagement("video_play", `lesson-${slug}`.slice(0, 64));
    setPlaying((now) => ({ start, n: (now?.n ?? 0) + 1 }));
    const box = top.current?.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight)) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      top.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }
  };

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const part = event.target instanceof Element ? event.target.closest<HTMLElement>("a[data-lesson-part]") : null;
      if (part && event.button === 0) play(event, Number(part.dataset.lessonPart));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm lg:grid lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
      <div ref={top} className="relative aspect-video scroll-mt-24 self-start bg-[#0d0f0c]">
        {playing ? (
          <iframe
            key={playing.n}
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&playsinline=1&rel=0&start=${playing.start}`}
            title={title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <a href={watch} onClick={(event) => play(event, 0)} aria-label={`Play the lesson: ${title}, ${clock(seconds)}`} className={`group absolute inset-0 block overflow-hidden ${focusRing}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own cover, already sized and cached */}
            <img
              src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
              srcSet={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg 480w, https://i.ytimg.com/vi/${youtubeId}/sddefault.jpg 640w`}
              sizes="(min-width: 1024px) 60vw, 100vw"
              width={480}
              height={360}
              alt=""
              // These covers are 4:3 with black bars; object-cover in a 16:9 box crops exactly the bars.
              className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#C2A05A] text-[#0d0f0c] shadow-lg transition-transform group-hover:scale-105 sm:h-20 sm:w-20">
                <Play aria-hidden="true" className="h-7 w-7 translate-x-0.5 fill-current sm:h-8 sm:w-8" />
              </span>
            </span>
            <span className="absolute bottom-3 left-3 rounded-md bg-black/75 px-2 py-1 text-[12px] font-semibold tabular-nums text-white">
              Play the lesson · {clock(seconds)}
            </span>
          </a>
        )}
      </div>

      <div className="flex min-w-0 flex-col p-4 sm:p-5">
        {chapters.length > 0 ? (
          <details className="group/ch min-w-0" open>
            <summary className={`cursor-pointer list-none text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B] [&::-webkit-details-marker]:hidden ${focusRing}`}>
              Jump to a part
            </summary>
            <ol className="mt-2 max-h-56 space-y-0.5 overflow-y-auto pr-1 text-[14px] lg:max-h-72">
              {chapters.map(([start, name]) => (
                <li key={start}>
                  <a href={`${watch}&t=${start}s`} onClick={(event) => play(event, start)} className={`flex min-h-9 items-center gap-3 rounded-lg px-2 py-1 text-stone-700 hover:bg-stone-100 hover:text-stone-900 ${focusRing}`}>
                    <span className="w-9 shrink-0 tabular-nums text-stone-500">{clock(start)}</span>
                    <span className="min-w-0 leading-snug">{name}</span>
                  </a>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
        <a
          href={watch}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEngagement("video_play", `youtube-${slug}`.slice(0, 64))}
          className={`mt-3 inline-flex min-h-9 items-center gap-1 self-start px-2 text-[13px] font-medium text-stone-600 underline-offset-4 hover:underline ${focusRing}`}
        >
          Open on YouTube to like or subscribe <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
