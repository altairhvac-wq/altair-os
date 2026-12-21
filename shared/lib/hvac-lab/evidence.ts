/**
 * Grading by evidence: which faults could still explain what the technician
 * has seen and measured?
 *
 * ============ HOW IT WORKS ============
 * A reading is evidence because other faults would have given a different
 * one. So the lab runs every fault in the list through the same furnace model
 * under the same conditions (power, thermostat call, wires lifted), and asks
 * of each: at a moment when this furnace looked the same, would the same test
 * have read the same? If not, that fault is ruled out. A diagnosis is proven
 * when every fault still standing has the same answer.
 *
 * Nothing is written by hand per fault, so a new fault or a new test point is
 * graded correctly the day it is added.
 *
 * ============ A CODE IS A HINT, NOT PROOF ============
 * The display's fault codes never count as evidence, and at least one reading
 * has to add something the symptoms alone didn't. "EEn, igniter open" also
 * shows when the igniter is good and its plug is not.
 *
 * Pure module.
 */
import type { NodeId, WireId } from "@/shared/lib/hvac-lab/circuit";
import { type Span, type LabUnit, beginSpan as engineBeginSpan, evidenceFor, extendSpan as engineExtendSpan, settled as engineSettled } from "@/shared/lib/hvac-lab/engine/evidence";
import { type Case, CASES, type Diagnosis, type Fault, partsFor } from "@/shared/lib/hvac-lab/faults";
import {
  type Controls, type FurnaceState, type Parts, type Port, type Probe,
  displayText, lockedOut, readFurnaceAmps, readFurnaceOhms, readFurnaceVolts, readPressure, readTemperature, startFurnace, stepFurnace,
} from "@/shared/lib/hvac-lab/furnace";

// --------------------------------------------------------------- looking at it

export type LookId = "hose" | "port" | "filter" | "gasCock" | "valveSwitch" | "igniter" | "flameRod" | "rollout" | "fuse" | "flueCap" | "inducerWheel" | "thermostatWires" | "groundWire";

type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: Parts) => boolean };

/** What a careful look shows. Only things a person could see with the part in front of them. */
export const LOOKS: Readonly<Record<LookId, Look>> = {
  gasCock: { label: "Gas shutoff handle", good: "The handle is in line with the pipe. It's open.", bad: "The handle is crossways to the pipe. It's closed.", isBad: (p) => p.gasCockClosed },
  valveSwitch: { label: "Switch on the gas valve", good: "The switch is at ON.", bad: "The switch is at OFF.", isBad: (p) => p.valveSwitchOff },
  hose: { label: "Pressure switch hose", good: "The hose is soft and tight at both ends.", bad: "There's a split where it bends.", isBad: (p) => p.hoseSeal < 0.5 },
  port: { label: "Inducer port, hose pulled off", good: "The hole is clean.", bad: "The hole is packed with rust.", isBad: (p) => p.portPlugged },
  flueCap: { label: "Vent cap outside", good: "The vent is clear.", bad: "Something is blocking the vent.", isBad: (p) => p.flueOpen < 0.5 },
  inducerWheel: { label: "Inducer wheel, power off", good: "It spins freely and stays with the shaft.", bad: "The wheel doesn't turn the way it should.", isBad: (p) => p.inducerSeized || p.inducerStrength < 0.8 },
  igniter: { label: "Igniter", good: "No cracks or chips that you can see. The ohmmeter has the last word.", bad: "There's a hairline crack across the element.", isBad: (p) => p.igniterOpen },
  flameRod: { label: "Flame sensor", good: "The rod is clean and stands clear of the burner.", bad: "The rod has a dull coating on it.", isBad: (p) => p.rodClean < 0.5 },
  rollout: { label: "Rollout reset buttons", good: "Both buttons are down.", bad: "One button has popped up.", isBad: (p) => p.rolloutTripped },
  fuse: { label: "Fuse on the board", good: "The fuse link is whole.", bad: "The fuse link is burned through.", isBad: (p) => p.fuseBlown },
  filter: { label: "Filter", good: "The filter is clean.", bad: "The filter is packed with dust.", isBad: (p) => p.filterOpen < 0.5 },
  thermostatWires: { label: "Wires at the thermostat", good: "Every wire is tight under its screw.", bad: "The white wire has backed out of W.", isBad: (p) => p.openWires.includes("statW") },
  groundWire: { label: "Ground wire in the junction box", good: "The green wire is tight.", bad: "The green wire is hanging loose.", isBad: (p) => p.openWires.includes("ground") },
};

export function look(parts: Parts, id: LookId): string {
  const item = LOOKS[id];
  return item.isBad(parts) ? item.bad : item.good;
}

// ------------------------------------------------------------------- readings

export type Test =
  | { readonly tool: "volts" | "ohms"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: WireId }
  | { readonly tool: "microamps" }
  | { readonly tool: "pressure"; readonly port: Port }
  | { readonly tool: "temperature"; readonly probe: Probe }
  | { readonly tool: "look"; readonly item: LookId };

