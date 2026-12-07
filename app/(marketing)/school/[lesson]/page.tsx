import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight, Play } from "lucide-react";
import { TrackedLessonLink } from "@/shared/components/resources/school/TrackedLessonLink";
import {
  Callout,
  GuideLayout,
  GuideSection,
  ProductBand,
  ToolHero,
  ToolPageShell,
  ToolStage,
  type GuideNavItem,
} from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import {
  SCHOOL_COURSES,
  SCHOOL_PATH,
  isoDuration,
  lessonMinutes,
  youtubeThumbnail,
  youtubeWatchUrl,
  type SchoolCourse,
  type SchoolLesson,
} from "@/shared/lib/resources/school";
import {
  SCHOOL_LESSON_PAGES,
  SCHOOL_LESSON_PAGES_WRITTEN,
  schoolLessonPage,
  schoolLessonPath,
} from "@/shared/lib/resources/school-lesson-pages";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData } from "@/shared/lib/site/structured-data";
import { UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /school/<lesson>: one School lesson as a page of its own.
 *
 * The video still plays on YouTube (no iframe: the site's frame policy allows
 * only itself and the sign-in check, and a cover that opens YouTube keeps the
 * page light). What the page adds is everything a video cannot give a search
 * engine or a reader in a hurry: the answer in a few sentences, every chapter
 * written out with its time, the terms, and a five-question check.
 *
 * Only lessons in shared/lib/resources/school-lesson-pages.ts have a page, and
 * only while the lesson is live in school.ts; any other address is a real 404.
 */

export const dynamicParams = false;

type Found = { readonly course: SchoolCourse; readonly courseNumber: number; readonly lesson: SchoolLesson; readonly lessonNumber: number };

function findLesson(slug: string): Found | undefined {
  for (const [courseIndex, course] of SCHOOL_COURSES.entries()) {
    const lessonIndex = course.lessons.findIndex((slot) => slot.slug === slug);
    const slot = course.lessons[lessonIndex];
    if (slot && slot.status === "live") return { course, courseNumber: courseIndex + 1, lesson: slot, lessonNumber: lessonIndex + 1 };
  }
  return undefined;
}

export function generateStaticParams() {
  return SCHOOL_LESSON_PAGES.filter((page) => findLesson(page.slug)).map((page) => ({ lesson: page.slug }));
}

function titleFor(pageTitle: string) {
  return `${pageTitle}: Video Lesson, Written Out`;
}

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }): Promise<Metadata> {
  const { lesson: slug } = await params;
  const page = schoolLessonPage(slug);
  const found = findLesson(slug);
  if (!page || !found) return {};
  const title = titleFor(page.pageTitle);
  // The answer's first sentences, cut at a sentence end under 160 characters.
  const description = page.answer.split(/(?<=\.)\s/).reduce((text, sentence) => (text.length + sentence.length + 1 <= 158 ? `${text} ${sentence}`.trim() : text), "");
  return {
    title,
    description,
    ...buildPublicSocialMetadata({ path: schoolLessonPath(slug), title, description }),
  };
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const atTime = (youtubeId: string, seconds: number) => `${youtubeWatchUrl(youtubeId)}&t=${seconds}s`;
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
const link = `font-medium text-[#77591B] underline-offset-4 hover:underline ${focusRing}`;

export default async function SchoolLessonRoute({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson: slug } = await params;
  const page = schoolLessonPage(slug);
  const found = findLesson(slug);
  if (!page || !found) notFound();
  const { course, courseNumber, lesson, lessonNumber } = found;
  const { youtubeId, seconds, uploaded } = lesson.video;
  const url = `${PUBLIC_SITE_ORIGIN}${schoolLessonPath(slug)}`;
  const title = titleFor(page.pageTitle);
  const next = findLesson(page.nextSlug);
  const nextHasPage = next ? Boolean(schoolLessonPage(next.lesson.slug)) : false;
  const courseHref = `${SCHOOL_PATH}#${course.id}`;

  const nav: GuideNavItem[] = [
    { id: "lesson", label: "The lesson, written out" },
    { id: "terms", label: "Terms to know" },
    { id: "check", label: "Check yourself" },
    { id: "next", label: "Keep going" },
  ];

  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": ["Article", "LearningResource"],
              headline: title,
              description: page.answer,
              url,
              mainEntityOfPage: url,
              datePublished: SCHOOL_LESSON_PAGES_WRITTEN.iso,
              dateModified: SCHOOL_LESSON_PAGES_WRITTEN.iso,
              author: buildArticleAuthorStructuredData(),
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
              isAccessibleForFree: true,
              learningResourceType: "Lesson",
              image: youtubeThumbnail(youtubeId, "hq"),
              isPartOf: { "@type": "Course", name: course.title, url: `${PUBLIC_SITE_ORIGIN}${courseHref}`, provider: { "@type": "Organization", name: PUBLIC_SITE_NAME } },
              video: { "@id": `${url}#video` },
            },
            {
              "@type": "VideoObject",
              "@id": `${url}#video`,
              name: lesson.title,
              description: lesson.learn,
              thumbnailUrl: youtubeThumbnail(youtubeId, "hq"),
              uploadDate: uploaded,
              duration: isoDuration(seconds),
              embedUrl: `https://www.youtube.com/embed/${youtubeId}`,
              url: youtubeWatchUrl(youtubeId),
              hasPart: page.chapters.map((chapter, index) => ({
                "@type": "Clip",
                name: chapter.title,
                startOffset: chapter.start,
                endOffset: page.chapters[index + 1]?.start ?? seconds,
                url: atTime(youtubeId, chapter.start),
              })),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "HVAC School", item: `${PUBLIC_SITE_ORIGIN}${SCHOOL_PATH}` },
                { "@type": "ListItem", position: 2, name: course.title, item: `${PUBLIC_SITE_ORIGIN}${courseHref}` },
                { "@type": "ListItem", position: 3, name: page.pageTitle, item: url },
              ],
            },
          ],
        }}
      />

      <ToolHero
        author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
        trail={[
          { label: "HVAC School", href: SCHOOL_PATH },
          { label: `Course ${courseNumber}`, href: courseHref },
        ]}
        crumb={page.pageTitle}
        eyebrow={`Altair HVAC School · Course ${courseNumber}, lesson ${lessonNumber}`}
        title={page.pageTitle}
        lead={<p>{page.answer}</p>}
        updated={SCHOOL_LESSON_PAGES_WRITTEN}
        facts={[`${lessonMinutes(seconds)} video`, "Every chapter written out", "Five-question check"]}
        jumpLinks={[
          { href: "#watch", label: "Watch the lesson" },
          { href: "#lesson", label: "Read it" },
          { href: "#check", label: "Check yourself" },
        ]}
      />

      <ToolStage>
        <section id="watch" aria-label="The video lesson" className="scroll-mt-24 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <TrackedLessonLink
            href={youtubeWatchUrl(youtubeId)}
            label={`lesson-${slug}`}
            ariaLabel={`Watch ${lesson.title} on YouTube, ${lessonMinutes(seconds)} (opens in a new tab)`}
            className={`group relative block overflow-hidden bg-[#0d0f0c] ${focusRing}`}
          >
            {/* Holds the cell at 16:9 or taller; the cover below fills whatever height the row ends up with. */}
            <span aria-hidden="true" className="block aspect-video w-full" />
            {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own cover, already sized and cached */}
            <img
              src={youtubeThumbnail(youtubeId, "hq")}
              // The 640-wide cover exists for all five lessons (checked 2026-12-06); a browser falls back to src.
              srcSet={`${youtubeThumbnail(youtubeId, "hq")} 480w, https://i.ytimg.com/vi/${youtubeId}/sddefault.jpg 640w`}
              sizes="(min-width: 1024px) 55vw, 100vw"
              width={480}
              height={360}
              alt=""
              // YouTube's 4:3 covers carry black bars above and below the picture (the picture is the middle 75%).
              // Drawn at 133.34% of the cell's height and centred, the picture itself always covers the cell, so
              // the bars are cropped however tall the chapter list makes the row.
              className="absolute left-1/2 top-1/2 h-[133.34%] w-auto min-w-full max-w-none -translate-x-1/2 -translate-y-1/2 object-cover opacity-90 transition-opacity group-hover:opacity-100"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#C2A05A] text-[#0d0f0c] shadow-lg transition-transform group-hover:scale-105 sm:h-20 sm:w-20">
                <Play aria-hidden="true" className="h-7 w-7 translate-x-0.5 fill-current sm:h-8 sm:w-8" />
              </span>
            </span>
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[12px] font-semibold text-white">
              Watch on YouTube · {clock(seconds)}
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </span>
          </TrackedLessonLink>

          <div className="min-w-0 p-5 sm:p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">In this lesson</h2>
            <ol className="mt-3 space-y-0.5 text-[14px]">
              {page.chapters.map((chapter) => (
                <li key={chapter.id}>
                  <a href={`#${chapter.id}`} className={`flex gap-3 rounded-lg px-2 py-1.5 text-stone-700 hover:bg-stone-100 hover:text-stone-900 ${focusRing}`}>
                    <span className="w-9 shrink-0 tabular-nums text-stone-400">{clock(chapter.start)}</span>
                    <span className="min-w-0">{chapter.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </ToolStage>

      <GuideLayout eyebrow="The lesson" title={`${page.pageTitle}, step by step`} nav={nav}>
        <GuideSection
          id="lesson"
          n={1}
          title="The lesson, written out"
          aside={
            <Callout title="About the numbers">
              <p>{page.note}</p>
            </Callout>
          }
        >
          <p className="text-sm text-stone-500">
            This is the video&apos;s narration, chapter by chapter. Each time opens the video at that point on YouTube.
          </p>
          {page.chapters.map((chapter) => (
            <div key={chapter.id} id={chapter.id} className="scroll-mt-24 border-t border-stone-100 pt-5 first:border-t-0">
              <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[1.05rem] font-semibold tracking-tight text-[#0A0A0A]">
                {chapter.title}
                <a
                  href={atTime(youtubeId, chapter.start)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open the video at ${clock(chapter.start)} (YouTube, new tab)`}
                  className={`rounded-md bg-stone-100 px-1.5 py-0.5 text-[12px] font-semibold tabular-nums text-stone-600 hover:bg-amber-100/70 hover:text-[#77591B] ${focusRing}`}
                >
                  {clock(chapter.start)}
                </a>
              </h3>
              <div className="mt-2 max-w-[46rem] space-y-3">
                {chapter.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>
          ))}
        </GuideSection>

        <GuideSection id="terms" n={2} title="Terms to know">
          <dl className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200">
            {page.terms.map((item) => (
              <div key={item.term} className="grid gap-1 px-4 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                <dt className="font-semibold text-stone-900">{item.term}</dt>
                <dd className="text-[15px] leading-relaxed text-stone-700">{item.meaning}</dd>
              </div>
            ))}
          </dl>
        </GuideSection>

        <GuideSection id="check" n={3} title="Check yourself">
          <p>Five questions from the lesson. Answer each in your head, then open it.</p>
          <ol className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200">
            {page.quiz.map((item, index) => (
              <li key={item.question}>
                <details className="group bg-white open:bg-stone-50/60">
                  <summary className={`flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-semibold text-stone-900 [&::-webkit-details-marker]:hidden ${focusRing}`}>
                    <span className="flex min-w-0 gap-3">
                      <span className="tabular-nums text-stone-400">{index + 1}.</span>
                      <span className="min-w-0">{item.question}</span>
                    </span>
                    <span className="shrink-0 text-[12px] font-semibold text-[#77591B] group-open:hidden">Show answer</span>
                  </summary>
                  <p className="px-5 pb-5 pl-[3.1rem] text-[15px] leading-relaxed text-stone-700">{item.answer}</p>
                </details>
              </li>
            ))}
          </ol>
        </GuideSection>

        <GuideSection id="next" n={4} title="Keep going">
          <ul className="grid gap-3 sm:grid-cols-2">
            {next ? (
              <li>
                {nextHasPage ? (
                  <Link href={schoolLessonPath(next.lesson.slug)} data-track={`lesson-next-${next.lesson.slug}`.slice(0, 64)} className={`group flex h-full flex-col rounded-xl border border-stone-200 bg-white p-4 hover:border-[#C2A05A] ${focusRing}`}>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77591B]">Next lesson</span>
                    <span className="mt-1 font-semibold text-stone-900 group-hover:text-[#77591B]">{next.lesson.title}</span>
                    <span className="mt-1 text-sm leading-relaxed text-stone-600">{next.lesson.learn}</span>
                    <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-semibold text-[#77591B]">
                      Open the lesson <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ) : (
                  <TrackedLessonLink
                    href={youtubeWatchUrl(next.lesson.video.youtubeId)}
                    label={`lesson-next-${next.lesson.slug}`}
                    ariaLabel={`Next lesson: ${next.lesson.title} (opens YouTube in a new tab)`}
                    className={`group flex h-full flex-col rounded-xl border border-stone-200 bg-white p-4 hover:border-[#C2A05A] ${focusRing}`}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77591B]">Next lesson</span>
                    <span className="mt-1 font-semibold text-stone-900 group-hover:text-[#77591B]">{next.lesson.title}</span>
                    <span className="mt-1 text-sm leading-relaxed text-stone-600">{next.lesson.learn}</span>
                    <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-semibold text-[#77591B]">
                      Watch on YouTube <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </span>
                  </TrackedLessonLink>
                )}
              </li>
            ) : null}
            <li>
              <Link href={courseHref} data-track="lesson-course" className={`group flex h-full flex-col rounded-xl border border-stone-200 bg-white p-4 hover:border-[#C2A05A] ${focusRing}`}>
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77591B]">Course {courseNumber}</span>
                <span className="mt-1 font-semibold text-stone-900 group-hover:text-[#77591B]">{course.title}</span>
                <span className="mt-1 text-sm leading-relaxed text-stone-600">{course.summary}</span>
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-semibold text-[#77591B]">
                  See every lesson <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              </Link>
            </li>
          </ul>
          <p>
            Studying for a Utah HVAC or contractor license? The free{" "}
            <Link href={UTAH_PRACTICE_EXAM_PATH} data-track="lesson-exam" className={link}>
              practice exam
            </Link>{" "}
            has 418 fact-checked questions, timed like the real test.
          </p>
        </GuideSection>

        <ProductBand
          headline="Run an HVAC company?"
          text="The school is free. It is made by the people who build Altair Operating System: software that keeps every job, from the first call to the paid invoice, on one record."
          softwareHref="/hvac-software"
          softwareLabel="See the software"
        />
      </GuideLayout>
    </ToolPageShell>
  );
}
