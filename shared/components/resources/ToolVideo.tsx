"use client";

import { useState } from "react";
import { ArrowUpRight, BellRing, Play } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { BUSINESS_CHANNEL_SUBSCRIBE_URL, BUSINESS_VIDEOS, videoClock, type BusinessVideoKey } from "@/shared/lib/site/business-videos";

/**
 * The tool's own video from the Altair Operating System channel, below the tool.
 *
 * Like the School lesson player, the page shows YouTube's cover picture only.
 * The player (a frame and its scripts) loads when someone presses play, so a
 * visitor who never presses play never downloads it. Without this script the
 * cover is a plain link to the video on YouTube.
 */

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";

export function ToolVideo({ video: key, className = "" }: { readonly video: BusinessVideoKey; readonly className?: string }) {
  const video = BUSINESS_VIDEOS[key];
  const [playing, setPlaying] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${video.youtubeId}`;
  const label = `tool-video-${key}`.slice(0, 64);

  return (
    <section
      aria-label="Watch it worked out"
      className={`mx-auto max-w-4xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm print:hidden md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ${className}`}
    >
      <div className="relative aspect-video bg-[#0d0f0c]">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&playsinline=1&rel=0`}
            title={video.title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <a
            href={watch}
            onClick={(event) => {
              // Let "open in new tab" do what the visitor asked for.
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              trackEngagement("video_play", label);
              setPlaying(true);
            }}
            aria-label={`Play the video: ${video.title}, ${videoClock(video.seconds)}`}
            className={`group absolute inset-0 block overflow-hidden ${focusRing}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own cover, already sized and cached */}
            <img
              src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
              srcSet={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg 480w, https://i.ytimg.com/vi/${video.youtubeId}/sddefault.jpg 640w`}
              sizes="(min-width: 768px) 32rem, 100vw"
              width={480}
              height={360}
              alt=""
              loading="lazy"
              decoding="async"
              // These covers are 4:3 with black bars; object-cover in a 16:9 box crops exactly the bars.
              className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#C2A05A] text-[#0d0f0c] shadow-lg transition-transform group-hover:scale-105 sm:h-16 sm:w-16">
                <Play aria-hidden="true" className="h-6 w-6 translate-x-0.5 fill-current sm:h-7 sm:w-7" />
              </span>
            </span>
            <span className="absolute bottom-3 left-3 rounded-md bg-black/75 px-2 py-1 text-[12px] font-semibold tabular-nums text-white">
              Play · {videoClock(video.seconds)}
            </span>
          </a>
        )}
      </div>

      <div className="flex min-w-0 flex-col p-4 sm:p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">Watch it worked out</p>
        <h2 className="mt-1.5 text-[17px] font-semibold leading-snug text-stone-900">{video.title}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-stone-600">{video.description}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4">
          <a
            href={BUSINESS_CHANNEL_SUBSCRIBE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEngagement("video_play", `subscribe-${key}`.slice(0, 64))}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full bg-stone-900 px-4 text-[13px] font-semibold text-white hover:bg-stone-700 ${focusRing}`}
          >
            <BellRing aria-hidden="true" className="h-4 w-4" />
            Subscribe for more like this
          </a>
          <a
            href={watch}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-10 items-center gap-1 text-[13px] font-medium text-stone-600 underline-offset-4 hover:underline ${focusRing}`}
          >
            Open on YouTube <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
