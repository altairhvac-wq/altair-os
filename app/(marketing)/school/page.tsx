import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardCheck, FlaskConical, Gauge, GraduationCap, Play } from "lucide-react";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { InstallAppButton } from "@/shared/components/pwa/InstallAppButton";
import { HookQuestion } from "@/shared/components/resources/school/HookQuestion";
import { ContinueBar, LessonTick } from "@/shared/components/resources/school/SchoolProgress";
import { CourseRail } from "@/shared/components/resources/school/CourseRail";
import { FeaturedLesson } from "@/shared/components/resources/school/FeaturedLesson";
import { SCHOOL_STILLS } from "@/shared/lib/resources/school-pictures";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LIBRARY_PATH } from "@/shared/lib/resources/catalog";
import { SCHOOL_CHECKS, checkChoices } from "@/shared/lib/resources/school-checks";
import { SCHOOL_WRITTEN } from "@/shared/lib/resources/school-written";
import {
  SCHOOL_LEVELS,
  SCHOOL_PATH,
  STRAND_LABEL,
  isOpen,
  openLessons,
  schoolLessonPath,
  type OpenLesson,
  type SchoolLesson,
  type SchoolStrand,
} from "@/shared/lib/resources/school";
import { YOUTUBE_CHANNELS } from "@/shared/lib/resources/youtube-feed";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { BAND, TONE } from "@/shared/lib/site/bands";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /school: the front door of the HVAC School.
 *
 * ============ WHY IT IS ROWS OF VIDEOS (owner, 2026-12-17) ============
 * The 2026-12-15 version still read as a list: a tall block of words at the
 * top and seven folded levels to open one by one. Now the first screen is a
 * video you can play right there, and every level is one sideways row of
 * lesson covers, so a visitor sees dozens of lessons without opening anything
 * or scrolling far. The levels still run in order, each building on the last.
 * Lessons that are not ready are named in one "Coming" card at the end of
 * their row, never shown as empty covers.
 *
 * ============ THE LOOK (owner, 2026-12-25: "Yes, School next") ============
 * The site's own bands (shared/lib/site/bands.ts), after the home page and the
 * tool store: a dark first screen with the video in the band's warm light,
 * warm cream for the seven rows of lessons, and dark olive for practice. The
 * headline uses the landing page's serif and sizes. No words changed.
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

const lightRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a4823a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5efe3]";
const darkRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";
const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";
/** The quiet "Get the Lab app" button on the dark first screen. The School has no app of its own; the Lab does. */
const installChip = "inline-flex min-h-10 items-center gap-2 rounded-lg border border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] px-3.5 text-[13.5px] font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a]/60";
/** Every band's inner column. The lesson rows bleed out to its edges, so the padding lives here. */
const column = "mx-auto max-w-6xl px-4 sm:px-8";
const school = YOUTUBE_CHANNELS.find((channel) => channel.key === "hvac-exploration");

const STRAND_TONE: Record<SchoolStrand, string> = {
  theory: "bg-sky-100 text-sky-950",
  electrical: "bg-amber-100 text-amber-950",
  equipment: "bg-stone-200 text-stone-800",
  handson: "bg-emerald-100 text-emerald-950",
  troubleshooting: "bg-red-100 text-red-950",
};