/** What anyone standing in front of the furnace can see and hear. */
export type Scene = {
  readonly inducer: boolean;
  readonly glow: boolean;
  readonly flame: boolean;
  readonly blower: boolean;
  /** Whether the board's display is lit at all. Its codes are not evidence. */
  readonly lit: boolean;
  /** The inducer has run since the last reset: a furnace that locked out, not one that never started. */
  readonly tried: boolean;
  /** The burners have lit since the last reset. Never lighting says as much as going out. */
  readonly burned: boolean;
  /** Seconds it has looked this way. A good inducer runs alone for about 20; one minute says something. */
  readonly age: number;
};

export type Sight = Omit<Scene, "age">;

export type { Span } from "@/shared/lib/hvac-lab/engine/evidence";

/** Leads just went on, or the furnace just changed under them. A reading somebody places on purpose counts at once. */
export const beginSpan = engineBeginSpan;

/** The leads are still on. Compared with where it first sat, so a slow climb doesn't pass for standing still. */
export const extendSpan = (test: Test, span: Span, age: number, value: number): Span => engineExtendSpan(sameReading, test, span, age, value);

/** What a reading is worth as evidence: what it settled at, or nothing if it never did. */
export const settled = (reading: Reading): Reading | null => engineSettled(reading);

export type Reading = {
  readonly test: Test;
  readonly value: number | string;
  readonly controls: Controls;
  readonly scene: Scene;
  /**
   * Leads left in place while the furnace ran: the lowest and highest values
   * seen between two ages of the scene, like MIN/MAX on a meter. It is how a
   * technician proves that voltage never came.
   */
  readonly span?: Span;
};

export function sceneOf(f: FurnaceState): Sight {
  return { inducer: f.inducerSpeed > 0.4, glow: f.igniterHeat > 0.5, flame: f.flame > 0.3, blower: f.blowerSpeed > 0.4, lit: f.boardOn, tried: f.tried, burned: f.burned };
}

export function takeReading(f: FurnaceState, parts: Parts, test: Test): number | string {
  switch (test.tool) {
    case "volts":
      return readFurnaceVolts(f, test.a, test.b);
    case "ohms":
      return readFurnaceOhms(f, test.a, test.b);
    case "amps":
      return readFurnaceAmps(f, test.wire);
    case "microamps":
      return f.flameUa;
    case "pressure":
      return readPressure(f, parts, test.port);
    case "temperature":
      return readTemperature(f, test.probe);
    case "look":
      return look(parts, test.item);
  }
}

/** Two readings a technician would call the same. */
export function sameReading(test: Test, a: number | string, b: number | string): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  if (a === Infinity || b === Infinity) return a === b;
  const d = Math.abs(a - b);
  const size = Math.max(Math.abs(a), Math.abs(b));
  switch (test.tool) {
    case "volts":
      return d <= Math.max(1.5, size * 0.04);
    case "ohms":
      return d <= Math.max(0.8, size * 0.12);
    case "amps":
      return d <= Math.max(0.08, size * 0.15);
    case "microamps":
      return d <= 0.3;
    case "pressure":
      return d <= Math.max(0.07, size * 0.06);
    case "temperature":
      return d <= 5;
    case "look":
      return false;
  }
}

// ----------------------------------------------------------- every other fault
// The grading itself is the shared engine's (engine/evidence.ts). The furnace plugs in here: how it runs, what anyone
// can see, how a test reads, and which runs a technician's controls imply.

export const sceneKey = (s: Sight) => `${s.inducer}${s.glow}${s.flame}${s.blower}${s.lit}${s.tried}${s.burned}`;
const controlsKey = (c: Controls) => `${c.serviceSwitch}|${c.callForHeat}|${[...c.lifted].sort().join(",")}`;
const RUN_SECONDS = 440;

export const FURNACE_UNIT: LabUnit<FurnaceState, Parts, Controls, Test, Sight, Fault, Diagnosis> = {
  start: startFurnace,
  step: stepFurnace,
  time: (f) => f.time,
  sight: sceneOf,
  sightKey: sceneKey,
  mark: (f, age) =>
    [
      JSON.stringify(f.circuit), age < 40 ? Math.floor(age / 2) : 20 + Math.floor(age / 20), displayText(f), f.phase, Math.round(f.vacuumPort * 12), Math.round(f.flameUa * 4), Math.round(f.supplyTemp / 4),
      Math.round(f.blowerSpeed * 6), Math.round(f.valveOpen * 3), f.inducerSpeed > 0.4, f.igniterHeat > 0.5, f.flame > 0.3,
    ].join("|"),
  read: takeReading,
  // Solving the circuit is the only slow part, and the same circuit always reads the same.
  readKey: (f, test) => (test.tool === "volts" || test.tool === "ohms" || test.tool === "amps" ? `${JSON.stringify(f.circuit)}${JSON.stringify(test)}` : null),
  same: sameReading,
  isLook: (t) => t.tool === "look",
  controlsKey,
  /**
   * With the power off a furnace is judged from a cold stop and from a stop mid-cycle, since the technician may have
   * switched it off at either. With the call off, from rest and from a call that just ended.
   */
  scenarios: (controls) => {
    const running: Controls = { serviceSwitch: true, callForHeat: true, lifted: [] };
    if (controls.serviceSwitch && controls.callForHeat) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (controls.serviceSwitch) return [{ first: controls, seconds: 20, noteFirst: true }, { first: { ...running, lifted: controls.lifted }, seconds: 90, then: controls, more: 130, noteFirst: false }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 60, then: controls, more: 30, noteFirst: false }];
  },
  cases: CASES,
  partsFor,
  lockedOut,
};

