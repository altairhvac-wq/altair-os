import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ResourceChrome, ResourceMain, resourceLinkClass } from "@/shared/components/resources/ResourcePageShell";
import { CourseRail } from "@/shared/components/resources/school/CourseRail";
import { LessonCard, PlaceholderCard, cardWidth } from "@/shared/components/resources/school/LessonCards";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LIBRARY_PATH } from "@/shared/lib/resources/catalog";
import {
  SCHOOL_COURSES,
  SCHOOL_PATH,
  isoDuration,
  liveLessons,
  youtubeThumbnail,
  youtubeWatchUrl,
} from "@/shared/lib/resources/school";
import { YOUTUBE_CHANNELS } from "@/shared/lib/resources/youtube-feed";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { UTAH_HVAC_LICENSE_PATH, UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /school: the Altair HVAC School. Twelve courses in the order a tech learns
 * HVAC, each a row of lessons; every lesson is a free 3D video on YouTube.
 * The curriculum and the rule for which spots show a video live in
 * shared/lib/resources/school.ts. Fully static: no feed, no database, no
 * iframe, so the page is cheap to serve and fast to open on a phone.
 */

const TITLE = "Free HVAC School: 3D Video Lessons";
const DESCRIPTION =
  "A free HVAC school in 12 courses, in the order a tech learns it: basics, electrical, compressors, refrigerants, furnaces, boilers, troubleshooting, rooftop units, chillers and controls. Every lesson is a 3D cut-open video.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: SCHOOL_PATH, title: TITLE, description: DESCRIPTION }),
};

const school = YOUTUBE_CHANNELS.find((channel) => channel.key === "hvac-exploration");

function structuredData(): Record<string, unknown> {
  let position = 0;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: TITLE,
    description: DESCRIPTION,
    url: `${PUBLIC_SITE_ORIGIN}${SCHOOL_PATH}`,
    isPartOf: { "@type": "WebSite", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
    publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
    isAccessibleForFree: true,
    // Only lessons with a published video; placeholders are not videos.
    mainEntity: {
      "@type": "ItemList",
      itemListElement: SCHOOL_COURSES.flatMap((course) =>
        liveLessons(course).map((lesson) => {
          position += 1;
          return {
            "@type": "ListItem",
            position,
            item: {
              "@type": "VideoObject",
              name: lesson.title,
              description: lesson.learn,
              thumbnailUrl: youtubeThumbnail(lesson.video.youtubeId, "hq"),
              uploadDate: lesson.video.uploaded,
              duration: isoDuration(lesson.video.seconds),
              embedUrl: `https://www.youtube.com/embed/${lesson.video.youtubeId}`,
              url: youtubeWatchUrl(lesson.video.youtubeId),
            },
          };
        }),
      ),
    },
  };
}

