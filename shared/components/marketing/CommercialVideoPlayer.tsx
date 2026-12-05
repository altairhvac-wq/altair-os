"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { COMMERCIAL_CHAPTERS, COMMERCIAL_VIDEO } from "@/shared/lib/site/commercial-video";

/**
 * The commercial as the main content of /how-it-works: a plain player with
 * sound and controls (nothing autoplays), chapter buttons that seek, and
 * `?t=<seconds>` support so the chapter links in the page's VideoObject
 * (Google "key moments") land on the right moment.
 *
 * Until it has been started, a large play button sits over the poster
 * (2026-12-05). Before, the only way to start it was the browser's own small
 * triangle in the bottom corner, on a page whose whole point is to be
 * watched; the home page's tour already had a button like this one. It plays
 * from wherever the video is, so a `?t=` link still starts at its moment.
 */
export function CommercialVideoPlayer() {
  const ref = useRef<HTMLVideoElement>(null);
  // True from the first play on, however it was started (this button, a chapter, a step card, the native control).
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const t = Number(new URLSearchParams(window.location.search).get("t"));
    const video = ref.current;
    if (!video || !Number.isFinite(t) || t <= 0) return;
    const seek = () => {
      video.currentTime = t;
    };
    if (video.readyState >= 1) seek();
    else video.addEventListener("loadedmetadata", seek, { once: true });
  }, []);

  // The "see one job" step cards elsewhere on the page are server-rendered
  // buttons carrying `data-seek="<seconds>"`; one listener here plays the
  // video from that moment and brings it into view.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-seek]") : null;
      const video = ref.current;
      const seconds = Number(button?.dataset.seek);
      if (!button || !video || !Number.isFinite(seconds) || seconds < 0) return;
      event.preventDefault();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      video.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      video.currentTime = seconds;
      video.play().catch(() => undefined);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const jump = (seconds: number) => {
    const video = ref.current;
    if (!video) return;
    video.currentTime = seconds;
    video.play().catch(() => undefined);
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl border border-[rgba(230,227,220,0.14)] bg-black shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
        <video
          ref={ref}
          className="block aspect-video w-full bg-black"
          src={COMMERCIAL_VIDEO.file}
          poster={COMMERCIAL_VIDEO.poster}
          controls
          playsInline
          preload="metadata"
          aria-label={COMMERCIAL_VIDEO.title}
          onPlay={() => setStarted(true)}
        />
        {!started ? (
          <button
            type="button"
            onClick={() => ref.current?.play().catch(() => undefined)}
            className="group absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0a0b09]/35 text-white focus-visible:outline-none"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-b from-[#f5e6a3] to-[#c2a05a] text-[#0a0907] shadow-[0_0_0_10px_rgba(194,160,90,0.18),0_20px_50px_-10px_rgba(0,0,0,0.9)] transition group-hover:scale-105 group-focus-visible:ring-4 group-focus-visible:ring-[#c2a05a]/60 sm:h-20 sm:w-20">
              <Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <span className="rounded-full bg-[#0a0b09]/75 px-4 py-1.5 text-center leading-tight backdrop-blur-sm">
              <span className="block text-sm font-semibold sm:text-base">Watch one job, first call to paid</span>
              <span className="block text-[11px] text-slate-300 sm:text-xs">2:27 · with sound</span>
            </span>
          </button>
        ) : null}
      </div>
      <ol className="mt-4 flex flex-wrap gap-2" aria-label="Chapters">
        {COMMERCIAL_CHAPTERS.map((chapter) => (
          <li key={chapter.seconds}>
            <button
              type="button"
              onClick={() => jump(chapter.seconds)}
              className="rounded-full border border-[rgba(230,227,220,0.14)] bg-[rgba(24,28,22,0.55)] px-3 py-1.5 text-left text-xs text-[#c9bfae] transition-colors hover:border-[#c2a05a]/60 hover:text-[#fff9ea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/55"
            >
              <span className="font-semibold text-[#c2a05a]">{chapter.at}</span> {chapter.label}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
