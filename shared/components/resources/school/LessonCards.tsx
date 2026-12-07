import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clapperboard } from "lucide-react";
import {
  PLACEHOLDER_LABEL,
  lessonMinutes,
  youtubeThumbnail,
  youtubeWatchUrl,
  type SchoolLesson,
  type SchoolPlaceholder,
} from "@/shared/lib/resources/school";
import { schoolLessonPage, schoolLessonPath } from "@/shared/lib/resources/school-lesson-pages";
import { TrackedLessonLink } from "./TrackedLessonLink";

/**
 * The two cards a course row holds: a live lesson (its YouTube cover, opens
 * YouTube) and a placeholder (the same footprint, not a link) for a spot
 * whose video is still being made or planned. Server components; only the
 * link that records the play is a client island.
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
  trackPrefix = "school",
}: {
  readonly lesson: SchoolLesson;
  readonly number: number;
  /** Analytics label prefix: "school" on /school, "library" on the business shelf. */
  readonly trackPrefix?: "school" | "library";
}) {
  const { youtubeId, seconds } = lesson.video;
  // A lesson that is written out on the site opens its own page (the video is
  // the first thing on it); the others still open YouTube.
  const hasPage = Boolean(schoolLessonPage(lesson.slug));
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
          {hasPage ? "Watch and read the lesson" : "Watch on YouTube"}
          {hasPage ? <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /> : <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />}
        </span>
      </span>
    </>
  );
  if (hasPage) {
    return (
      <Link
        href={schoolLessonPath(lesson.slug)}
        data-track={`${trackPrefix}-page-${lesson.slug}`.slice(0, 64)}
        aria-label={`Lesson ${number}: ${lesson.title}, ${lessonMinutes(seconds)}: watch and read the lesson`}
        className={cardClass}
      >
        {body}
      </Link>
    );
  }
  return (
    <TrackedLessonLink
      href={youtubeWatchUrl(youtubeId)}
      label={`${trackPrefix}-${lesson.slug}`}
      ariaLabel={`Lesson ${number}: ${lesson.title}, ${lessonMinutes(seconds)} (opens YouTube in a new tab)`}
      className={cardClass}
    >
      {body}
    </TrackedLessonLink>
  );
}

const STATUS_TONE: Record<SchoolPlaceholder["status"], string> = {
  production: "bg-[#C2A05A] text-[#0d0f0c]",
  planned: "bg-white/15 text-[#e8d9ac]",
  coming: "bg-white/10 text-stone-300",
};

export function PlaceholderCard({ slot, number }: { readonly slot: SchoolPlaceholder; readonly number: number }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-dashed border-stone-300 bg-stone-50/80">
      <div
        aria-hidden="true"
        className="relative flex aspect-video items-center justify-center bg-[#16191a] [background-image:linear-gradient(rgba(194,160,90,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(194,160,90,0.12)_1px,transparent_1px)] [background-size:20px_20px]"
      >
        <Clapperboard className="h-8 w-8 text-[#C2A05A]/70" />
        <span className={`absolute bottom-2.5 right-2.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[slot.status]}`}>
          {PLACEHOLDER_LABEL[slot.status]}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">Lesson {number}</p>
        <p className="mt-1 text-[15px] font-semibold leading-snug tracking-tight text-stone-700">{slot.title}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-stone-500">{slot.learn}</p>
        <p className="mt-auto pt-3 text-[13px] text-stone-500">
          <span className="sr-only">{PLACEHOLDER_LABEL[slot.status]}. </span>
          Not published yet
        </p>
      </div>
    </div>
  );
}
