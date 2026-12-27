/**
 * A lab unit's kit: everything the bench needs to put a technician in front of one piece of equipment. The furnace
 * and the air conditioner each have one; the heat pump, mini split, boiler and rooftop unit will too, and the 3D world
 * will load the same kits. The bench, the stage, the leads, the walkthrough and the call report read only from here.
 *
 * Pure TypeScript (no DOM, no React), so the same kits can run inside a native app or a 3D engine later.
 */
import type { Case, LabUnit, Value, evidenceFor } from "@/shared/lib/hvac-lab/engine/evidence";

export type NodeId = string;

/** Where a tool can go on a picture. */
export type Spot =
  | { readonly kind: "terminal"; readonly node: NodeId }
  | { readonly kind: "clamp"; readonly wire: string }
  | { readonly kind: "port"; readonly port: string }
  | { readonly kind: "probe"; readonly probe: string }
  | { readonly kind: "flame" }
  | { readonly kind: "look"; readonly item: string }
  /** Something you read off the unit as it runs (a mini split's blinking lamp and LED codes). */
  | { readonly kind: "readout"; readonly item: string };

export type Point = {
  readonly id: string;
  readonly view: string;
  readonly group: string;
  /** The button's words. */
  readonly label: string;
  /** Fractions of the picture, y down. */
  readonly x: number;
  readonly y: number;
  readonly spot: Spot;
  /** Its place in the unit's 3D scene (metres, z up), for the 3D world. */
  readonly world?: readonly [number, number, number];
};

export type View = {
  readonly id: string;
  readonly label: string;
  readonly short: string;
  readonly alt: string;
  /** The picture's path without ".webp", when it isn't `${kit.pictures}/${id}` (the AC reuses the furnace's board photo). */
  readonly picture?: string;
};

/** A tool on the meter. `spot` is the kind of place it goes; two-lead tools take a red and a black. */
export type Tool = {
  readonly mode: string;
  readonly mark: string;
  readonly name: string;
  readonly title: string;
  readonly unit: string;
  readonly spot: Spot["kind"];
  readonly twoLead: boolean;
  /** Ohms and microfarads: only on a dead circuit. */
  readonly deadOnly: boolean;
};

export type Wire = { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string };

/** A switch on the tray: the furnace's power and heat call, the AC's breaker, disconnect and cooling call. */
export type ControlToggle<Controls> = {
  readonly id: string;
  readonly short: string;
  readonly label: (c: Controls) => string;
  readonly on: (c: Controls) => boolean;
  readonly set: (c: Controls, on: boolean) => Controls;
};

/** One item on the status row ("Inducer: Running"). */
export type Sign = { readonly name: string; readonly value: string; readonly on: boolean; readonly spin?: number; readonly mono?: boolean };

/**
 * What the unit sounds like right now: each loop's level and playback rate, the state of its relays (a change makes
 * the unit's click), and whether burners just lit.
 */
export type SoundMix = {
  readonly loops: Readonly<Record<string, readonly [gain: number, rate: number]>>;
  readonly relays: string;
  readonly click: string;
  readonly lit: boolean;
  /** Things that make a one-shot sound when they change, either way (a heat pump's reversing valve shifting). */
  readonly events?: Readonly<Record<string, boolean>>;
};

/** The person who called: dispatch's note, then what they say, one message at a time. */
export type Caller = { readonly name: string; readonly dispatch: string; readonly lines: readonly string[] };
/** A quick look at what the tech told the customer. It points things out; it doesn't grade. */
export type Told = { readonly named: boolean; readonly did: boolean; readonly next: boolean; readonly shop: readonly string[] };
/** The customer side of a call: the phone call before, and the explanation after the repair. */
export type Customer<State, Fault> = {
  readonly caller: (fault: Fault) => Caller;
  /** One plain way to explain the repair. */
  readonly say: (fault: Fault) => string;
  readonly readBack: (words: string, fault: Fault) => Told;
  /** First-guess buttons. */
  readonly quick: readonly string[];
  /** What the tech sees once it works again ("The furnace is heating, 118°F at the vents."). */
  readonly repaired: (state: State) => string;
  readonly thanksAsk: string;
  readonly thanksDone: string;
  /** The caller's lines are recorded in a voice (public/marketing/hvac-lab/voice); otherwise they are text only. */
  readonly voiced: boolean;
};

