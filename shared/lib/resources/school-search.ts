import { schoolLessonPage } from "./school-lesson-pages";
import { SCHOOL_TRANSCRIPTS } from "./school-transcripts";
import { SCHOOL_WRITTEN } from "./school-written";
import { openLessons, type OpenLesson } from "./school";

/**
 * What a lesson says about itself on a search results page, and which lessons
 * are offered to search engines at all.
 *
 * The first five lesson pages reached position 8 to 14 on Google and nobody
 * clicked (Dec 7-13, 2026): the titles ended in "Video Lesson, Written Out"
 * and the descriptions were cut from the middle of an explanation. The ones
 * people already find have their own words here; the rest use the fallback.
 */

const OWN_WORDS: Readonly<Record<string, { readonly title: string; readonly description: string }>> = {
  "five-compressor-types": { title: "5 Types of HVAC Compressors and How Each Works", description: "Reciprocating, rotary, scroll, screw and centrifugal: see each compressor cut open in 3D, how it squeezes the gas, and where each one is used." },
  "centrifugal-chiller": { title: "How a Centrifugal Chiller Works, Step by Step", description: "Follow the refrigerant through a centrifugal chiller: evaporator, impeller, condenser and metering device, cut open in 3D and explained in plain words." },
  "chiller-evaporator": { title: "How a Chiller Evaporator Works (Cut Open in 3D)", description: "See inside a chiller evaporator: warm water in the tubes, refrigerant boiling around them at about 40°F, and why lost flow can freeze it." },
  "cooling-tower": { title: "How a Cooling Tower Works, Step by Step", description: "How a cooling tower gets rid of a building's heat: hot water in, fill, fan, evaporation and cool water out. 3D video, plain words and questions." },
  "centrifugal-pump": { title: "How a Centrifugal Pump Works: Inside the Impeller", description: "See inside a centrifugal pump: how the impeller throws water outward, how the volute turns speed into pressure, and where the pump really runs." },
  "what-heat-is": { title: "What Is Heat? Conduction, Convection and Radiation in HVAC", description: "Heat always moves from warm to cool. Learn the three ways it travels, what a BTU and a ton are, and try it yourself. Lesson 1 of a free HVAC school." },
  "volts-amps-ohms": { title: "Volts, Amps and Ohms Explained for HVAC", description: "Volts push, amps flow, ohms resist. Learn Ohm's law with a slider you can move, a heat strip example and three quick questions." },
  "switches-and-loads": { title: "HVAC Circuits for Beginners: Switches and Loads", description: "Every HVAC circuit is a source, a path, a load and a switch. Open and close a 24-volt circuit and find the open switch with a meter." },
  "pressure-and-boiling": { title: "Pressure and Boiling Point in Refrigeration", description: "Why refrigerant can boil at 40°F. Move the pressure on R-410A and watch the boiling point change, then answer three questions." },
  "refrigeration-cycle": { title: "The Refrigeration Cycle Explained: 4 Main Parts", description: "Follow refrigerant around the loop: evaporator, compressor, condenser and metering device, with typical R-410A pressures at each step." },
  "pt-chart": { title: "How to Read a PT Chart (With a Live Chart to Try)", description: "Turn a gauge reading into a temperature in three steps. Type in your pressure for R-410A, R-32 or R-454B and see the chart row it lands on." },
};

/** True when the lesson is there in words, not only as a video. */
export function lessonIsWrittenOut(slug: string): boolean {
  return Boolean(schoolLessonPage(slug) || SCHOOL_WRITTEN[slug] || SCHOOL_TRANSCRIPTS[slug]);
}

export function lessonSearchText(lesson: OpenLesson): { title: string; description: string } {
  return OWN_WORDS[lesson.slug] ?? { title: lesson.title, description: `${lesson.learn} A free 3D video lesson with a clear next step, from the Altair HVAC School.` };
}

/** The lesson addresses for the sitemap. */
export function searchableLessons(): OpenLesson[] {
  return openLessons().filter((lesson) => lessonIsWrittenOut(lesson.slug));
}
