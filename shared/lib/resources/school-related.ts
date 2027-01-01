import { findSlot, openLessons, type OpenLesson } from "./school";

/**
 * Which lessons sit beside each other, for the "Related lessons" block.
 *
 * A lesson page used to be linked only from the school's front page, the lesson
 * before it and the few that build on it, so Google saw School as barely part of
 * the site (2026-12-31 crawl: 45 of 51 lesson pages had 10 or fewer pages linking
 * to them). These groups are by topic, not school order. A lesson may be in
 * more than one. Each page lists its group mates in a ring, starting after
 * itself, so every member of a group gets linked, not only the first ones.
 */
export const SCHOOL_TOPICS: readonly (readonly string[])[] = [
  // Heat and refrigerant theory
  ["what-heat-is", "sensible-latent-heat", "pressure-and-boiling", "refrigeration-cycle", "pt-chart", "superheat-subcooling"],
  // Electricity
  ["volts-amps-ohms", "switches-and-loads", "read-any-schematic", "electric-motor", "capacitors-fail", "vfd-how-it-works", "vfd-troubleshooting"],
  // Compressors
  ["five-compressor-types", "scroll-compressor", "reciprocating-compressor", "screw-compressor", "centrifugal-chiller", "compressor-wont-start"],
  // Heating and cooling a house
  ["five-home-systems", "furnace-sequence", "boiler-unit", "hydronic-system", "central-air-conditioner", "heat-pump-whole-house", "geothermal", "mini-split", "duct-sizing-install"],
  // Air conditioner faults
  ["central-air-conditioner", "condenser-fan-not-spinning", "compressor-wont-start", "capacitors-fail", "superheat-subcooling"],
  // Furnace faults
  ["furnace-sequence", "thermostat-calls-no-heat", "inducer-runs-no-heat", "lights-then-shuts-off", "furnace-overheating", "case-file-cracked-heat-exchanger"],
  // Boilers
  ["boiler-unit", "hydronic-system", "boiler-relief-valve", "commercial-boiler"],
  // Rooftop units and air
  ["air-handler", "inside-40-ton-rtu", "rtu-cooling-to-heating", "rtu-fails-at-3pm", "duct-sizing-install", "commercial-building"],
  // Chillers and the plant
  ["water-vs-air-cooled-chiller", "chiller-evaporator", "centrifugal-chiller", "cooling-tower", "centrifugal-pump", "chiller-plant-room", "complete-chiller-plant", "building-automation", "commercial-building"],
  // Big refrigeration and data centers
  ["supermarket-refrigeration", "ice-rink", "data-center", "ai-data-center-cooling", "complete-chiller-plant"],
];

const MOST = 6;

/**
 * Up to six lessons to read beside this one: first what builds on it, then its
 * topic mates. The lessons it builds on and the next lesson are already linked
 * on the page, so they are left out.
 */
export function relatedLessons(slug: string): OpenLesson[] {
  const open = openLessons();
  const at = open.findIndex((lesson) => lesson.slug === slug);
  if (at < 0) return [];
  const bySlug = new Map(open.map((lesson) => [lesson.slug, lesson]));
  const skip = new Set([slug, ...(findSlot(slug) as OpenLesson).needs, open[at + 1]?.slug]);

  const picked: OpenLesson[] = [];
  const add = (candidate: string) => {
    const lesson = bySlug.get(candidate);
    if (!lesson || skip.has(candidate) || picked.length >= MOST) return;
    skip.add(candidate);
    picked.push(lesson);
  };

  for (const lesson of open.filter((item) => item.needs.includes(slug)).slice(0, 2)) add(lesson.slug);

  // Each topic's ring starts after this lesson; take one from each topic in turn.
  const rings = SCHOOL_TOPICS.filter((topic) => topic.includes(slug)).map((topic) => {
    const here = topic.indexOf(slug);
    return [...topic.slice(here + 1), ...topic.slice(0, here)];
  });
  const longest = Math.max(0, ...rings.map((ring) => ring.length));
  for (let step = 0; step < longest; step += 1) {
    for (const ring of rings) if (ring[step]) add(ring[step]);
  }
  return picked;
}
