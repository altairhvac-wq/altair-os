import { ArrowUpRight } from "lucide-react";
import {
  lessonMinutes,
  youtubeThumbnail,
  youtubeWatchUrl,
  type VideoLesson,
} from "@/shared/lib/resources/school";
import { TrackedLessonLink } from "./TrackedLessonLink";

/**
 * A business video on /resources/library: its YouTube cover, opens YouTube.
 * (The School's own lessons have pages on this site; see /school.)
 *
 * ============ WHY A PLAIN <img> ============
 * YouTube already serves small, cached JPEG covers (320x180 is about 10 KB).
 * Sending them through next/image would spend image-optimization work to
 * re-encode a file that is already the right size. Each cover is lazy,
 * decoded off the main thread, and has its width and height set so nothing
 * shifts as it arrives. No iframe, no YouTube script, nothing autoplays.
 */

export const cardWidth = "w-[16.5rem] shrink-0 snap-start sm:w-[18rem]";
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";

export function LessonCard({
  lesson,
  number,
}: {
  readonly lesson: VideoLesson;
  readonly number: number;
}) {
  const { youtubeId, seconds } = lesson.video;
  const cardClass = `group flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm transition-colors hover:border-[#C2A05A] ${focusRing}`;
  const body = (
    <>
      <span className="relative block aspect-video overflow-hidden bg-stone-900">
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own small cover; see the note above */}
        <img
          src={youtubeThumbnail(youtubeId, "mq")}
          srcSet={`${youtubeThumbnail(youtubeId, "mq")} 320w, ${youtubeThumbnail(youtubeId, "hq")} 480w`}
          sizes="(min-width: 640px) 288px, 264px"
          width={320}
          height={180}
          loading="lazy"
          decoding="async"
          alt=""
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
          {lessonMinutes(seconds)}
        </span>
      </span>
      <span className="flex flex-1 flex-col px-4 pb-4 pt-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77591B]">Lesson {number}</span>
        <span className="mt-1 text-[15px] font-semibold leading-snug tracking-tight text-[#0A0A0A] group-hover:text-[#77591B]">
          {lesson.title}
        </span>
        <span className="mt-1.5 text-[13px] leading-relaxed text-stone-600">{lesson.learn}</span>
        <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-semibold text-[#77591B]">
          Watch on YouTube
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      </span>
    </>
  );
  return (
    <TrackedLessonLink
      href={youtubeWatchUrl(youtubeId)}
      label={`library-${lesson.slug}`}
      ariaLabel={`Lesson ${number}: ${lesson.title}, ${lessonMinutes(seconds)} (opens YouTube in a new tab)`}
      className={cardClass}
    >
      {body}
    </TrackedLessonLink>
  );
}
