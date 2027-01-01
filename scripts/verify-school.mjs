/**
 * The HVAC School's curriculum holds together.
 *
 * The owner's rule (2026-12-15): lessons connect and get more advanced, with
 * theory and electrical built up side by side. This proves the parts of that a
 * script can: a lesson never builds on one taught later, theory and electrical
 * both start in level 1 and keep alternating, every open lesson has a page
 * with something on it, and every question has one right answer.
 *
 *   node scripts/verify-school.mjs
 */
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() } });
const school = await jiti.import("../shared/lib/resources/school.ts");
const { SCHOOL_CHECKS, checkChoices } = await jiti.import("../shared/lib/resources/school-checks.ts");
const { SCHOOL_WRITTEN } = await jiti.import("../shared/lib/resources/school-written.ts");
const { SCHOOL_CHAPTERS } = await jiti.import("../shared/lib/resources/school-chapters.ts");
const { SCHOOL_TRANSCRIPTS } = await jiti.import("../shared/lib/resources/school-transcripts.ts");
const { SCHOOL_LESSON_PAGES } = await jiti.import("../shared/lib/resources/school-lesson-pages.ts");
const { lessonSearchText, searchableLessons } = await jiti.import("../shared/lib/resources/school-search.ts");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !detail ? "" : `: ${detail}`}`);
};

const slots = school.SCHOOL_LEVELS.flatMap((level) => level.lessons);
const open = school.openLessons();
const slugs = slots.map((slot) => slot.slug);
check("every lesson appears once", new Set(slugs).size === slugs.length);

const taught = new Set();
const early = [];
for (const slot of slots) {
  for (const need of slot.needs) if (!taught.has(need)) early.push(`${slot.slug} needs ${need}`);
  taught.add(slot.slug);
}
check("no lesson builds on one taught later", early.length === 0, early.join("; "));
check("only the first two lessons build on nothing", slots.filter((slot) => slot.needs.length === 0).map((slot) => slot.slug).join() === "what-heat-is,volts-amps-ohms");

for (const level of school.SCHOOL_LEVELS.slice(0, 2)) {
  const strands = level.lessons.map((slot) => slot.strand);
  check(`level "${level.title}" teaches theory and electrical`, strands.includes("theory") && strands.filter((s) => s === "electrical").length >= 3);
}

const written = open.filter((lesson) => lesson.status === "written").map((lesson) => lesson.slug);
check("a written lesson has its words, and only those do", written.slice().sort().join() === Object.keys(SCHOOL_WRITTEN).sort().join());
check("every written lesson has questions", written.every((slug) => SCHOOL_CHECKS[slug]));
const videoIds = open.filter((lesson) => lesson.video).map((lesson) => lesson.video.youtubeId);
check("no video is used twice", new Set(videoIds).size === videoIds.length);

const known = new Set(open.map((lesson) => lesson.slug));
for (const [name, keys] of Object.entries({ questions: Object.keys(SCHOOL_CHECKS), chapters: Object.keys(SCHOOL_CHAPTERS), transcripts: Object.keys(SCHOOL_TRANSCRIPTS), pages: SCHOOL_LESSON_PAGES.map((page) => page.slug) })) {
  const stray = keys.filter((slug) => !known.has(slug));
  check(`${name} all belong to an open lesson`, stray.length === 0, stray.join());
}

const bad = [];
const places = [0, 0, 0];
for (const [slug, items] of Object.entries(SCHOOL_CHECKS)) {
  for (const item of items) {
    const { choices, answer } = checkChoices(item);
    places[answer] += 1;
    if (choices[answer] !== item.right || new Set(choices).size !== 3 || !item.why) bad.push(`${slug}: ${item.q}`);
  }
}
check("every question has three choices and one right answer", bad.length === 0, bad.join("; "));
check("the right answer is not always in the same place", Math.min(...places) >= 10, places.join("/"));

const ends = Object.entries(SCHOOL_CHAPTERS).filter(([slug, rows]) => {
  const lesson = open.find((item) => item.slug === slug);
  return !lesson?.video || rows[0][0] !== 0 || rows.some(([start], i) => start >= lesson.video.seconds || (i > 0 && start <= rows[i - 1][0]));
});
check("chapters start at 0, run forward and end inside the video", ends.length === 0, ends.map(([slug]) => slug).join());

const long = searchableLessons().map((lesson) => ({ slug: lesson.slug, ...lessonSearchText(lesson) })).filter((item) => item.title.length > 62 || item.description.length > 165);
check("search titles and descriptions fit", long.length === 0, long.map((item) => `${item.slug} ${item.title.length}/${item.description.length}`).join("; "));

const headers = readFileSync("lib/security/response-headers.ts", "utf8");
check("only YouTube's no-cookie player may be framed", headers.includes("YOUTUBE_PLAYER_ORIGIN]") && headers.includes('"https://www.youtube-nocookie.com"') && !/["'`]https:\/\/www\.youtube\.com/.test(headers));

// Every lesson is linked from other lessons (Search Console, 2026-12-31: most were barely linked).
const { relatedLessons, SCHOOL_TOPICS } = await jiti.import("../shared/lib/resources/school-related.ts");
const unknown = SCHOOL_TOPICS.flat().filter((slug) => !known.has(slug));
check("every topic names open lessons", unknown.length === 0, unknown.join());
const linked = new Map(open.map((lesson) => [lesson.slug, 0]));
for (const lesson of open) for (const other of relatedLessons(lesson.slug)) linked.set(other.slug, linked.get(other.slug) + 1);
const lonely = [...linked].filter(([, count]) => count < 2).map(([slug, count]) => `${slug} ${count}`);
check("every lesson is related from at least two others", lonely.length === 0, lonely.join("; "));
const { videoUploadDateTime } = await jiti.import("../shared/lib/site/video-date.ts");
const zoneless = open.filter((lesson) => lesson.video && !/T\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(videoUploadDateTime(lesson.video.uploaded)));
check("every video date Google reads has a time zone", zoneless.length === 0, zoneless.map((lesson) => lesson.slug).join());

if (failed) {
  console.error(`\n${failed} school check(s) failed.`);
  process.exit(1);
}
console.log(`\nSchool checks passed: ${open.length} open lessons of ${slots.length}.`);