/** The controls a call starts with, and goes back to after a power-off test. */
export function callControls(kit: { readonly controls: unknown; readonly controlsFor?: (fault: never) => unknown }, fault: BaseFault | null): never {
  return (fault && kit.controlsFor ? kit.controlsFor(fault as never) : kit.controls) as never;
}

export type Section<Id extends string = string> = { readonly id: Id; readonly title: string; readonly text: string };

/**
 * A point's label inside a sentence: "Condenser coil" is "condenser coil", but TXV, RHPX, CHW, C and T1 stay as they are
 * (2026-12-24: hints said "look at the txv bulb" and "the rhpx's terminals").
 */
export const inSentence = (label: string) => label.replace(/[A-Za-z0-9'\u2019]+/g, (w) => (/^[A-Z][a-z'\u2019]+$/.test(w) ? w.toLowerCase() : w));

export type BaseTest = { readonly tool: string };
export type BaseFault<Diagnosis extends string = string> = {
  readonly id: string;
  readonly name: string;
  readonly section: string;
  readonly answer: Diagnosis;
  readonly level: number;
  readonly fix: string;
  readonly why: string;
};

export type LabKit<State, Parts, Controls extends { readonly lifted: readonly string[] }, Test extends BaseTest, Sight, Fault extends BaseFault<Diagnosis>, Diagnosis extends string> = {
  readonly id: string;
  /** "Gas furnace", "Air conditioner". */
  readonly name: string;
  /** What the unit is called in a sentence: "furnace", "air conditioner". */
  readonly noun: string;
  /** "heat", "cooling": what the customer is missing. */
  readonly missing: string;
  readonly pictures: string;

  /**
   * The sections, in the order their tabs show: the order a tech works the call (owner 2026-12-26: "these tabs should be
   * in order of operation from how you should be working it"). One rule for every unit: the whole unit first, then where
   * it is told to run (thermostat, remote, controller), then its power, then its controls, then its parts in the order
   * they come on, and last what you check once it runs. scripts/verify-hvac-lab-kits.mjs holds each unit’s order.
   */
  readonly views: readonly View[];
  readonly points: readonly Point[];
  readonly wires: Readonly<Record<string, Wire>>;
  readonly tools: readonly Tool[];
  readonly hintTests: readonly Test[];

  /** The test the leads describe right now, or null if they describe none. */
  readonly testFor: (mode: string, red: Point | null, black: Point | null) => Test | null;
  readonly read: (state: State, parts: Parts, test: Test) => Value;
  /** True when a dead-circuit tool (ohms, microfarads) would go across voltage. */
  readonly liveAcross: (state: State, test: Test) => boolean;
  /** Node voltages for the schematic's "show live wires". */
  readonly volts: (state: State) => Readonly<Record<NodeId, number>>;
  readonly describeTest: (test: Test) => string;
  /** The schematic terminals a spot that isn't a terminal belongs to: a hose to its pressure switch, a look at the capacitor to its terminals. */
  readonly nearNodes: (spot: Spot) => readonly NodeId[];
  /** What the unit is doing, in a few words, for the readings log ("Igniter warm-up"). */
  readonly phaseWords: (state: State, controls: Controls) => string;
  /** A meter reading's meaning without giving the answer away ("240 volts between them"). */
  readonly meaning: (mode: string, value: Value | null, leads?: { readonly red: Point | null; readonly black: Point | null }) => string;

  readonly controls: Controls;
  readonly toggles: readonly ControlToggle<Controls>[];
  /** The control a walkthrough cycles for a restart. */
  readonly call: ControlToggle<Controls>;
  /** What a restart cycles right now: the call, or (an AC with a tripped breaker) the breaker. */
  readonly restartToggle: (state: State) => ControlToggle<Controls>;
  /** Seconds the call has been running when the tech walks up (the AC runs a while so its pressures settle). */
  readonly arrive: number;
  /**
   * Seconds the unit has already run, unseen, before every mode begins (a mini split's codes take minutes to appear,
   * and the caller has already seen them). Counted before `arrive`.
   */
  readonly walkUp?: number;
  /** The day a call happens on (a heat pump's winter or summer call); otherwise every call starts from `controls`. */
  readonly controlsFor?: (fault: Fault) => Controls;
  readonly customer: Customer<State, Fault>;
  /** The HVAC School lesson behind a section, if there is one yet. */
  readonly lessonFor: (section: string) => { readonly slug: string; readonly title: string } | null;
  /**
   * Numbers for "Watch it solved" words that read the plan instead of fixing a value ({v}, {sat}...): the plan's steps,
   * the step the words are for (-1 for the intro) and the call.
   */
  readonly wordTokens?: (steps: readonly { readonly test: BaseTest; readonly seen: readonly { readonly value: number | string }[] }[], at: number, fault: Fault) => Readonly<Record<string, string>>;
  /** End a walkthrough proven only by ruling things out on a reading that shows the part failing (the furnace's are voiced as they are). */
  readonly showFailing?: boolean;
  /**
   * What a tech always does first for what the customer says, before reasoning from the readings: on a cooling
   * complaint with the unit running, gauges on and both line temperatures (superheat and subcooling); on "it won't
   * shut off", the thermostat off. It may use only the complaint, never the answer. A step's `controls` are set while
   * it is taken, and put back after.
   */
  readonly routine?: (fault: Fault) => readonly { readonly test: BaseTest; readonly controls?: (c: Controls) => Controls }[];
  readonly withLifted: (c: Controls, wires: readonly string[]) => Controls;
  /** Power reaches the unit (the furnace switch; the AC's breaker and disconnect). */
  readonly powered: (c: Controls) => boolean;
  /** Repaired and doing its job: what the customer wants to see ("It is heating."). */
  readonly working: (state: State) => boolean;
  readonly workingWords: string;
  readonly signs: (state: State, showCodes: boolean) => readonly Sign[];
  /** The looping sounds this unit uses (files in public/marketing/hvac-lab/sfx), and the mix for a moment. */
  readonly loops: readonly string[];
  readonly soundMix: (state: State) => SoundMix;

  readonly unit: LabUnit<State, Parts, Controls, Test, Sight, Fault, Diagnosis>;
  /** The unit's one grading engine (its caches are shared by the bench, the hints and the walkthrough). */
  readonly evidence: ReturnType<typeof evidenceFor<State, Parts, Controls, Test, Sight, Fault, Diagnosis>>;
  readonly goodParts: Parts;
  readonly faults: readonly Fault[];
  readonly cases: readonly Case<Fault>[];
  readonly sections: readonly Section[];
  readonly diagnoses: Readonly<Record<Diagnosis, { readonly label: string; readonly group: string }>>;
  readonly callNumber: (id: string) => number;
  readonly faultForCall: (n: number) => Fault | undefined;
  readonly faultById: (id: string) => Fault | undefined;
  /** What the customer says when they call. */
  readonly complaint: (fault: Fault) => string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the bench handles any unit; each kit is fully typed where it is built
export type AnyKit = LabKit<any, any, any, any, any, any, any>;

export const pointName = (p: Point) => (p.group === p.label ? p.label : `${p.group}, ${p.label}`);

export type Hand = "red" | "black" | "finger";
export type Leads = { readonly red: Point | null; readonly black: Point | null };

/** Two marks for the same terminal, like a board pin and the plug on it, count as one spot: the same node, side by side
 * on one picture. The same node on another part (a common landed on the transformer, the relay and three actuators) is
 * another place to put the lead: moving it there moves it, the way a tech halves a circuit. */
export const sameSpot = (a: Point | null, b: Point) =>
  a !== null && (a.id === b.id || (a.spot.kind === "terminal" && b.spot.kind === "terminal" && a.spot.node === b.spot.node && a.view === b.view && Math.hypot(a.x - b.x, a.y - b.y) < 0.025));

/**
 * Where the two leads are after one press on a spot. Each mouse button has its own lead. A finger sets the red, then
 * the black, and with both on it starts a new pair: if it only moved one of them, the other would stay behind on the
 * last test and the meter would answer a question nobody asked. The same press on the same spot takes that lead off.
 */
export function pressSpot({ red, black }: Leads, p: Point, hand: Hand): Leads {
  if (hand === "finger") {
    if (sameSpot(red, p)) return { red: null, black };
    if (sameSpot(black, p)) return { red, black: null };
    if (red && black) return { red: p, black: null };
    return red ? { red, black: p } : { red: p, black };
  }
  if (hand === "red") return sameSpot(red, p) ? { red: null, black } : { red: p, black: sameSpot(black, p) ? null : black };
  return sameSpot(black, p) ? { red, black: null } : { red: sameSpot(red, p) ? null : red, black: p };
}
