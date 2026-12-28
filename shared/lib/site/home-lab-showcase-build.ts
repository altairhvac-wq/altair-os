import { type AnyKit, type Point, pointName } from "@/shared/lib/hvac-lab/kit";
import { BO_KIT } from "@/shared/lib/hvac-lab/kits/bo";
import { CH_KIT } from "@/shared/lib/hvac-lab/kits/ch";
import { FURNACE_KIT } from "@/shared/lib/hvac-lab/kits/furnace";
import { RT_KIT } from "@/shared/lib/hvac-lab/kits/rt";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";

/**
 * What the home page's HVAC Lab showcase shows (premium redesign, 2026-12-27).
 *
 * ============ NOTHING HERE IS DRAWN OR TYPED ============
 * The owner's brief: "Do not use AI-generated interface text as the actual functional UI... Do not present
 * nonexistent functionality as working", and "Avoid loading the entire simulator engine just to display the homepage."
 *
 * So this file runs the Lab's own units ON THE SERVER, with nothing wrong with them, until they are doing their job,
 * and hands the page plain data:
 *   - the pictures are the Lab's own views of each unit, and the sections are the Lab's own tabs, in the Lab's order;
 *   - every hotspot is one of the Lab's real test points, at the Lab's own coordinates on that picture;
 *   - every reading is what the Lab's meter reads at that point on the healthy, running unit;
 *   - the counts (parts to open, places to test, problems to find) are counted from the unit's own lists.
 * The browser gets a few kilobytes of text. None of the simulator's code is sent to it: the page reaches this file
 * only through shared/lib/site/home-lab-showcase.ts, which is marked server-only. (This file is not marked itself so
 * that scripts/verify-home-page.mjs can run it and check what it produces.)
 *
 * A point id below that the Lab no longer has throws while the page is built, so the showcase can never quietly show
 * a reading the Lab cannot take.
 */

export type ShowcaseReading = { readonly label: string; readonly value: string; readonly unit: string };
export type ShowcaseSpot = {
  readonly id: string;
  /** "Air temperature, Supply": the Lab's own name for the place. */
  readonly name: string;
  /** Fractions of the picture, y down: the Lab's own coordinates. */
  readonly x: number;
  readonly y: number;
  /** "look" is something you look at closely; "test" is somewhere a meter, a gauge or a probe goes. */
  readonly kind: "look" | "test";
  /** What the healthy unit shows there: "111 °F", "The filter is clean." */
  readonly reads: string;
};
export type ShowcaseView = { readonly id: string; readonly label: string; /** The Lab's own short name for the section, which it uses on a phone. */ readonly short: string; readonly src: string; readonly alt: string; readonly spots: readonly ShowcaseSpot[] };
export type ShowcaseUnit = {
  readonly id: string;
  readonly name: string;
  readonly noun: string;
  /** Where "take a call on this unit" goes. */
  readonly href: string;
  /** How the first picture sits in its frame: a unit on a plain black ground is shown whole; a room is allowed to fill it. */
  readonly fit: "contain" | "cover";
  /** "Heating", "Cooling", "Firing", "Running": the Lab's own words for what the healthy unit is doing. */
  readonly doing: string;
  readonly signs: readonly { readonly name: string; readonly value: string; readonly on: boolean }[];
  readonly readings: readonly ShowcaseReading[];
  readonly views: readonly ShowcaseView[];
  readonly counts: { readonly views: number; readonly points: number; readonly faults: number };
  /** A few of the unit's real problems, one from each part of it, and one real fix. */
  readonly problems: readonly string[];
  readonly fix: { readonly problem: string; readonly fix: string };
};

/** One line of the readings panel: which tool, on which of the Lab's points, and the short name the panel gives it. */
type ReadingSpec = { readonly label: string; readonly mode: string; readonly red: string; readonly black?: string; readonly digits: number };
type UnitSpec = { readonly kit: AnyKit; readonly fit: "contain" | "cover"; readonly readings: readonly ReadingSpec[] };

const UNITS: readonly UnitSpec[] = [
  {
    kit: FURNACE_KIT,
    fit: "contain",
    readings: [
      { label: "Flame sensor", mode: "microamps", red: "flame", digits: 1 },
      { label: "Supply air", mode: "temperature", red: "supplyTemp", digits: 0 },
      { label: "Return air", mode: "temperature", red: "returnTemp", digits: 0 },
      { label: "Manifold gas", mode: "pressure", red: "gasOut", digits: 1 },
      { label: "Control, R to C", mode: "volts", red: "r", black: "c", digits: 1 },
    ],
  },
  {
    kit: RT_KIT,
    fit: "cover",
    readings: [
      { label: "Discharge air", mode: "temperature", red: "dischargeAir", digits: 0 },
      { label: "Suction pressure", mode: "pressure", red: "portSuction", digits: 0 },
      { label: "Discharge pressure", mode: "pressure", red: "portDischarge", digits: 0 },
      { label: "Supply duct static", mode: "static", red: "portDuct", digits: 2 },
      { label: "Outdoor air", mode: "temperature", red: "outdoorAir", digits: 0 },
    ],
  },
  {
    kit: BO_KIT,
    fit: "cover",
    readings: [
      { label: "Supply water", mode: "temperature", red: "supplyPipe", digits: 0 },
      { label: "Return water", mode: "temperature", red: "returnPipe", digits: 0 },
      { label: "Boiler pressure", mode: "pressure", red: "gauge", digits: 0 },
      { label: "Flame rod", mode: "microamps", red: "rod", digits: 1 },
      { label: "Manifold gas", mode: "gas", red: "tap_manifold", digits: 1 },
    ],
  },
  {
    kit: CH_KIT,
    fit: "cover",
    readings: [
      { label: "Chilled water out", mode: "temperature", red: "probeLcw", digits: 1 },
      { label: "Chilled water in", mode: "temperature", red: "probeEcw", digits: 1 },
      { label: "Evaporator pressure", mode: "pressure", red: "gaugeEvap", digits: 1 },
      { label: "Condenser pressure", mode: "pressure", red: "gaugeCond", digits: 1 },
      { label: "Compressor motor", mode: "amps", red: "ampMotorA", digits: 0 },
    ],
  },
];

