"use client";

import { Play, X } from "lucide-react";
import { useRef, useState } from "react";
import { type ToolVideo, videoCrop } from "@/shared/lib/store/videos";

/**
 * A maker's own video standing in for a tool's picture: its frame with a play button, and the player over the page
 * when it is tapped. Nothing is loaded from YouTube's player until then, and it is the no-cookie one.
 *
 * `wide`: the tool page's large picture (16:9). Otherwise the card's small square.
 */
export function VideoPicture({ video, what, wide = false }: { readonly video: ToolVideo; readonly what: string; readonly wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
        className={`relative z-10 block w-full cursor-pointer overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a] ${wide ? "aspect-video rounded-xl" : "aspect-square rounded-lg"}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own frame of the video, already small */}
        <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading={wide ? "eager" : "lazy"} decoding="async" style={wide ? undefined : videoCrop(video.crop)} className={wide ? "absolute inset-0 h-full w-full object-cover" : "absolute max-w-none"} />
        <span aria-hidden="true" className={`absolute flex items-center justify-center rounded-full bg-black/70 text-white ${wide ? "left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2" : "bottom-1 right-1 h-6 w-6"}`}>
          <Play className={wide ? "h-6 w-6" : "h-3 w-3"} fill="currentColor" />
        </span>
        <span className="sr-only">
          Play {video.channel}&rsquo;s video of {what}
        </span>
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} aria-label={`${video.channel} video: ${what}`} className="m-auto w-[min(94vw,56rem)] rounded-2xl border border-[#c2a05a]/45 bg-[#14120e] p-2 text-[#f3ebdd] backdrop:bg-black/80">
        {open ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="aspect-video w-full rounded-xl"
          />
        ) : null}
        <div className="flex items-center justify-between gap-3 px-1.5 pt-2">
          <p className="min-w-0 truncate text-[13px] text-[#c9bfae]">
            {video.channel} on YouTube
          </p>
          <button type="button" onClick={() => dialog.current?.close()} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[14px] font-semibold hover:bg-white/10">
            <X aria-hidden="true" className="h-4 w-4" /> Close
          </button>
        </div>
      </dialog>
    </>
  );
}
