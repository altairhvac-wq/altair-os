import type { Metadata } from "next";
import Link from "next/link";
import { loadStore } from "@/lib/store/overrides";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { notFound } from "next/navigation";
import { Play } from "lucide-react";
import { LessonCheck } from "@/shared/components/resources/school/LessonCheck";
import { LessonVideo } from "@/shared/components/resources/school/LessonVideo";
import { NextLesson } from "@/shared/components/resources/school/SchoolProgress";
import { SchoolLinks } from "@/shared/components/resources/school/SchoolLinks";
import { BoilingTry, CircuitTry, CycleTry, HeatTry, OhmsTry, PtChartTry, type PtRows } from "@/shared/components/resources/school/TryIt";
import { ProductBand, ToolPageShell } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { PT_REFRIGERANTS, ptRefrigerant } from "@/shared/lib/resources/pt-charts";
import {
  SCHOOL_PATH,
  STRAND_LABEL,
  findOpenLesson,
  findSlot,
  isOpen,
  isoDuration,
  lessonMinutes,
  openLessons,
  schoolLessonPath,
  youtubeThumbnail,
  youtubeWatchUrl,
} from "@/shared/lib/resources/school";
import { SCHOOL_CHAPTERS } from "@/shared/lib/resources/school-chapters";
import { SCHOOL_CHECKS, checkChoices } from "@/shared/lib/resources/school-checks";
import { schoolLessonPage } from "@/shared/lib/resources/school-lesson-pages";
import { relatedLessons } from "@/shared/lib/resources/school-related";
import { lessonIsWrittenOut, lessonSearchText } from "@/shared/lib/resources/school-search";
import { SCHOOL_PICTURES, SCHOOL_STILLS } from "@/shared/lib/resources/school-pictures";
import { SCHOOL_TRANSCRIPTS } from "@/shared/lib/resources/school-transcripts";
import { SCHOOL_WRITTEN, type TryIt } from "@/shared/lib/resources/school-written";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { labCallForLesson } from "@/shared/lib/hvac-lab/score";
import { toolName } from "@/shared/lib/store/catalog";
import { TOOLS_PATH, toolPath } from "@/shared/lib/store/paths";
import { FAULTS } from "@/shared/lib/hvac-lab/faults";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData } from "@/shared/lib/site/structured-data";
import { videoUploadDateTime } from "@/shared/lib/site/video-date";

/**
 * /school/<lesson>: one lesson.
 *
 * Every open lesson in school.ts has a page, in the same order top to bottom:
 * the video (or, while it is being made, the lesson in words and something to
 * try), what it builds on, three questions, and the next lesson. The video
 * plays here; see LessonVideo for why it waits for a tap.
 *
 * Search engines are only offered lessons that are written out in full
 * (lessonIsWrittenOut). A page with just a video and a line of text is useful
 * to a student in the school and thin as a search result, so it says noindex.
 */