/** The badge on a lesson's cover: the video's running time, like YouTube's, or how long the reading takes. */
function lessonLength(lesson: OpenLesson): string {
  if (!lesson.video) return `Read · ${SCHOOL_WRITTEN[lesson.slug]?.minutes ?? 5} min`;
  const { seconds } = lesson.video;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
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

const PRACTICE = [
  { href: HVAC_LAB_PATH, title: "HVAC Lab", text: "Work a no-heat call: put the meter on a furnace and find the fault.", track: "school-lab", Icon: FlaskConical },
  { href: "/resources/epa-608-practice-test", title: "EPA 608 practice test", text: "Core and all three types, with the reason behind every answer.", track: "school-epa", Icon: ClipboardCheck },
  { href: "/resources/superheat-subcooling-calculator", title: "Superheat and subcooling", text: "Type in your readings and get both numbers.", track: "school-superheat-tool", Icon: Gauge },
  { href: UTAH_PRACTICE_EXAM_PATH, title: "Utah license practice exam", text: "418 questions for the H100 HVAC and the Business and Law exams.", track: "school-utah-exam", Icon: GraduationCap },
] as const;

/**
 * The video at the top. A beginner lesson that shows the whole field at once.
 * Switch to "refrigeration-cycle" once its video is public (scheduled 2026-12-24).
 */
const FEATURED = "five-home-systems";

export default function SchoolPage() {
  const lessons = openLessons();
  const videos = lessons.filter((lesson): lesson is SchoolLesson => Boolean(lesson.video));
  const hook = SCHOOL_CHECKS["sensible-latent-heat"][0];
  const first = lessons[0];
  const featured = videos.find((lesson) => lesson.slug === FEATURED) ?? videos[0];
  const featuredLevel = SCHOOL_LEVELS.findIndex((level) => level.lessons.some((slot) => slot.slug === featured.slug)) + 1;

  return (
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">
        <JsonLdScript data={structuredData(lessons)} />

        {/* First screen: one line of what this is, then a lesson you can play right here. */}
        <section className={BAND.hero}>
          <div className={`${column} pb-10 pt-24 sm:pb-14 sm:pt-28`}>
            <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <h1 className="ah-hero-display text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] sm:text-[3rem] sm:leading-[1.08]">HVAC School</h1>
                <p className={`mt-1.5 text-[15px] leading-relaxed sm:text-base ${TONE.dark.body}`}>
                  3D video lessons in seven levels, from how heat moves to whole chiller plants.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 sm:flex-col sm:items-end sm:gap-y-2">
                <p className="text-[13px] font-medium text-[#e8d9ac]">
                  {videos.length} videos · {lessons.length - videos.length} written lessons · questions in every one
                </p>
                <InstallAppButton app="lab" place="school" className={`${installChip} ${darkRing}`}>Get the Lab app</InstallAppButton>
              </div>
            </header>

            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:gap-8">
              <FeaturedLesson slug={featured.slug} title={featured.title} youtubeId={featured.video.youtubeId} seconds={featured.video.seconds} />

              <div className="flex min-w-0 flex-col">
                <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>Start here · Level {featuredLevel}</p>
                <h2 className={`mt-2 text-xl font-semibold leading-snug tracking-tight sm:text-[1.4rem] ${TONE.dark.heading}`}>{featured.title}</h2>
                <p className={`mt-1.5 text-[15px] leading-relaxed ${TONE.dark.body}`}>{featured.learn}</p>
                <Link href={schoolLessonPath(featured.slug)} data-track="school-featured-lesson" className={`mt-2 inline-flex min-h-10 items-center gap-1.5 self-start rounded-sm text-[14.5px] ${TONE.dark.link} ${darkRing}`}>
                  Open the full lesson, with questions <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                <div className={`mt-4 border-t pt-4 lg:mt-auto ${TONE.dark.divider}`}>
                  <StartLinks firstHref={schoolLessonPath(first.slug)} />
                </div>
              </div>
            </div>

            <ContinueBar lessons={lessons.map((lesson) => ({ slug: lesson.slug, title: lesson.title, href: schoolLessonPath(lesson.slug) }))} />
          </div>
        </section>

        {/* Every level is one sideways row, in order. */}
        <section aria-label="The seven levels" className={BAND.light}>
          <div className={`${column} space-y-9 py-11 sm:space-y-11 sm:py-14`}>
            {SCHOOL_LEVELS.map((level, index) => {
              const open = level.lessons.filter(isOpen);
              const waiting = level.lessons.filter((slot) => !isOpen(slot));
              const heading = `Level ${index + 1}: ${level.title}`;
              return (
                <section key={level.id} id={level.id} aria-labelledby={`${level.id}-title`} className="scroll-mt-24">
                  <div className="flex min-h-10 items-end gap-3 pr-0 md:pr-28">
                    <div className="min-w-0">
                      <h2 id={`${level.id}-title`} className="text-[1.2rem] font-semibold leading-snug tracking-tight text-[#14120e] sm:text-[1.4rem]">
                        <span className="text-[#a4823a]">{index + 1}</span> <span className="text-[#d6c8ab]">/</span> {level.title}
                      </h2>
                      <p className="mt-0.5 hidden text-[14px] leading-snug text-stone-600 sm:block">{level.goal}</p>
                    </div>
                  </div>
                  {open.length ? (
                    <div className="mt-3">
                      <CourseRail label={heading}>
                        {open.map((lesson) => (
                          <LessonCard key={lesson.slug} lesson={lesson} />
                        ))}
                        {waiting.length ? <ComingCard titles={waiting.map((slot) => slot.title)} /> : null}
                      </CourseRail>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-xl border border-dashed border-[#d6c8ab] px-4 py-3 text-[14px] leading-relaxed text-stone-600">
                      <span className="font-semibold text-stone-800">Being made now:</span> {waiting.slice(0, 4).map((slot) => slot.title).join(", ")}
                      {waiting.length > 4 ? `, and ${waiting.length - 4} more` : ""}.
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="practice" className={BAND.olive}>
          <div className={`${column} grid gap-6 py-11 sm:py-14 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-10`}>
            {/* The question keeps its white card: it is the one thing on this band to press. */}
            <div className="rounded-2xl border border-[#c2a05a]/60 bg-white p-5 text-[#14120e] shadow-[0_24px_60px_-34px_rgba(194,160,90,0.55)] [color-scheme:light] sm:p-6 lg:self-start">
              <HookQuestion item={{ q: hook.q, ...checkChoices(hook), why: hook.why }} lessonHref={schoolLessonPath("sensible-latent-heat")} />
            </div>
            <div className="min-w-0">
              <h2 id="practice" className={`ah-hero-display text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.dark.heading}`}>Practice what you learned</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {PRACTICE.map(({ href, title, text, track, Icon }) => (
                  <li key={href}>
                    <Link href={href} data-track={track} className={`group flex h-full items-start gap-3.5 p-4 transition-colors ${TONE.dark.card} ${TONE.dark.cardHover} ${darkRing}`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgba(194,160,90,0.14)] text-[#e8d9ac]">
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className={`block font-semibold group-hover:text-[#e8d9ac] ${TONE.dark.heading}`}>{title}</span>
                        <span className={`mt-0.5 block text-[14px] leading-relaxed ${TONE.dark.body}`}>{text}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className={`mt-5 text-[14.5px] leading-relaxed ${TONE.dark.body}`}>
                {school ? (
                  <>
                    New lessons also go up on{" "}
                    <a href={school.url} target="_blank" rel="noopener noreferrer" className={`rounded-sm ${TONE.dark.link} ${darkRing}`}>
                      our YouTube channel
                    </a>
                    .{" "}
                  </>
                ) : null}
                Buying your first tools? See{" "}
                <Link href="/tools?for=school" data-track="school-tool-store" className={`rounded-sm ${TONE.dark.link} ${darkRing}`}>
                  what to buy first, and what to skip
                </Link>
                . Running a shop? Pricing, pay and profit are in the{" "}
                <Link href={RESOURCES_LIBRARY_PATH} className={`rounded-sm ${TONE.dark.link} ${darkRing}`}>
                  business videos and articles
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}

const cardWidth = "w-[68%] shrink-0 snap-start sm:w-[14.5rem] lg:w-[12.75rem]";

/** One lesson in a row: its cover, how long it is, and its title. */
function LessonCard({ lesson }: { readonly lesson: OpenLesson }) {
  const stills = SCHOOL_STILLS[lesson.slug];
  return (
    <li className={cardWidth}>
      <Link href={schoolLessonPath(lesson.slug)} data-track={`school-open-${lesson.slug}`.slice(0, 64)} className={`group block rounded-xl ${lightRing}`}>
        <span className="relative block aspect-video overflow-hidden rounded-xl bg-[#0d0f0c] ring-1 ring-black/5">
          {lesson.video ? (
            // eslint-disable-next-line @next/next/no-img-element -- YouTube's own cover, already sized and cached
            <img
              src={`https://i.ytimg.com/vi/${lesson.video.youtubeId}/hqdefault.jpg`}
              width={480}
              height={360}
              loading="lazy"
              decoding="async"
              alt=""
              // 4:3 with black bars; object-cover in a 16:9 box crops exactly the bars.
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : stills ? (
            // eslint-disable-next-line @next/next/no-img-element -- our own 960px still from the new video
            <img src={`/images/school/${lesson.slug}/1.webp`} width={960} height={540} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
          ) : (
            <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_30%_20%,#2b2a20,#0d0f0c_70%)] px-4 text-center">
              <BookOpen aria-hidden="true" className="h-7 w-7 text-[#C2A05A]" />
              <span className="text-[12.5px] font-semibold text-[#e8d9ac]">Read and try · video coming</span>
            </span>
          )}
          {lesson.video ? (
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
              <span className="flex h-11 w-11 scale-90 items-center justify-center rounded-full bg-[#C2A05A] text-[#0d0f0c] opacity-0 shadow-md transition-all group-hover:scale-100 group-hover:opacity-100">
                <Play aria-hidden="true" className="h-5 w-5 translate-x-0.5 fill-current" />
              </span>
            </span>
          ) : null}
          <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums text-white">{lessonLength(lesson)}</span>
        </span>
        <span className="mt-2.5 block text-[15px] font-semibold leading-snug text-[#14120e] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-hidden group-hover:text-[#77591B]">{lesson.title}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
          <span className={`rounded-full px-2 py-0.5 font-medium ${STRAND_TONE[lesson.strand]}`}>{STRAND_LABEL[lesson.strand]}</span>
          <LessonTick slug={lesson.slug} />
        </span>
      </Link>
    </li>
  );
}

/** The last card in a row: what is being made for this level, by name. */
function ComingCard({ titles }: { readonly titles: readonly string[] }) {
  return (
    <li className={cardWidth}>
      <div className="flex h-full min-h-[7rem] flex-col rounded-xl border border-dashed border-[#d6c8ab] bg-white/55 px-3.5 py-3">
        <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#77591B]">Coming to this level</span>
        <ul className="mt-2 space-y-1.5 text-[13.5px] leading-snug text-stone-700">
          {titles.slice(0, 3).map((title) => (
            <li key={title}>{title}</li>
          ))}
        </ul>
        {titles.length > 3 ? <span className="mt-2 text-[12.5px] text-stone-600">and {titles.length - 3} more</span> : null}
      </div>
    </li>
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
      <p className="text-[14px] font-semibold text-[#fff9ea]">Or pick where you are starting</p>
      <ul className="mt-2 grid gap-1.5">
        {starts.map((start) => {
          const look = `group flex min-h-12 items-center justify-between gap-3 rounded-xl border border-[rgba(230,227,220,0.18)] bg-[rgba(14,17,13,0.6)] px-3.5 py-2 transition-colors hover:border-[#c2a05a]/60 ${darkRing}`;
          const body = (
            <>
              <span className="min-w-0">
                <span className="block text-[14.5px] font-semibold leading-snug text-[#fff9ea]">{start.title}</span>
                <span className="block text-[12.5px] leading-snug text-[#c9bfae]">{start.text}</span>
              </span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#c2a05a] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </>
          );
          return (
            <li key={start.track}>
              {start.href.startsWith("#") ? (
                // A plain link: a jump down this page to the troubleshooting row.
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
