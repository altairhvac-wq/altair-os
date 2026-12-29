import type { BuyLink } from "./types";

/**
 * The real tools behind a Lab call, for the "Tools used on this call" list on the score report.
 *
 * Rules (owner, 2026-12-24: education first, never during troubleshooting):
 *  - it shows only after the call is finished, on the report, below the lesson and the repair;
 *  - it names what the player actually used, plus the lock and the proving unit when they locked out;
 *  - each tool links to our own page about it, which teaches it. Beside that, where the link earns, a button that says
 *    Amazon goes straight there, with Amazon's sentence under the list (owner, 2026-12-28: "Yes, build it"). Not in
 *    the installed app, which is not one of the places Amazon allows its links;
 *  - it is left off class sheets, so a teacher's students never see it;
 *  - nothing in the Lab is earned, scored or unlocked by opening it (Amazon forbids rewards for clicks, and so do we).
 *
 * Its own short list with no imports but a type, so the Lab doesn't download the whole catalog; scripts/verify-tool-store.mjs
 * checks every slug and name against it.
 */
export type LabTool = { readonly slug: string; readonly name: string; readonly kind: string };

/** The earning shop link of each tool the report can name, worked out on the server (lib/store/overrides.ts). */
export type LabShop = Readonly<Partial<Record<string, BuyLink>>>;

const T = {
  meter: { slug: "klein-cl320kit", name: "Klein Tools CL320KIT", kind: "HVAC clamp meter kit" },
  bigMeter: { slug: "fieldpiece-sc680", name: "Fieldpiece SC680", kind: "Wireless power clamp meter" },
  gauges: { slug: "testo-550s", name: "Testo 550s basic kit", kind: "Digital manifold with pipe clamps" },
  manometer: { slug: "fieldpiece-sdmn6", name: "Fieldpiece SDMN6", kind: "Two-port manometer and pressure switch tester" },
  clamp: { slug: "klein-69140", name: "Klein Tools 69140", kind: "Pipe clamp thermometer probe" },
  bigClamp: { slug: "fieldpiece-jl3pc", name: "Fieldpiece JL3PC", kind: "Wireless pipe clamp" },
  duct: { slug: "fieldpiece-jl3rh", name: "Fieldpiece JL3RH", kind: "Wireless duct psychrometer" },
  lock: { slug: "master-lock-410red", name: "Master Lock 410RED", kind: "Safety lockout padlock" },
  prover: { slug: "fluke-prv240", name: "Fluke PRV240", kind: "Proving unit for your meter" },
} as const satisfies Record<string, LabTool>;

export const LAB_TOOLS: readonly LabTool[] = Object.values(T);

const COMMERCIAL = new Set(["rt", "wi", "ch", "ah", "ip"]);
const ELECTRICAL = new Set(["volts", "vdc", "dcVolts", "ohms", "microfarads", "amps", "microamps"]);

/** The tool for one of the Lab's meter modes on one unit, or null when no tool was in hand (looking closer, reading a code). */
export function labToolFor(unit: string, mode: string): LabTool | null {
  const big = COMMERCIAL.has(unit);
  if (ELECTRICAL.has(mode)) return big ? T.bigMeter : T.meter;
  if (mode === "gas" || mode === "static") return T.manometer;
  // "Pressure" is air on a furnace and an air handler, water on a boiler (its own gauge), and refrigerant everywhere else.
  if (mode === "pressure") return unit === "furnace" || unit === "ah" ? T.manometer : unit === "bo" ? null : T.gauges;
  // A furnace's temperatures are air, read with the bead probe on the meter; an air handler's are duct air.
  if (mode === "temperature") return unit === "furnace" ? T.meter : unit === "ah" ? T.duct : big ? T.bigClamp : T.clamp;
  return null;
}

/** What to show after a call: the tools used, in the order they first came out, then the lockout ones. */
export function toolsUsed(unit: string, modes: readonly string[], lockedOut: boolean): readonly LabTool[] {
  const out: LabTool[] = [];
  const add = (t: LabTool | null) => {
    if (t && !out.includes(t)) out.push(t);
  };
  for (const m of modes) add(labToolFor(unit, m));
  if (lockedOut) {
    add(T.lock);
    add(T.prover);
  }
  return out.slice(0, 4);
}
