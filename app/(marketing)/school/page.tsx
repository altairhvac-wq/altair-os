import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronDown } from "lucide-react";
import { ResourceChrome, ResourceMain } from "@/shared/components/resources/ResourcePageShell";
import { HookQuestion } from "@/shared/components/resources/school/HookQuestion";
import { ContinueBar, LessonTick } from "@/shared/components/resources/school/SchoolProgress";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LIBRARY_PATH } from "@/shared/lib/resources/catalog";
import { SCHOOL_CHECKS, checkChoices } from "@/shared/lib/resources/school-checks";
import { SCHOOL_WRITTEN } from "@/shared/lib/resources/school-written";
import {
  SCHOOL_LEVELS,
  SCHOOL_PATH,
  STRAND_LABEL,
  isOpen,
  lessonMinutes,
  openLessons,
  schoolLessonPath,
  youtubeThumbnail,
  type OpenLesson,
  type SchoolStrand,
} from "@/shared/lib/resources/school";
import { YOUTUBE_CHANNELS } from "@/shared/lib/resources/youtube-feed";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /school: the front door of the HVAC School.
 *
 * ============ WHY IT OPENS WITH A QUESTION (owner, 2026-12-15) ============
 * The page was a list of links to YouTube, and people who came from ChatGPT
 * left after about 25 seconds. Now the first screen gives them something to
 * answer and a place to start, every lesson opens on our own page, and the
 * lessons run in one line of seven levels where each builds on the last.
 * Lessons that are not ready are named on one line, never shown as empty cards.
 *
 * Fully static: the curriculum is in shared/lib/resources/school.ts. What a
 * visitor has finished is kept in their own browser.
 */

const TITLE = "Free HVAC School: Learn HVAC Step by Step";
const DESCRIPTION =
  "Learn HVAC in order, free: heat and electricity first, then cooling, furnaces, heat pumps, troubleshooting and commercial. 3D videos, practice and questions.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: SCHOOL_PATH, title: TITLE, description: DESCRIPTION }),
};

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
const school = YOUTUBE_CHANNELS.find((channel) => channel.key === "hvac-exploration");

const STRAND_TONE: Record<SchoolStrand, string> = {
  theory: "bg-sky-100 text-sky-950",
  electrical: "bg-amber-100 text-amber-950",
  equipment: "bg-stone-200 text-stone-800",
  handson: "bg-emerald-100 text-emerald-950",
  troubleshooting: "bg-red-100 text-red-950",
};

/** Where a lesson row says how long it takes. */
function lessonLength(lesson: OpenLesson): string {
  return lesson.video ? `${lessonMinutes(lesson.video.seconds)} video` : `${SCHOOL_WRITTEN[lesson.slug]?.minutes ?? 5} min, read and try`;
}

function structuredData(lessons: readonly OpenLesson[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: "Altair HVAC School",
    description: DESCRIPTION,
    url: `${PUBLIC_SITE_ORIGIN}${SCHOOL_PATH}`,
    provider: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
    isAccessibleForFree: true,
    inLanguage: "en",
    syllabusSections: SCHOOL_LEVELS.map((level) => ({ "@type": "Syllabus", name: level.title, description: level.goal })),
    hasPart: lessons.map((lesson, index) => ({
      "@type": "LearningResource",
      position: index + 1,
      name: lesson.title,
      description: lesson.learn,
      url: `${PUBLIC_SITE_ORIGIN}${schoolLessonPath(lesson.slug)}`,
    })),
  };
}

/** The picture on each level: one of its own lesson covers. A level with nothing open yet has none. */
const LEVEL_COVER: Readonly<Record<string, string>> = {
  foundations: "five-home-systems",
  "cooling-and-controls": "superheat-subcooling",
  "home-systems": "heat-pump-whole-house",
  troubleshooting: "lights-then-shuts-off",
  "commercial-air": "inside-40-ton-rtu",
  "big-systems": "ai-data-center-cooling",
};

const PRACTICE = [
  { href: HVAC_LAB_PATH, title: "HVAC Lab", text: "Work a no-heat call: put the meter on a furnace and find the fault.", track: "school-lab" },
  { href: "/resources/epa-608-practice-test", title: "EPA 608 practice test", text: "Core and all three types, with the reason behind every answer.", track: "school-epa" },
  { href: "/resources/superheat-subcooling-calculator", title: "Superheat and subcooling", text: "Type in your readings and get both numbers.", track: "school-superheat-tool" },
  { href: UTAH_PRACTICE_EXAM_PATH, title: "Utah license practice exam", text: "418 questions for the H100 HVAC and the Business and Law exams.", track: "school-utah-exam" },
] as const;

