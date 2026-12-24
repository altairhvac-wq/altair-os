/**
 * Lockout/tagout and proving your meter (2026-12-24): what happens between "you found it" and the repair.
 *
 * The order and the rules, from the sources read on 2026-12-24:
 * - 29 CFR 1910.333(b)(2): disconnect from every source (a push button, a selector switch or an interlock is not a
 *   disconnect), release stored electric energy, a lock and a tag on each disconnect, operate the controls to see that
 *   it can't start, then test the parts you will touch with test equipment. Equipment that is off but not locked out is
 *   treated as live (1910.333(b)(1)).
 * - Live-dead-live: the meter is checked on a known source right before and right after the dead test. OSHA's own rule
 *   asks for it above 600 V; NFPA 70E asks for it generally (as described by Panduit's and Fluke's articles and by
 *   SLAC's zero-voltage procedure; the standard itself was not read). The Lab teaches it on every unit.
 * - Every leg to every other leg, and every leg to ground (SLAC, Panduit).
 *
 * The readings are the running unit's own: open the wrong disconnect and the terminals still read live.
 *
 * Pure module.
 */
import type { AnyKit, BaseFault, Point } from "@/shared/lib/hvac-lab/kit";

/** A place on a picture that isn't one of the unit's meter points: where the lock hangs, a bare metal ground. */
export type Mark = { readonly view: string; readonly x: number; readonly y: number };
/** Two places to put the leads. No `b`: the black lead goes on bare cabinet metal (`Zone.metal`). */
export type Pair = { readonly a: string; readonly b?: string; readonly words: string };
/** Where the lock hangs: the hole its shackle goes through, and how wide the lock and tag are drawn (a fraction of the picture). */
export type Hang = Mark & { readonly w: number; /** On a clamp-on lockout, for a toggle or a breaker with no hole of its own. */ readonly clip?: boolean; /** What to show around it, when the lock alone isn't the point. */ readonly look?: { readonly x: number; readonly y: number; readonly k: number } };
/** A disconnect away from the unit. `off` is the switch in its off position, a box laid on the picture (fractions of it). */
export type Away = {
  readonly name: string; readonly alt: string; readonly back: string; readonly picture: string; readonly aspect: number;
  readonly off: { readonly src: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly lock: Omit<Hang, "view">; readonly look: { readonly x: number; readonly y: number; readonly k: number };
};
export type Bleed =
  /** A motor capacitor: a discharge tool across it. */
  | { readonly kind: "capacitor" }
  /** A variable speed drive: wait the time on its label. */
  | { readonly kind: "drive" }
  /** A board whose bus the Lab really runs down: watch it fall on DC volts. */
  | { readonly kind: "bus"; readonly a: string; readonly b: string; readonly mode: string };
export type Zone = {
  /** The switches (by toggle id) that feed this part of the unit. */
  readonly off: readonly string[];
  /** What the lock goes on, in a sentence: "the furnace's power switch". */
  readonly device: string;
  readonly short: string;
  /** Where the lock hangs, when a picture shows the disconnect. */
  readonly lock: Hang | null;
  /** The disconnect is somewhere the unit's own pictures don't go: the picture of it, laid over the unit's while it is worked. */
  readonly away?: Away;
  readonly metal?: Mark & { readonly label: string };
  readonly pairs: readonly Pair[];
  readonly bleed?: Bleed;
  /** What is still live after the disconnect is open. */
  readonly still: string;
};

export type LockPlan =
  | { readonly kind: "lock"; readonly zone: Zone }
  /** Nothing to lock out, or not at this unit: the repair goes straight on, with the reason. */
  | { readonly kind: "none" | "elsewhere"; readonly why: string };

const legs = (a: string, b: string, g: string | undefined, names: readonly [string, string]): readonly Pair[] => [
  { a, b, words: `${names[0]} to ${names[1]}` },
  { a, b: g, words: `${names[0]} to ground` },
  { a: b, b: g, words: `${names[1]} to ground` },
];
const threePhase = (n: readonly [string, string, string], g: string): readonly Pair[] => [
  { a: n[0], b: n[1], words: "L1 to L2" },
  { a: n[1], b: n[2], words: "L2 to L3" },
  { a: n[0], b: n[2], words: "L1 to L3" },
  { a: n[0], b: g, words: "L1 to ground" },
  { a: n[1], b: g, words: "L2 to ground" },
  { a: n[2], b: g, words: "L3 to ground" },
];

const PULL = { view: "disconnect", x: 0.728, y: 0.5125, w: 0.17, look: { x: 0.57, y: 0.54, k: 1.25 } };
const LINE = "The top lugs are still live.";

const ZONES: Readonly<Record<string, Zone>> = {
  furnace: {
    off: ["power"], device: "the furnace\u2019s power switch", short: "Switch", lock: { view: "power", x: 0.305, y: 0.505, w: 0.2, clip: true },
    pairs: legs("JBL", "JBN", "CHASSIS", ["Hot", "Neutral"]), still: "The wire feeding that switch is still live.",
  },
  ac: {
    off: ["disconnect"], device: "the disconnect", short: "Disconnect", lock: PULL,
    pairs: legs("CL1", "CL2", "OCHASSIS", ["L1", "L2"]), bleed: { kind: "capacitor" }, still: "Still live: the top lugs, and 24 volts from the furnace.",
  },
  hp: {
    off: ["disconnect"], device: "the heat pump\u2019s disconnect", short: "Disconnect", lock: PULL,
    pairs: legs("CL1", "CL2", "OCHASSIS", ["L1", "L2"]), bleed: { kind: "capacitor" }, still: "Still live: the top lugs, and 24 volts from the air handler.",
  },
  hpIn: {
    off: ["ahBreaker"], device: "the air handler\u2019s breaker in the house panel", short: "AH breaker", lock: null,
    // A plain two-pole breaker in a plain panel: the walk-in's picture, close enough that nothing says whose it is.
    away: {
      name: "House panel", alt: "The house panel, with the air handler\u2019s two-pole breaker", back: "See the air handler", picture: "/marketing/hvac-lab/wi/panel", aspect: 3520 / 3200,
      off: { src: "/marketing/hvac-lab/off/wi-panel.webp", x: 0.6119, y: 0.3488, w: 0.0403, h: 0.0525 },
      lock: { x: 0.622, y: 0.385, w: 0.11, clip: true }, look: { x: 0.622, y: 0.475, k: 2.7 },
    },
    pairs: legs("AL1", "AL2", "ACHASSIS", ["L1", "L2"]), still: "The heat pump outside has its own breaker, still on.",
  },
  ms: {
    off: ["disconnect"], device: "the disconnect", short: "Disconnect", lock: PULL, metal: { view: "terminals", x: 0.503, y: 0.567, label: "Ground lug" },
    pairs: legs("OL1", "OL2", undefined, ["L1", "L2"]), bleed: { kind: "bus", a: "BUSP", b: "BUSN", mode: "vdc" }, still: LINE,
  },
  msIn: {
    off: ["disconnect"], device: "the disconnect outside", short: "Disconnect", lock: PULL, metal: { view: "terminals", x: 0.503, y: 0.567, label: "Ground lug" },
    pairs: [...legs("OL1", "OL2", undefined, ["L1", "L2"]), { a: "IS1", b: "IS2", words: "S1 to S2 at the head" }], still: `The head gets its power from outside. ${LINE}`,
  },
  gp: {
    off: ["disconnect"], device: "the disconnect", short: "Disconnect", lock: PULL, metal: { view: "controls", x: 0.285, y: 0.914, label: "Cabinet screw" },
    pairs: legs("CL1", "CL2", undefined, ["L1", "L2"]), bleed: { kind: "capacitor" }, still: LINE,
  },
  bo: {
    off: ["serviceSwitch"], device: "the boiler\u2019s service switch", short: "Switch", lock: { view: "switch", x: 0.5, y: 0.47, w: 0.2, clip: true }, metal: { view: "control", x: 0.735, y: 0.8, label: "Transformer bracket" },
    pairs: legs("CL", "CN", undefined, ["L", "N"]), still: "The wire feeding that switch is still live.",
  },
  rt: {
    off: ["disconnect"], device: "the handle on the unit\u2019s door", short: "Disconnect", lock: { view: "roof", x: 0.7235, y: 0.499, w: 0.032 },
    pairs: threePhase(["DT1", "DT2", "DT3"], "GND"), bleed: { kind: "drive" }, still: LINE,
  },
  wi: {
    off: ["breaker"], device: "the walk-in\u2019s breaker", short: "Breaker", lock: { view: "panel", x: 0.622, y: 0.385, w: 0.11, clip: true },
    pairs: legs("TB1", "TB2", "G", ["L1", "L2"]), bleed: { kind: "capacitor" }, still: "The rest of that panel is still live.",
  },
  ch: {
    off: ["disconnect"], device: "the chiller\u2019s main breaker", short: "Breaker", lock: { view: "drive", x: 0.4216, y: 0.318, w: 0.1, clip: true },
    pairs: threePhase(["DL1", "DL2", "DL3"], "G"), bleed: { kind: "drive" }, still: "Still live: its top lugs, and the pumps on their own starters.",
  },
  ah: {
    off: ["disconnect"], device: "the disconnect switch", short: "Disconnect", lock: { view: "disc", x: 0.474, y: 0.302, w: 0.2 },
    pairs: threePhase(["DL1", "DL2", "DL3"], "G"), bleed: { kind: "drive" }, still: LINE,
  },
};

const WHY = {
  setting: "Nothing to lock out: this one is a switch, a valve or a setting.",
  outside: "Nothing to lock out here: this one isn\u2019t fixed inside the unit.",
  charge: "Nothing to lock out: the charge is set with the unit running.",
  lowVolt: "Under 50 volts here. Switch the unit off so you don\u2019t blow the control fuse, but it isn\u2019t a lockout job.",
  filter: "Shut the unit off before you pull the filter. No lockout needed for this one.",
  drain: "Shut the unit off before you clear the drain. No lockout needed for this one.",
  cool: "Nothing to lock out yet: it needs time to cool.",
  water: "Nothing electrical to open. Shut it off, let it cool, and close the valves on both sides first.",
  furnacePanel: "Lock this one out at the breaker in the house panel. It\u2019s ahead of the furnace\u2019s own switch, so that switch can\u2019t make it safe.",
  blower: "Lock this one out at the furnace. The disconnect outside doesn\u2019t feed anything in there.",
  feeder: "Lock this one out at the building\u2019s feeder. It\u2019s ahead of the unit\u2019s own disconnect, so that can\u2019t make it safe.",
  starter: "Lock this one out at its own starter in the motor control center. The chiller\u2019s main breaker doesn\u2019t feed it.",
  pipe: "Close the valves on both sides and lock out the pump at its own starter. The chiller\u2019s main breaker doesn\u2019t feed it.",
  tubes: "Lock out the chiller and that water loop\u2019s pump, and close the valves on both sides before the heads come off.",
} as const;
type Why = keyof typeof WHY;
const ELSEWHERE: ReadonlySet<Why> = new Set<Why>(["furnacePanel", "blower", "feeder", "starter", "pipe", "tubes"]);

/** Every repair that isn't a plain lockout at the unit, by its reason. Everything not listed locks out. */
const NOT_HERE: Readonly<Record<Why, readonly string[]>> = {
  setting: [
    "gas-off", "valve-switch", "ac-breaker", "hp-breaker", "hp-ah-breaker", "hp-stat-b", "hp-em-heat", "ms-breaker", "ms-disconnect", "ms-valves", "ms-remote",
    "gp-breaker", "gp-disconnect", "gp-gas-off", "bo-switch", "bo-valve", "bo-gas-off", "wi-breaker", "ch-main", "ch-chw-valve", "ah-drive-off",
  ],
  outside: ["gas-low", "gp-low-gas", "gp-duct", "bo-low-gas", "wi-door", "wi-gasket", "ch-low-line", "ah-plant-warm"],
  drain: ["ac-float", "ms-drain"],
  cool: ["ac-comp-hot"],
  charge: ["ac-overcharge", "hp-overcharge", "ms-overcharge", "gp-overcharge", "rt-overcharge", "wi-overcharge"],
  lowVolt: ["thermostat", "w-wire", "r-wire", "ac-stat", "ac-y-wire", "ac-y-short", "hp-y-wire", "hp-w-wire", "hp-o-wire", "gp-r-wire", "gp-y-wire", "gp-w-wire", "bo-stat-wire", "ah-chw-actuator", "ah-hw-actuator", "ah-oat-sensor", "ah-sat-sensor", "ch-bypass"],
  filter: ["filter", "ac-filter", "hp-filter", "ms-filters", "gp-filter"],
  water: ["bo-low-water", "bo-tank", "bo-fill", "bo-air", "ah-chw-leak", "ah-hw-leak", "ah-strainer"],
  furnacePanel: ["switch", "polarity", "ground"],
  blower: ["ac-blower", "ac-txv-bulb"],
  feeder: ["rt-phase", "rt-leg", "ch-phase-rev", "ch-phase-loss"],
  starter: ["ch-chw-pump", "ch-cw-pump", "ch-tower-fan"],
  pipe: ["ch-chw-switch", "ch-strainer"],
  tubes: ["ch-cond-tubes", "ch-evap-tubes"],
};
const WHY_OF = new Map<string, Why>((Object.entries(NOT_HERE) as [Why, readonly string[]][]).flatMap(([why, ids]) => ids.map((id) => [id, why] as const)));
/** Repairs in the part of a split unit that is fed from its own place. */
const INDOOR = new Set(["hp-element", "hp-limit", "hp-link", "hp-stage2", "hp-strip-wire", "hp-blower"]);
const HEAD = new Set(["ms-indoor-fuse", "ms-indoor-board", "ms-coil-therm", "ms-room-therm", "ms-indoor-fan", "ms-louver"]);

export const lockListed = (): readonly string[] => [...WHY_OF.keys(), ...INDOOR, ...HEAD];

/** How this repair is made safe, or null for a unit whose drawings show no line voltage (the IntelliPak's controls). */
export function lockPlan(unit: string, fault: BaseFault): LockPlan | null {
  const why = WHY_OF.get(fault.id);
  if (why) return { kind: ELSEWHERE.has(why) ? "elsewhere" : "none", why: WHY[why] };
  const zone = ZONES[unit === "hp" && INDOOR.has(fault.id) ? "hpIn" : unit === "ms" && HEAD.has(fault.id) ? "msIn" : unit];
  return zone ? { kind: "lock", zone } : null;
}

// ------------------------------------------------------------------ the readings
/** Under this a leg is dead. */
export const DEAD = 1;
/** A drive board's bus is safe to touch under this (DC). */
export const BUS_SAFE = 10;

const terminal = (kit: AnyKit, node: string, view?: string) => {
  const at = (kit.points as readonly Point[]).filter((p) => p.spot.kind === "terminal" && p.spot.node === node);
  return at.find((p) => p.view === view) ?? at[0] ?? null;
};
export const metalPoint = (zone: Zone): Point | null =>
  zone.metal ? { id: "lock-metal", view: zone.metal.view, group: zone.metal.label, label: zone.metal.label, x: zone.metal.x, y: zone.metal.y, spot: { kind: "terminal", node: "lock-metal" } } : null;

/** Where the two leads go for a pair: both on one picture. */
export function pairPoints(kit: AnyKit, zone: Zone, pair: { readonly a: string; readonly b?: string }): { readonly red: Point; readonly black: Point } | null {
  const black = pair.b ? null : metalPoint(zone);
  const first = terminal(kit, pair.a, black?.view);
  const second = pair.b ? terminal(kit, pair.b, first?.view) : black;
  // The first lead follows the second when only the second's picture shows both.
  const red = first && second && first.view !== second.view ? terminal(kit, pair.a, second.view) : first;
  return red && second ? { red, black: second } : null;
}

/** What the meter shows across a pair right now, from the running unit. */
export function pairVolts(kit: AnyKit, state: unknown, parts: unknown, pair: { readonly a: string; readonly b?: string }, mode = "volts"): number {
  const v = pair.b ? kit.read(state, parts, { tool: mode, a: pair.a, b: pair.b }) : kit.volts(state)[pair.a];
  return typeof v === "number" && Number.isFinite(v) ? Math.abs(v) : 0;
}

// ------------------------------------------------------------------ the steps
export type LockState = {
  /** The meter was proven before the dead test, and again after it. */
  readonly before: boolean;
  readonly after: boolean;
  readonly off: boolean;
  readonly locked: boolean;
  readonly tried: boolean;
  readonly bled: boolean;
  /** Pairs read dead, by number, with the reading. */
  readonly dead: Readonly<Record<number, number>>;
};
export const LOCK_START: LockState = { before: false, after: false, off: false, locked: false, tried: false, bled: false, dead: {} };

export type LockEvent =
  | { readonly do: "meter" }
  | { readonly do: "switch"; readonly off: boolean }
  | { readonly do: "lock" }
  | { readonly do: "try" }
  | { readonly do: "bleed"; /** The bus reading, for a board that is run down for real. */ readonly volts?: number }
  | { readonly do: "test"; readonly pair: number; readonly volts: number };
export type LockStep = "meter" | "switch" | "lock" | "try" | "bleed" | "test" | "again";
/** `ok`: the step counted. `say`: what the tech is told, one or two short sentences. */
export type LockTurn = { readonly state: LockState; readonly ok: boolean; readonly say: string };

const allDead = (z: Zone, s: LockState) => z.pairs.every((_, i) => s.dead[i] !== undefined);

/** The next step in order, or null when it is safe to put your hands in. */
export function nextStep(z: Zone, s: LockState): LockStep | null {
  if (!s.before) return "meter";
  if (!s.off) return "switch";
  if (!s.locked) return "lock";
  if (!s.tried) return "try";
  if (z.bleed && !s.bled) return "bleed";
  if (!allDead(z, s)) return "test";
  return s.after ? null : "again";
}
export const nextPair = (z: Zone, s: LockState): number => Math.max(0, z.pairs.findIndex((_, i) => s.dead[i] === undefined));
export const lockSteps = (z: Zone): number => 6 + z.pairs.length - 1 + (z.bleed ? 1 : 0);
export const lockDone = (z: Zone, s: LockState): number => [s.before, s.off, s.locked, s.tried, s.after].filter(Boolean).length + (z.bleed && s.bled ? 1 : 0) + Object.keys(s.dead).length;

const volts = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)} volts`;

export function lockTurn(z: Zone, s: LockState, e: LockEvent): LockTurn {
  const no = (say: string): LockTurn => ({ state: s, ok: false, say });
  const yes = (patch: Partial<LockState>, say: string): LockTurn => ({ state: { ...s, ...patch }, ok: true, say });
  switch (e.do) {
    case "meter":
      if (!s.before) return yes({ before: true }, "240 on the proving unit. Your meter works.");
      if (!allDead(z, s) || (z.bleed && !s.bled)) return no("Already proven. Check it again once everything has tested dead.");
      return yes({ after: true }, "Still 240, so those zeros were real. It\u2019s safe to work on.");
    case "switch":
      if (e.off) return yes({ off: true }, `Off. ${z.still}`);
      if (s.locked) return no("Your lock is on it. Nobody can turn it on now.");
      return yes({ off: false, tried: false, bled: false, dead: {}, after: false }, "The power is back on.");
    case "lock":
      if (s.locked) return no("Your lock and tag are already on.");
      if (!s.off) return no(`Turn it off first. The lock only holds ${z.device} in OFF.`);
      return yes({ locked: true }, "Your lock, your key, your name on the tag.");
    case "try":
      if (!s.off) return no("It answers the call: the power is still on.");
      if (!s.locked) return no("It didn\u2019t start, but anyone could turn it back on. Lock it first.");
      return yes({ tried: true }, "You called for it. Nothing started.");
    case "bleed":
      if (!z.bleed) return no("Nothing in here holds a charge.");
      if (!s.off || !s.locked) return no("Not yet. Turn it off and lock it out first.");
      if (s.bled) return no("Already done.");
      if (z.bleed.kind === "bus") {
        if ((e.volts ?? 0) > BUS_SAFE) return no(`${volts(e.volts ?? 0)} DC still in the board. Watch it drain.`);
        return yes({ bled: true }, `The board has drained to ${volts(e.volts ?? 0)} DC.`);
      }
      if (z.bleed.kind === "drive") return yes({ bled: true }, "You waited out the time on the drive\u2019s label. Its capacitors hold a charge.");
      return yes({ bled: true }, "Discharge tool across the capacitor. It holds a charge.");
    case "test": {
      const pair = z.pairs[e.pair];
      if (!pair) return no("");
      if (e.volts > DEAD) return no(`${pair.words}: ${volts(e.volts)}. That\u2019s live. ${s.off ? "Something else feeds it." : "Turn it off first."}`);
      if (!s.before) return no("Zero on a meter you haven\u2019t checked proves nothing. Prove your meter first.");
      if (!s.locked) return no("Dead, but anyone could turn it back on. Lock it first.");
      return yes({ dead: { ...s.dead, [e.pair]: e.volts }, after: false }, `${pair.words}: ${volts(e.volts)}. Dead.`);
    }
  }
}

/** What was left out, in the order it should have happened, for the report. */
export function lockMissed(z: Zone, s: LockState): readonly string[] {
  const out: string[] = [];
  if (!s.before) out.push("prove your meter first");
  if (!s.off) out.push(`turn off ${z.device}`);
  if (!s.locked) out.push("hang your lock and tag");
  if (!s.tried) out.push("try to start it");
  if (z.bleed && !s.bled) out.push(z.bleed.kind === "capacitor" ? "discharge the capacitor" : z.bleed.kind === "drive" ? "wait for the drive to drain" : "let the board drain");
  if (!allDead(z, s)) out.push(Object.keys(s.dead).length ? "test every leg" : "test that it\u2019s dead");
  if (!s.after) out.push("prove your meter again");
  return out;
}

/** The kept record of a lockout, for a student's page: what was read, or what was left out. */
export type LockRecord = { readonly done: boolean; readonly words: string };
export function lockRecord(z: Zone, s: LockState): LockRecord {
  const missed = lockMissed(z, s);
  if (missed.length === 0) return { done: true, words: `Locked out at ${z.device}; tested dead ${z.pairs.map((p, i) => `${p.words} ${s.dead[i].toFixed(1)} V`).join(", ")}; meter proven before and after` };
  return { done: false, words: missed.length >= lockMissed(z, LOCK_START).length ? "No lockout before the repair" : `Lockout not finished: didn\u2019t ${missed.join(", ")}` };
}