/** The most rings of one kind (places to test, things to look at) one picture carries: more and they cover the equipment. */
const SPOTS_PER_KIND = 5;
/** Two rings closer than this (as a fraction of the picture) would sit on top of each other; the later one is left out. */
const SPOT_GAP = 0.055;

function pointOf(kit: AnyKit, id: string): Point {
  const point = kit.points.find((p) => p.id === id);
  if (!point) throw new Error(`The home page's Lab showcase reads "${id}" on the ${kit.noun}, and the Lab no longer has that point.`);
  return point;
}

/** The healthy unit, run until it is doing its job and then a little longer, so its temperatures and pressures have settled. */
function runHealthy(kit: AnyKit): unknown {
  let state = kit.unit.start(kit.goodParts, kit.controls);
  const dt = 0.1;
  // The time the Lab itself lets the unit run before a tech walks up, then ten minutes on the job.
  const least = (kit.walkUp ?? 0) + kit.arrive;
  let ran = 0;
  let working = 0;
  for (let i = 0; i < 60_000 && working < 600; i += 1) {
    state = kit.unit.step(state, kit.goodParts, kit.controls, dt);
    ran += dt;
    if (ran >= least && kit.working(state)) working += dt;
  }
  if (!kit.working(state)) throw new Error(`The home page's Lab showcase ran the healthy ${kit.noun} and it never started doing its job.`);
  return state;
}

function shown(value: number | string, digits: number, unit: string): { readonly value: string; readonly unit: string } {
  if (typeof value !== "number") return { value, unit: "" };
  // "-0" is not something a meter shows.
  const text = value.toFixed(digits).replace(/^-0(\.0+)?$/, "0$1");
  return { value: text, unit };
}

function buildUnit({ kit, fit, readings }: UnitSpec): ShowcaseUnit {
  const state = runHealthy(kit);

  const read = (mode: string, red: Point, black: Point | null, digits: number) => {
    const tool = kit.tools.find((t) => t.mode === mode);
    const test = kit.testFor(mode, red, black);
    if (!tool || !test) throw new Error(`The home page's Lab showcase cannot take "${mode}" at "${red.id}" on the ${kit.noun}.`);
    return shown(kit.read(state, kit.goodParts, test) as number | string, digits, tool.unit.replace(/ (AC|DC)$/, ""));
  };

  const views: ShowcaseView[] = kit.views.map((view) => {
    const spots: ShowcaseSpot[] = [];
    for (const point of kit.points) {
      if (point.view !== view.id || point.spot.kind === "terminal") continue;
      const kind = point.spot.kind === "look" ? "look" : "test";
      // The two kinds are never on the picture together, so each is spaced and counted on its own.
      const same = spots.filter((s) => s.kind === kind);
      if (same.length >= SPOTS_PER_KIND || same.some((s) => Math.hypot(s.x - point.x, s.y - point.y) < SPOT_GAP)) continue;
      // The single-lead tool that goes on this kind of place (a probe, a port, a clamp, a look).
      const tool = kit.tools.find((t) => t.spot === point.spot.kind && !t.twoLead && kit.testFor(t.mode, point, null));
      if (!tool) continue;
      const digits = tool.unit.includes("in. w.c.") ? 2 : tool.unit.includes("µA") ? 1 : 0;
      const got = read(tool.mode, point, null, digits);
      spots.push({
        id: point.id,
        name: pointName(point),
        x: point.x,
        y: point.y,
        kind,
        reads: got.unit ? `${got.value} ${got.unit}` : got.value,
      });
    }
    return { id: view.id, label: view.label, short: view.short, src: `${view.picture ?? `${kit.pictures}/${view.id}`}.webp`, alt: view.alt, spots };
  });

  // One problem from each part of the unit, in the unit's own order, so the list shows its breadth.
  const problems: string[] = [];
  for (const section of kit.sections) {
    const fault = kit.faults.find((f) => f.section === section.id);
    if (fault && problems.length < 4) problems.push(fault.name);
  }
  const example = kit.faults[0];

  return {
    id: kit.id,
    name: kit.name,
    noun: kit.noun,
    href: `${HVAC_LAB_PATH}?unit=${kit.id}`,
    fit,
    doing: kit.phaseWords(state, kit.controls),
    signs: kit.signs(state, false).map((sign) => ({ name: sign.name, value: sign.value, on: sign.on })),
    readings: readings.map((spec) => ({ label: spec.label, ...read(spec.mode, pointOf(kit, spec.red), spec.black ? pointOf(kit, spec.black) : null, spec.digits) })),
    views,
    counts: { views: kit.views.length, points: kit.points.length, faults: kit.faults.length },
    problems,
    fix: { problem: example.name, fix: example.fix },
  };
}

let built: readonly ShowcaseUnit[] | null = null;

/** The four units the showcase can show, each run once per server start (the models are the same every time). */
export function homeLabShowcase(): readonly ShowcaseUnit[] {
  built ??= UNITS.map(buildUnit);
  return built;
}
