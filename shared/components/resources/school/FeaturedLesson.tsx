"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";

/**
 * The big video at the top of /school: press play and the lesson starts right
 * here, no click into another page first. Until then it is only the cover
 * picture, so a visitor who never presses play never downloads YouTube's
 * player. Before this script loads, the cover is a plain link to the video.
 * It sits on the dark first screen, so it has a thin gold edge and a warm glow.
 */

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function FeaturedLesson({ slug, title, youtubeId, seconds }: { readonly slug: string; readonly title: string; readonly youtubeId: string; readonly seconds: number }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-[#0d0f0c] ring-1 ring-[rgba(194,160,90,0.38)] shadow-[0_30px_80px_-36px_rgba(194,160,90,0.5)]">
      {playing ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&playsinline=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <a
          href={`https://www.youtube.com/watch?v=${youtubeId}`}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            trackEngagement("video_play", `school-featured-${slug}`.slice(0, 64));
            setPlaying(true);
          }}
          aria-label={`Play: ${title}, ${clock(seconds)}`}
          className={`group absolute inset-0 block ${focusRing}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own cover, already sized and cached */}
          <img
            src={`https://i.ytimg.com/vi/${youtubeId}/sddefault.jpg`}
            srcSet={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg 480w, https://i.ytimg.com/vi/${youtubeId}/sddefault.jpg 640w, https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg 1280w`}
            sizes="(min-width: 1024px) 60vw, 100vw"
            width={640}
            height={480}
            alt=""
            fetchPriority="high"
            // The 4:3 covers have black bars; object-cover in a 16:9 box crops exactly the bars. maxres is 16:9 already.
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#C2A05A] text-[#0d0f0c] shadow-lg transition-transform group-hover:scale-110 sm:h-20 sm:w-20">
              <Play aria-hidden="true" className="h-7 w-7 translate-x-0.5 fill-current sm:h-8 sm:w-8" />
            </span>
          </span>
          <span className="absolute bottom-3 left-3 rounded-md bg-black/75 px-2.5 py-1 text-[12.5px] font-semibold tabular-nums text-white">
            Play · {clock(seconds)}
          </span>
        </a>
      )}
    </div>
  );
}