export default function SchoolPage() {
  const lessons = openLessons();
  const hook = SCHOOL_CHECKS["sensible-latent-heat"][0];
  const first = lessons[0];

  return (
    <ResourceChrome>
      <ResourceMain width="app">
        <JsonLdScript data={structuredData(lessons)} />

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-14">
          <header>
            <h1 className="text-[2rem] font-semibold leading-tight tracking-tight text-[#0A0A0A] sm:text-5xl">Learn HVAC, one step at a time</h1>
            <p className="mt-3 text-base leading-relaxed text-stone-700 sm:mt-4 sm:text-lg">
              A free school in seven levels. Heat and electricity come first, and every lesson builds on the one before it.
            </p>
            <div className="mt-5 hidden lg:block">
              <StartLinks firstHref={schoolLessonPath(first.slug)} />
            </div>
          </header>

          <section aria-label="Try a question" className="rounded-2xl border border-[#C2A05A]/60 bg-white p-5 shadow-sm sm:p-6">
            <HookQuestion item={{ q: hook.q, ...checkChoices(hook), why: hook.why }} lessonHref={schoolLessonPath("sensible-latent-heat")} />
          </section>

          <div className="lg:hidden">
            <StartLinks firstHref={schoolLessonPath(first.slug)} />
          </div>
        </div>

        <ContinueBar lessons={lessons.map((lesson) => ({ slug: lesson.slug, title: lesson.title, href: schoolLessonPath(lesson.slug) }))} />

        <section aria-labelledby="levels" className="mt-12 sm:mt-16">
          <h2 id="levels" className="text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">The seven levels</h2>
          <p className="mt-2 max-w-2xl text-[15.5px] leading-relaxed text-stone-600">
            {lessons.length} lessons are open now. Start at level 1, or jump to the level that fits you.
          </p>

          <ol className="mt-6 space-y-3">
            {SCHOOL_LEVELS.map((level, index) => {
              const open = level.lessons.filter(isOpen);
              const cover = open.find((lesson) => lesson.slug === LEVEL_COVER[level.id])?.video;
              const waiting = level.lessons.filter((slot) => !isOpen(slot));
              return (
                <li key={level.id} id={level.id} className="scroll-mt-24">
                  <details open={index === 0} className="group rounded-2xl border border-stone-200 bg-white shadow-sm">
                    <summary className={`flex cursor-pointer list-none items-start gap-4 rounded-2xl p-4 sm:p-6 [&::-webkit-details-marker]:hidden ${focusRing}`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0d0f0c] text-base font-semibold tabular-nums text-[#e8d9ac]">{index + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-semibold leading-snug tracking-tight text-[#0A0A0A] sm:text-xl">{level.title}</span>
                        <span className="mt-1 block text-[14.5px] leading-relaxed text-stone-600">{level.goal}</span>
                        <span className="mt-1.5 block text-[13px] font-medium text-stone-600">{open.length ? `${open.length} ${open.length === 1 ? "lesson" : "lessons"} open` : "Being made now"}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
                        {cover ? (
                          // eslint-disable-next-line @next/next/no-img-element -- YouTube's own 10 KB cover, already sized and cached
                          <img src={youtubeThumbnail(cover.youtubeId, "mq")} width={320} height={180} loading="lazy" decoding="async" alt="" className="aspect-video w-24 rounded-lg object-cover sm:w-40" />
                        ) : null}
                        <ChevronDown aria-hidden="true" className="h-5 w-5 text-stone-500 transition-transform group-open:rotate-180" />
                      </span>
                    </summary>
                    <div className="border-t border-stone-200 px-2 pb-3 pt-1 sm:px-4">
                      {open.length ? (
                        <ol>
                          {open.map((lesson) => (
                            <li key={lesson.slug} className="border-b border-stone-100 last:border-b-0">
                              <Link href={schoolLessonPath(lesson.slug)} data-track={`school-open-${lesson.slug}`.slice(0, 64)} className={`group/row flex items-center gap-3.5 rounded-xl p-2 hover:bg-stone-50 sm:gap-5 ${focusRing}`}>
                                <span className="relative flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0d0f0c] sm:w-36">
                                  {lesson.video ? (
                                    // eslint-disable-next-line @next/next/no-img-element -- YouTube's own 10 KB cover, already sized and cached
                                    <img src={youtubeThumbnail(lesson.video.youtubeId, "mq")} width={320} height={180} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover" />
                                  ) : (
                                    <BookOpen aria-hidden="true" className="h-6 w-6 text-[#C2A05A]" />
                                  )}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[15.5px] font-semibold leading-snug text-[#0A0A0A] group-hover/row:text-[#77591B]">{lesson.title}</span>
                                  <span className="mt-0.5 hidden text-[14px] leading-relaxed text-stone-600 sm:block">{lesson.learn}</span>
                                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-stone-600">
                                    <span className={`rounded-full px-2 py-0.5 font-medium ${STRAND_TONE[lesson.strand]}`}>{STRAND_LABEL[lesson.strand]}</span>
                                    {lessonLength(lesson)}
                                    <LessonTick slug={lesson.slug} />
                                  </span>
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ol>
                      ) : null}
                      {waiting.length ? (
                        <p className="px-2 py-3 text-[14px] leading-relaxed text-stone-600">
                          <span className="font-semibold text-stone-800">Being made for this level:</span> {waiting.map((slot) => slot.title).join("; ")}.
                        </p>
                      ) : null}
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="practice" className="mt-14">
          <h2 id="practice" className="text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">Practice what you learned</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {PRACTICE.map((item) => (
              <li key={item.href}>
                <Link href={item.href} data-track={item.track} className={`group flex h-full items-start justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm hover:border-[#C2A05A] ${focusRing}`}>
                  <span className="min-w-0">
                    <span className="block font-semibold text-[#0A0A0A] group-hover:text-[#77591B]">{item.title}</span>
                    <span className="mt-1 block text-[14.5px] leading-relaxed text-stone-600">{item.text}</span>
                  </span>
                  <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[#77591B]" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[14.5px] leading-relaxed text-stone-600">
            {school ? (
              <>
                New lessons also go up on{" "}
                <a href={school.url} target="_blank" rel="noopener noreferrer" className={`font-medium text-[#77591B] underline-offset-4 hover:underline ${focusRing}`}>
                  our YouTube channel
                </a>
                .{" "}
              </>
            ) : null}
            Running a shop? Pricing, pay and profit are in the{" "}
            <Link href={RESOURCES_LIBRARY_PATH} className={`font-medium text-[#77591B] underline-offset-4 hover:underline ${focusRing}`}>
              business videos and articles
            </Link>
            .
          </p>
        </section>
      </ResourceMain>
    </ResourceChrome>
  );
}

function StartLinks({ firstHref }: { readonly firstHref: string }) {
  const starts = [
    { href: firstHref, title: "I'm new to HVAC", text: "Start at lesson 1", track: "school-start-new" },
    { href: "#troubleshooting", title: "I work in the field", text: "Go to troubleshooting", track: "school-start-field" },
    { href: "/resources/epa-608-practice-test", title: "I'm studying for a test", text: "Take the EPA 608 practice test", track: "school-start-test" },
  ];
  return (
    <nav aria-label="Where to start">
      <p className="text-[15px] font-semibold text-stone-900">Where are you starting?</p>
      <ul className="mt-2.5 grid gap-2">
        {starts.map((start) => {
          const look = `group flex min-h-14 items-center justify-between gap-3 rounded-xl border border-stone-300 bg-white px-4 py-2.5 hover:border-[#C2A05A] ${focusRing}`;
          const body = (
            <>
              <span className="min-w-0">
                <span className="block text-[15.5px] font-semibold text-[#0A0A0A]">{start.title}</span>
                <span className="block text-[13.5px] text-stone-600">{start.text}</span>
              </span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#77591B] transition-transform group-hover:translate-x-0.5" />
            </>
          );
          return (
            <li key={start.track}>
              {start.href.startsWith("#") ? (
                // A plain link on purpose: next/link changes the address without a hashchange event, and that event is what opens the level.
                <a href={start.href} data-track={start.track} className={look}>{body}</a>
              ) : (
                <Link href={start.href} data-track={start.track} className={look}>{body}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