/** The tools block follows the store's tracking ID and links, so lessons are remade hourly like the store. */
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return openLessons().map((lesson) => ({ lesson: lesson.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }): Promise<Metadata> {
  const { lesson: slug } = await params;
  const found = findOpenLesson(slug);
  if (!found) return {};
  const { title, description } = lessonSearchText(found.lesson);
  return {
    // Written for the search result itself: the site's " · Altair Operating System" suffix pushed every lesson's title
    // past what Google shows, cutting off its key words (Search Console, 2026-12-22).
    title: { absolute: title },
    description,
    ...(lessonIsWrittenOut(slug) ? {} : { robots: { index: false, follow: true } }),
    ...buildPublicSocialMetadata({ path: schoolLessonPath(slug), title, description }),
  };
}

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
const link = `font-medium text-[#77591B] underline-offset-4 hover:underline ${focusRing}`;
const card = "rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8";
const h2 = "text-xl font-semibold tracking-tight text-[#0A0A0A] sm:text-2xl";
const prose = "max-w-[44rem] space-y-3 text-[16px] leading-7 text-stone-700";

const ptRows = (id: string): PtRows => ptRefrigerant(id)?.rows ?? [];

function Try({ kind }: { readonly kind: TryIt }) {
  switch (kind) {
    case "heat":
      return <HeatTry />;
    case "ohms":
      return <OhmsTry />;
    case "circuit":
      return <CircuitTry />;
    case "boiling":
      return <BoilingTry rows={ptRows("r-410a")} />;
    case "cycle":
      return <CycleTry />;
    case "pt-chart":
      return <PtChartTry choices={[...PT_REFRIGERANTS].reverse().map((entry) => ({ id: entry.id, name: entry.name, rows: entry.rows }))} />;
  }
}

const TRY_TITLE: Record<TryIt, string> = {
  heat: "Try it: which way does the heat go?",
  ohms: "Try it: change the push and the resistance",
  circuit: "Try it: find the open switch with a meter",
  boiling: "Try it: move the pressure",
  cycle: "Try it: follow the refrigerant around",
  "pt-chart": "Try it: read a gauge",
};

type LessonPart = { readonly id?: string; readonly title: string; readonly paragraphs: readonly string[] };

const countWords = (part: LessonPart) => part.paragraphs.join(" ").split(/\s+/).length;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** One part of the written lesson, with its picture from the video when there is one. */
function LessonPartBlock({ part, n, slug, youtubeId, start, wide }: { readonly part: LessonPart; readonly n: number; readonly slug: string; readonly youtubeId?: string; readonly start?: number | null; readonly wide?: boolean }) {
  const pictured = youtubeId && typeof start === "number";
  return (
    <div id={part.id} className={`scroll-mt-24 ${pictured ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-start lg:gap-x-9" : ""}`}>
      {part.title ? <h3 className="text-[1.1rem] font-semibold tracking-tight text-[#0A0A0A] lg:col-start-1">{part.title}</h3> : null}
      {pictured ? (
        <a href={`https://www.youtube.com/watch?v=${youtubeId}&t=${start}s`} data-lesson-part={start} className={`group/pic mt-2.5 block overflow-hidden rounded-xl border border-stone-200 bg-[#0d0f0c] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-1 ${focusRing}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small still, already sized, loaded only when it is near the screen */}
          <img src={`/images/school/${slug}/${n}.webp`} alt={part.title} width={960} height={wide ? 416 : 540} loading="lazy" decoding="async" className="h-auto w-full" />
          <span className="flex min-h-10 items-center gap-2 px-3.5 text-[13px] font-semibold text-stone-100 group-hover/pic:text-[#E3C887]">
            <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" /> Watch this part <span className="ml-auto font-medium tabular-nums text-stone-400">{clock(start)}</span>
          </span>
        </a>
      ) : null}
      <div className={`${part.title ? "mt-2 " : ""}${prose} lg:col-start-1`}>{part.paragraphs.map((text) => <p key={text}>{text}</p>)}</div>
    </div>
  );
}

/** The tools this lesson is about, by name. They open our own page about each one, which teaches it; nothing here sells.
 * Every lesson also points to the store's front page, which asks one question and answers it (2026-12-25).
 * Where the link earns, a button that says Amazon goes straight there (owner, 2026-12-28). */
async function LessonTools({ slug }: { readonly slug: string }) {
  const tools = (await loadStore()).filter((t) => t.lessons.includes(slug)).slice(0, 4);
  const shop = (t: (typeof tools)[number]) => t.buy.find((l) => l.retailer === "amazon" && l.program === "active");
  return (
    <section aria-labelledby="lesson-tools" className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 id="lesson-tools" className="text-lg font-semibold text-[#14120e]">{tools.length ? "Tools in this lesson" : "Tools for the trade"}</h2>
      {tools.some(shop) ? <p className="mt-1 text-[12px] font-semibold text-stone-800">As an Amazon Associate I earn from qualifying purchases.</p> : null}
      {tools.length ? (
        <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {tools.map((t) => {
            const link = shop(t);
            return (
              <li key={t.slug} className="flex items-stretch gap-2">
                <Link href={toolPath(t.slug)} className={`flex min-h-12 min-w-0 flex-1 flex-col justify-center rounded-xl border border-stone-200 px-3.5 py-2.5 hover:border-[#c2a05a] ${focusRing}`}>
                  <span className="text-[15px] font-semibold text-stone-900">{t.kind}</span>
                  <span className="text-[13.5px] text-stone-600">{toolName(t)}</span>
                </Link>
                {link ? <BuyButton link={link} slug={t.slug} name={toolName(t)} place="lesson" look="cream" short className="!border !border-[#c2a05a]" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <p className={`text-[15px] leading-relaxed text-stone-700 ${tools.length ? "mt-3.5" : "mt-1.5"}`}>
        Buying tools? Pick the work you do and see{" "}
        <Link href={TOOLS_PATH} data-track="lesson-tool-store" className={`font-semibold text-[#77591B] underline-offset-4 hover:underline ${focusRing}`}>
          what to buy first, and what to skip
        </Link>
        .
      </p>
    </section>
  );
}

/**
 * Practice for a troubleshooting lesson: a no-heat call in the HVAC Lab (2026-12-17: the Lab is the most visited page
 * but new to Google, so every lesson that teaches part of its furnace links to it with words, not one line).
 * Only the call number shows; the cause stays hidden, like on a real call.
 */
function LabCard({ call }: { readonly call: number | null }) {
  return (
    <section aria-labelledby="lab-practice" className="rounded-2xl bg-[#f8f3e8] p-5 text-[#3b3527] sm:p-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]">Practice it</p>
      <h2 id="lab-practice" className="mt-1.5 text-lg font-semibold text-[#14120e] sm:text-xl">
        Work this on a furnace in the free HVAC Lab
      </h2>
      <p className="mt-2 max-w-[44rem] text-[15.5px] leading-relaxed">
        {call
          ? `Call ${call} is a no-heat call that fits this lesson. Put your meter on the furnace, find the cause, then prove it before you replace anything.`
          : "Pick a no-heat call, put your meter on the furnace, find the cause, then prove it before you replace anything."}{" "}
        {FAULTS.length} problems, free, no account.
      </p>
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        {call ? (
          <Link
            href={`${HVAC_LAB_PATH}?call=${call}`}
            data-track="lesson-lab-call"
            className={`inline-flex min-h-11 items-center justify-center rounded-full bg-[#14120e] px-5 text-sm font-semibold text-[#fff9ea] transition-colors hover:bg-stone-800 ${focusRing}`}
          >
            Take call {call}
          </Link>
        ) : null}
        <Link href={HVAC_LAB_PATH} data-track="lesson-lab" className={`text-sm font-semibold text-[#77591B] underline-offset-4 hover:underline sm:ml-2 ${focusRing}`}>
          Open the HVAC troubleshooting simulator
        </Link>
      </div>
    </section>
  );
}

export default async function SchoolLessonRoute({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson: slug } = await params;
  const found = findOpenLesson(slug);
  if (!found) notFound();
  const { level, levelNumber, lesson, next } = found;
  const page = schoolLessonPage(slug);
  const written = SCHOOL_WRITTEN[slug];
  const transcript = SCHOOL_TRANSCRIPTS[slug];
  const parts: readonly LessonPart[] = page ? page.chapters : (transcript ?? []);
  // The first parts are in plain view, up to about 90 words; the rest is one press away.
  let shown = 0;
  for (let words = 0; shown < parts.length && words < 90; shown += 1) words += countWords(parts[shown]);
  const readMinutes = Math.max(1, Math.round(parts.slice(shown).reduce((sum, part) => sum + countWords(part), 0) / 220));
  const pictures = SCHOOL_PICTURES[slug];
  const blocks = parts.map((part, index) => <LessonPartBlock key={part.title || index} part={part} n={index + 1} slug={slug} youtubeId={lesson.video?.youtubeId} start={pictures?.parts[index]} wide={pictures?.wide} />);
  const check = SCHOOL_CHECKS[slug];
  const answer = written?.answer ?? page?.answer ?? lesson.learn;
  const terms = written?.terms ?? page?.terms;
  const chapters = SCHOOL_CHAPTERS[slug] ?? [];
  const url = `${PUBLIC_SITE_ORIGIN}${schoolLessonPath(slug)}`;
  const { title, description } = lessonSearchText(lesson);
  const before = lesson.needs.map(findSlot).filter((slot) => slot !== undefined);
  const lab = level.id === "troubleshooting" || slug === "furnace-sequence" || slug === "read-any-schematic";
  const labCall = labCallForLesson(slug);

  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": ["Article", "LearningResource"],
              headline: title,
              description,
              url,
              mainEntityOfPage: url,
              author: buildArticleAuthorStructuredData(),
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
              isAccessibleForFree: true,
              learningResourceType: "Lesson",
              isPartOf: { "@type": "Course", name: "Altair HVAC School", description: "A free HVAC school in seven levels.", url: `${PUBLIC_SITE_ORIGIN}${SCHOOL_PATH}`, provider: { "@type": "Organization", name: PUBLIC_SITE_NAME } },
              ...(lesson.video ? { image: youtubeThumbnail(lesson.video.youtubeId, "hq"), video: { "@id": `${url}#video` } } : {}),
            },
            ...(lesson.video
              ? [
                  {
                    "@type": "VideoObject",
                    "@id": `${url}#video`,
                    name: lesson.title,
                    description: lesson.learn,
                    thumbnailUrl: youtubeThumbnail(lesson.video.youtubeId, "hq"),
                    uploadDate: videoUploadDateTime(lesson.video.uploaded),
                    duration: isoDuration(lesson.video.seconds),
                    embedUrl: `https://www.youtube-nocookie.com/embed/${lesson.video.youtubeId}`,
                    url: youtubeWatchUrl(lesson.video.youtubeId),
                    hasPart: chapters.map(([start, name], index) => ({
                      "@type": "Clip",
                      name,
                      startOffset: start,
                      endOffset: chapters[index + 1]?.[0] ?? lesson.video?.seconds,
                      url: `${youtubeWatchUrl(lesson.video.youtubeId)}&t=${start}s`,
                    })),
                  },
                ]
              : []),
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "HVAC School", item: `${PUBLIC_SITE_ORIGIN}${SCHOOL_PATH}` },
                { "@type": "ListItem", position: 2, name: lesson.title, item: url },
              ],
            },
          ],
        }}
      />

      <div className="mx-auto max-w-6xl px-4 pb-4 pt-[5.5rem] sm:px-8 sm:pt-28">
        <nav aria-label="Breadcrumb" className="text-[13.5px] text-stone-600">
          <Link href={SCHOOL_PATH} className={link}>HVAC School</Link>
          <span aria-hidden="true" className="mx-1.5">/</span>
          <Link href={`${SCHOOL_PATH}#${level.id}`} className={link}>Level {levelNumber}: {level.title}</Link>
        </nav>
        <h1 className="mt-2.5 text-[1.75rem] font-semibold leading-[1.12] tracking-tight text-[#0A0A0A] sm:text-[2.6rem]">{page?.pageTitle ?? lesson.title}</h1>
        <p className="mt-2 text-[14px] text-stone-600">
          {STRAND_LABEL[lesson.strand]} · {lesson.video ? `${lessonMinutes(lesson.video.seconds)} video` : `${written?.minutes ?? 5} min, read and try`}
          {check ? " · 3 questions" : ""} · By{" "}
          <Link href={ARTICLE_AUTHOR.href} className={link}>{ARTICLE_AUTHOR.name}</Link>
        </p>

        {lesson.video ? (
          <div className="mt-5">
            <LessonVideo slug={slug} title={lesson.title} youtubeId={lesson.video.youtubeId} seconds={lesson.video.seconds} chapters={chapters} />
          </div>
        ) : null}

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <p className="text-[17px] leading-8 text-stone-800 sm:text-lg sm:leading-8">{answer}</p>
          {before.length ? (
            <div className="self-start rounded-xl bg-stone-100 px-4 py-3.5">
              <h2 className="text-[14px] font-semibold text-stone-900">This lesson builds on</h2>
              <ul className="mt-1.5 space-y-1 text-[14.5px] leading-snug text-stone-700">
                {before.map((slot) => (
                  <li key={slot.slug}>{isOpen(slot) ? <Link href={schoolLessonPath(slot.slug)} className={link}>{slot.title}</Link> : `${slot.title} (being made)`}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="self-start rounded-xl bg-stone-100 px-4 py-3.5 text-[14.5px] leading-snug text-stone-700">This is a starting point. You do not need to know anything first.</p>
          )}
        </div>
      </div>

      <div className="mx-auto mt-6 max-w-6xl space-y-5 px-4 pb-16 sm:px-8">
        {written ? (
          <>
            <section aria-labelledby="try" className="scroll-mt-24 rounded-2xl border border-[#C2A05A]/60 bg-white p-5 shadow-sm sm:p-8" id="try">
              <h2 className={h2}>{TRY_TITLE[written.tryIt]}</h2>
              <div className="mt-5"><Try kind={written.tryIt} /></div>
            </section>
            <section aria-label="The lesson" className={card}>
              <div className="space-y-7">
                {written.sections.map((section, index) => {
                  const still = index < (SCHOOL_STILLS[slug] ?? 0);
                  return (
                    <div key={section.title} className={still ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-x-9" : undefined}>
                      <h2 className={`${h2} lg:col-start-1`}>{section.title}</h2>
                      {still ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a small still, already sized, loaded only when it is near the screen
                        <img src={`/images/school/${slug}/${index + 1}.webp`} alt={section.title} width={960} height={540} loading="lazy" decoding="async" className="mt-3 h-auto w-full rounded-xl border border-stone-200 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-1" />
                      ) : null}
                      <div className={`mt-2.5 ${prose} lg:col-start-1`}>{section.paragraphs.map((text) => <p key={text}>{text}</p>)}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        ) : null}

        {parts.length ? (
          <section aria-labelledby="read-title" id="read" className={`scroll-mt-24 ${card}`}>
            <h2 id="read-title" className={h2}>Read the lesson</h2>
            <div className="mt-5 space-y-8">{blocks.slice(0, shown)}</div>
            {parts.length > shown ? (
              <details className="group mt-5">
                <summary className={`flex min-h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-[#C2A05A] bg-[#FBF7EC] px-5 text-[15.5px] font-semibold text-[#5C4413] transition-colors hover:bg-[#F6EED9] [&::-webkit-details-marker]:hidden group-open:hidden ${focusRing}`}>
                  Keep reading: {parts.length - shown} more part{parts.length - shown === 1 ? "" : "s"}, {readMinutes} min
                </summary>
                <div className="space-y-8 pt-2">{blocks.slice(shown)}</div>
              </details>
            ) : null}
            {page ? <p className="mt-6 max-w-[44rem] text-[14.5px] leading-relaxed text-stone-600">{page.note}</p> : null}
          </section>
        ) : null}

        {check ? (
          <section aria-labelledby="check-title" id="check" className={`scroll-mt-24 ${card}`}>
            <h2 id="check-title" className={h2}>Check yourself</h2>
            <p className="mb-6 mt-1.5 text-[15.5px] text-stone-600">Three questions. Keep trying until each one is right.</p>
            <div className="max-w-[44rem]">
              <LessonCheck slug={slug} questions={check.map((item) => ({ q: item.q, ...checkChoices(item), why: item.why }))} next={next ? { href: schoolLessonPath(next.slug), title: next.title } : undefined} />
            </div>
          </section>
        ) : null}

        {terms ? (
          <section aria-labelledby="terms" className={card}>
            <h2 id="terms" className={h2}>Terms to know</h2>
            <dl className="mt-4 divide-y divide-stone-200">
              {terms.map((item) => (
                <div key={item.term} className="grid gap-1 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="font-semibold text-stone-900">{item.term}</dt>
                  <dd className="text-[15.5px] leading-relaxed text-stone-700">{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {page ? (
          <section aria-labelledby="more-questions" className={card}>
            <h2 id="more-questions" className={h2}>{check ? "More questions" : "Check yourself"}</h2>
            <div className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
              {page.quiz.map((item) => (
                <details key={item.question} className="group/q">
                  <summary className={`flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15.5px] font-semibold text-stone-900 [&::-webkit-details-marker]:hidden ${focusRing}`}>
                    <span className="min-w-0">{item.question}</span>
                    <span className="shrink-0 text-[13px] font-semibold text-[#77591B] group-open/q:hidden">Show answer</span>
                  </summary>
                  <p className="max-w-[44rem] pb-4 text-[15.5px] leading-relaxed text-stone-700">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        {lab ? <LabCard call={labCall} /> : null}

        <LessonTools slug={slug} />

        {next ? <NextLesson slug={slug} href={schoolLessonPath(next.slug)} title={next.title} learn={next.learn} /> : null}

        <SchoolLinks title="Related lessons" slugs={relatedLessons(slug).map((item) => item.slug)} />

        <ProductBand
          headline="Run an HVAC company?"
          text="The school is made by the people who build Altair Operating System: software that keeps every job, from the first call to the paid invoice, on one record."
          softwareHref="/hvac-software"
          softwareLabel="the software"
        />
      </div>
    </ToolPageShell>
  );
}