export const FURNACE_EVIDENCE = evidenceFor(FURNACE_UNIT);
const E = FURNACE_EVIDENCE;

type Snapshot = { readonly f: FurnaceState; readonly scene: Scene };
type Visit = { readonly samples: readonly Snapshot[]; readonly end: number };
const asSnaps = new WeakMap<object, readonly Snapshot[]>();
const asVisits = new WeakMap<object, readonly Visit[]>();

/** The distinct moments one fault goes through under one set of controls. */
export function moments(fault: Fault | null, controls: Controls): readonly Snapshot[] {
  const raw = E.moments(fault, controls);
  let out = asSnaps.get(raw);
  if (!out) {
    out = raw.map((m) => ({ f: m.s, scene: m.scene }));
    asSnaps.set(raw, out);
  }
  return out;
}

/** Every stretch of time one problem looked one way. */
export function visits(fault: Fault | null, controls: Controls): readonly Visit[] {
  const raw = E.visits(fault, controls);
  let out = asVisits.get(raw);
  if (!out) {
    out = raw.map((v) => ({ samples: v.samples.map((m) => ({ f: m.s, scene: m.scene })), end: v.end }));
    asVisits.set(raw, out);
  }
  return out;
}

/** Could this fault have produced this reading, at a moment that looked the same? */
export const couldRead = (fault: Fault | null, reading: Reading): boolean => E.couldRead(fault, reading);
/** Could this fault ever look like this, for this long? */
export const couldLook = (fault: Fault | null, scene: Scene, controls: Controls): boolean => E.couldLook(fault, scene, controls);
/** A reading a healthy furnace would not give at any point of its cycle. */
export const isAbnormal = (reading: Reading): boolean => E.isAbnormal(reading);

export type SceneSeen = { readonly scene: Scene; readonly controls: Controls };

/** Each problem, in each amount, that still fits the symptoms alone. */
export const suspectsFromScenes = (scenes: readonly SceneSeen[]): readonly Case[] => E.suspectsFromScenes(scenes) as readonly Case[];

/** The problems behind a list of cases, each counted once however many amounts of it are left. */
export const problemsIn = (cases: readonly Case[]): readonly Fault[] => E.problemsIn(cases);

export type Narrowing = { readonly reading: Reading; readonly ruledOut: number };
export type Grade = {
  /** Faults left after the symptoms, before any reading. */
  readonly afterSymptoms: number;
  readonly suspects: readonly Fault[];
  /** The same suspects, with every amount of each that still fits. */
  readonly cases: readonly Case[];
  /** Each reading and how many suspects it removed, in the order taken. */
  readonly steps: readonly Narrowing[];
  /** Everything measured, whether or not it told anything apart. */
  readonly taken: readonly Reading[];
  /** True when everything left standing has one answer and a reading helped get there. */
  readonly proven: boolean;
  /** True when at least one reading told us something the symptoms didn't. */
  readonly measured: boolean;
  readonly answers: readonly Diagnosis[];
};

/**
 * `truth` is the problem really on the bench. A sight or a reading caught in the split second between two states,
 * which even the true problem would not repeat a moment later, proves nothing and is set aside. Proof takes a meter:
 * either a reading no healthy furnace gives, or one that ruled something out. A code never counts.
 */
export const gradeEvidence = (scenes: readonly SceneSeen[], taken: readonly Reading[], truth: Fault | null = null): Grade => E.grade(scenes, taken, truth) as unknown as Grade;

// ------------------------------------------------------------------- hints

/** The next test worth making: the one whose possible answers split the remaining suspects most evenly. */
export const bestNextTest = (suspects: readonly Case[], scene: Scene, controls: Controls, tests: readonly Test[]): Test | null => E.bestNextTest(suspects, scene, controls, tests);

export type Advice =
  | { readonly kind: "test"; readonly test: Test }
  /** Put this on first, then cycle the heat call and watch: the board quit, or the moment is too short to catch. */
  | { readonly kind: "restart"; readonly test: Test | null }
  /** Put this on now and leave it on while the furnace runs to its next step. */
  | { readonly kind: "watch"; readonly test: Test | null }
  | { readonly kind: "done" };

/** What to do next, from what has been found so far. It never says more than the readings do. */
export const adviseNext = (grade: Grade, f: FurnaceState, scene: Scene, controls: Controls, all: readonly Test[]): Advice => E.adviseNext(grade as never, f, scene, controls, all) as Advice; // the furnace lists no dead tests, so never "dead"