export default function SchoolPage() {
  const totals = SCHOOL_COURSES.reduce(
    (sum, course) => {
      const live = liveLessons(course);
      return {
        spots: sum.spots + course.lessons.length,
        live: sum.live + live.length,
        seconds: sum.seconds + live.reduce((s, lesson) => s + lesson.video.seconds, 0),
      };
    },
    { spots: 0, live: 0, seconds: 0 },
  );
  const hours = Math.round(totals.seconds / 360) / 10;

  return (
    <ResourceChrome>
      <ResourceMain width="app">
        <JsonLdScript data={structuredData()} />

        <header className="max-w-3xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]">Altair HVAC School</p>
          <h1 className="mt-3 text-[2rem] font-semibold leading-tight tracking-tight text-[#0A0A0A] sm:text-5xl">
            Learn HVAC from the inside
          </h1>
          <p className="mt-4 text-base leading-relaxed text-stone-700 sm:text-lg">
            A free HVAC school in {SCHOOL_COURSES.length} courses, in the order a tech learns it. Every lesson cuts the
            equipment open in 3D and shows how it works and why it fails. Lessons play on YouTube; no account needed.
          </p>
          <p className="mt-4 text-sm text-stone-600">
            <span className="font-semibold text-stone-900">{totals.live} lessons</span> to watch now, about {hours} hours
            {" · "}
            {totals.spots - totals.live} more in the plan
          </p>
        </header>

        <nav aria-label="Courses" className="mt-8">
          <ol className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {SCHOOL_COURSES.map((course, index) => (
              <li key={course.id} className="w-[15rem] shrink-0 snap-start sm:w-auto">
                <a
                  href={`#${course.id}`}
                  className="flex h-full min-h-11 items-center gap-3 rounded-xl border border-stone-200/80 bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors hover:border-[#C2A05A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/50"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0d0f0c] text-xs font-semibold tabular-nums text-[#e8d9ac]">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 font-medium leading-snug text-stone-900">{course.title}</span>
                  <span className="shrink-0 text-xs tabular-nums text-stone-500">
                    {liveLessons(course).length}/{course.lessons.length}
                  </span>
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-stone-500">
            <span className="sm:hidden">Swipe for all {SCHOOL_COURSES.length} courses. </span>
            The numbers show lessons published out of lessons planned.
          </p>
        </nav>

        <aside
          aria-label="Utah license exam practice"
          className="mt-8 flex flex-col gap-3 rounded-2xl border border-[#C2A05A]/50 bg-[#fbf6e9] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">Getting licensed in Utah?</p>
            <p className="mt-1 text-sm leading-relaxed text-stone-700">
              Study with the free{" "}
              <span className="font-semibold text-stone-900">H100 HVAC and Business and Law practice exam</span>: 418
              fact-checked questions, timed like the real test. New to licensing? Start with the{" "}
              <Link href={UTAH_HVAC_LICENSE_PATH} className={resourceLinkClass}>
                Utah HVAC license guide
              </Link>
              .
            </p>
          </div>
          <Link
            href={UTAH_PRACTICE_EXAM_PATH}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0d0f0c] px-4 py-2.5 text-sm font-semibold text-[#fff9ea] transition-colors hover:bg-[#25281f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60"
          >
            Take the practice exam
          </Link>
        </aside>

        <div className="mt-12 space-y-14">
          {SCHOOL_COURSES.map((course, index) => {
            const live = liveLessons(course).length;
            return (
              <section key={course.id} id={course.id} aria-labelledby={`${course.id}-title`} className="scroll-mt-24">
                <div className="pr-0 md:pr-28">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">
                    Course {index + 1} · {live} of {course.lessons.length} lessons published
                  </p>
                  <h2 id={`${course.id}-title`} className="mt-1.5 text-xl font-semibold tracking-tight text-[#0A0A0A] sm:text-2xl">
                    {course.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600">{course.summary}</p>
                </div>
                <div className="mt-5">
                  <CourseRail label={`Course ${index + 1}`}>
                    {course.lessons.map((slot, lessonIndex) => (
                      <li key={slot.slug} id={`${course.id}-${slot.slug}`} className={cardWidth}>
                        {slot.status === "live" ? (
                          <LessonCard lesson={slot} number={lessonIndex + 1} />
                        ) : (
                          <PlaceholderCard slot={slot} number={lessonIndex + 1} />
                        )}
                      </li>
                    ))}
                  </CourseRail>
                </div>
              </section>
            );
          })}
        </div>

        <aside className="mt-16 grid gap-4 md:grid-cols-2">
          {school ? (
            <a
              href={school.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-2xl bg-[#0d0f0c] px-6 py-6 text-[#fff9ea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60"
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C2A05A]">Free on YouTube</span>
              <span className="mt-2 flex items-center gap-1.5 text-lg font-semibold">
                Subscribe on YouTube
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </span>
              <span className="mt-1 block text-sm text-[#c9bfae]">
                Placeholder lessons switch to the real video here as each one is published.
              </span>
            </a>
          ) : null}
          <div className="rounded-2xl border border-stone-200/80 bg-white px-6 py-6 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">Run an HVAC shop?</p>
            <p className="mt-2 text-lg font-semibold text-[#0A0A0A]">Pricing, pay and profit</p>
            <p className="mt-1 text-sm text-stone-600">
              Guides and videos on running the business are in the{" "}
              <Link href={RESOURCES_LIBRARY_PATH} className={resourceLinkClass}>
                videos and articles library
              </Link>
              .
            </p>
          </div>
        </aside>
      </ResourceMain>
    </ResourceChrome>
  );
}
