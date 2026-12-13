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

export type Span = {
  readonly from: number;
  readonly to: number;
  readonly min: number;
  readonly max: number;
  /** The value the meter is sitting near, and the age it got there. */
  readonly last?: number;
  readonly since?: number;
  /** The last value that stayed put, and when. */
  readonly held?: { readonly value: number; readonly age: number };
};

/** Seconds a value has to stay put before it counts. A meter needs a moment to settle, and so does a motor coasting down. */
const SETTLE = 1.6;

/** Leads just went on, or the furnace just changed under them. A reading somebody places on purpose counts at once. */
export function beginSpan(age: number, value: number, placed: boolean): Span {
  const from = { from: age, to: age, last: value, since: age };
  return placed ? { ...from, min: value, max: value, held: { value, age } } : { ...from, min: Infinity, max: -Infinity };
}

/** The leads are still on. */
export function extendSpan(test: Test, span: Span, age: number, value: number): Span {
  // Compared with where it first sat, so a slow climb doesn't pass for standing still.
  const still = span.last !== undefined && sameReading(test, span.last, value);
  const since = still ? (span.since ?? age) : age;
  const next = { ...span, to: age, last: still ? span.last : value, since };
  if (age - since < SETTLE) return next;
  return { ...next, min: Math.min(span.min, value), max: Math.max(span.max, value), held: { value, age } };
}

/** What a reading is worth as evidence: what it settled at, or nothing if it never did. */
export function settled(reading: Reading): Reading | null {
  const { span } = reading;
  if (!span || span.last === undefined) return reading;
  if (!span.held) return null;
  return span.to - span.from >= 6 ? reading : { ...reading, value: span.held.value, scene: { ...reading.scene, age: span.held.age } };
}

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

/** Solving the circuit is the only slow part, and the same circuit always reads the same. */
const read = new Map<string, number | string>();
function readAgain(f: FurnaceState, parts: Parts, test: Test): number | string {
  if (test.tool !== "volts" && test.tool !== "ohms" && test.tool !== "amps") return takeReading(f, parts, test);
  const k = `${JSON.stringify(f.circuit)}${JSON.stringify(test)}`;
  const hit = read.get(k);
  if (hit !== undefined) return hit;
  const v = takeReading(f, parts, test);
  if (read.size > 40000) read.clear();
  read.set(k, v);
  return v;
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

type Snapshot = { readonly f: FurnaceState; readonly scene: Scene };
/** One stretch of time the furnace looked the same way, from the change that began it to the one that ended it. */
type Visit = { readonly samples: Snapshot[]; end: number };

const controlsKey = (c: Controls) => `${c.serviceSwitch}|${c.callForHeat}|${[...c.lifted].sort().join(",")}`;
export const sceneKey = (s: Sight) => `${s.inducer}${s.glow}${s.flame}${s.blower}${s.lit}${s.tried}${s.burned}`;

const runs = new Map<string, readonly Snapshot[]>();
const visitsIn = new WeakMap<readonly Snapshot[], readonly Visit[]>();
const RUN_SECONDS = 440;
const STEP = 0.1;

/**
 * The distinct moments one fault goes through under one set of controls.
 * With the power off a furnace is judged from a cold stop and from a stop
 * mid-cycle, since the technician may have switched it off at either.
 */
export function moments(fault: Fault | null, controls: Controls): readonly Snapshot[] {
  const id = `${fault?.id ?? "good"}#${controlsKey(controls)}`;
  const hit = runs.get(id);
  if (hit) return hit;
  const parts = partsFor(fault);
  const out: Snapshot[] = [];
  const all: Visit[] = [];
  const known = new Set<string>();
  let marks: string[] = [];
  let visit: Visit = { samples: [], end: 0 };
  /** Three tries that went the same way are one thing to remember. */
  const close = () => {
    const k = `${last}/${marks.join("/")}`;
    if (visit.samples.length && !known.has(k)) {
      known.add(k);
      all.push(visit);
      out.push(...visit.samples);
    }
    visit = { samples: [], end: 0 };
    marks = [];
  };
  let last = "";
  let since = 0;
  const note = (f: FurnaceState) => {
    const look5 = sceneOf(f);
    const k = sceneKey(look5);
    if (k !== last) {
      close();
      last = k;
      since = f.time;
    }
    const age = f.time - since;
    const mark = [
      JSON.stringify(f.circuit), age < 40 ? Math.floor(age / 2) : 20 + Math.floor(age / 20), displayText(f), f.phase, Math.round(f.vacuumPort * 12), Math.round(f.flameUa * 4), Math.round(f.supplyTemp / 4),
      Math.round(f.blowerSpeed * 6), Math.round(f.valveOpen * 3), f.inducerSpeed > 0.4, f.igniterHeat > 0.5, f.flame > 0.3,
    ].join("|");
    visit.end = age;
    if (marks.at(-1) === mark) return;
    marks.push(mark);
    visit.samples.push({ f, scene: { ...look5, age } });
  };
  const run = (first: Controls, seconds: number, then?: Controls, more = 0) => {
    close();
    last = "";
    let f = startFurnace(parts, first);
    if (!then) note(f);
    for (let t = 0; t < seconds; t += STEP) {
      f = stepFurnace(f, parts, first, STEP);
      if (!then) note(f);
    }
    for (let t = 0; then && t < more; t += STEP) {
      f = stepFurnace(f, parts, then, STEP);
      note(f);
    }
  };
  const running: Controls = { serviceSwitch: true, callForHeat: true, lifted: [] };
  if (controls.serviceSwitch && controls.callForHeat) run(controls, RUN_SECONDS);
  else if (controls.serviceSwitch) {
    run(controls, 20);
    run({ ...running, lifted: controls.lifted }, 90, controls, 130);
  } else {
    run(controls, 3);
    run(running, 60, controls, 30);
  }
  close();
  visitsIn.set(out, all);
  if (runs.size > 400) runs.clear();
  runs.set(id, out);
  return out;
}

/** Could this fault have produced this reading, at a moment that looked the same? */
export function couldRead(fault: Fault | null, reading: Reading): boolean {
  const parts = partsFor(fault);
  if (reading.test.tool === "look") return look(parts, reading.test.item) === reading.value;
  if (reading.span && reading.span.to - reading.span.from >= 6) return fitsSpan(fault, parts, reading, reading.span);
  return moments(fault, reading.controls).some(
    (m) => matches(m.scene, reading.scene) && sameAge(m.scene.age, reading.scene.age) && sameReading(reading.test, reading.value, readAgain(m.f, parts, reading.test)),
  );
}

/** A value and how long it stood, in one visit. */
type Run = { readonly from: number; to: number; min: number; max: number };

function runsIn(visit: Visit, parts: Parts, test: Test): readonly Run[] {
  const out: Run[] = [];
  let first = 0;
  for (const s of visit.samples) {
    const v = readAgain(s.f, parts, test);
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    const run = out.at(-1);
    if (run) run.to = s.scene.age;
    if (run && sameReading(test, first, v)) {
      run.min = Math.min(run.min, v);
      run.max = Math.max(run.max, v);
    } else {
      out.push({ from: s.scene.age, to: s.scene.age, min: v, max: v });
      first = v;
    }
  }
  const end = out.at(-1);
  if (end) end.to = visit.end;
  return out;
}

/** Every such stretch one problem goes through. */
export function visits(fault: Fault | null, controls: Controls): readonly Visit[] {
  return visitsIn.get(moments(fault, controls)) ?? [];
}

const visitsLike = (fault: Fault | null, controls: Controls, scene: Sight) =>
  visits(fault, controls).filter((v) => matches(v.samples[0].scene, scene));

/** Held over time, a fault fits only if its own lowest and highest, in one such stretch, would have matched. */
function fitsSpan(fault: Fault | null, parts: Parts, reading: Reading, span: Span): boolean {
  const same = (a: number, b: number) => sameReading(reading.test, a, b);
  // Past 40 seconds, "a long time" is one thing. A call can go on far longer
  // than the model is run ahead, and a reading taken late counts the same.
  const from = Math.min(span.from, LONG) - 2.6;
  const to = span.to > LONG ? Infinity : span.to + 2.6;
  return visitsLike(fault, reading.controls, reading.scene).some((visit) => {
    // The furnace has to have looked this way for as long as the leads were on.
    if (visit.end < Math.min(span.to, LONG) - 1.5) return false;
    const all = runsIn(visit, parts, reading.test);
    const reaches = (goal: number) => all.some((x) => x.to >= from && x.from <= to && ((goal >= x.min && goal <= x.max) || same(x.min, goal) || same(x.max, goal)));
    if (!reaches(span.max) || !reaches(span.min)) return false;
    // Anything that stood long enough to read in that time must have been seen.
    return all.every((x) => {
      const seen = Math.min(x.to, span.to - SURE) - Math.max(x.from, span.from + SURE);
      return seen < SETTLE || ((x.min <= span.max || same(x.min, span.max)) && (x.max >= span.min || same(x.max, span.min)));
    });
  });
}

const matches = (a: Sight, b: Sight) => sceneKey(a) === sceneKey(b);

/** Early moments are told apart to a few seconds. Past 40 seconds, "a long time" is one thing. */
const LONG = 40;
/** Leads that stayed on this many seconds past a change would have caught it. */
const SURE = 0.8;
const sameAge = (a: number, b: number) => (a > LONG && b > LONG) || Math.abs(a - b) <= 2.6;

/** Could this fault ever look like this, for this long? */
export function couldLook(fault: Fault | null, scene: Scene, controls: Controls): boolean {
  return moments(fault, controls).some((m) => matches(m.scene, scene) && m.scene.age >= Math.min(scene.age * 0.85 - 3, 60));
}

/** A reading a healthy furnace would not give at any point of its cycle. */
export function isAbnormal(reading: Reading): boolean {
  const parts = partsFor(null);
  if (reading.test.tool === "look") return look(parts, reading.test.item) !== reading.value;
  const all = moments(null, reading.controls);
  if (reading.span && reading.span.to - reading.span.from >= 6 && all.some((m) => matches(m.scene, reading.scene))) return !fitsSpan(null, parts, reading, reading.span);
  const alike = all.filter((m) => matches(m.scene, reading.scene));
  // Compare with a good furnace at the same point. If a good one never looks
  // like this for this long, compare with the closest it gets.
  let compare = alike.filter((m) => sameAge(m.scene.age, reading.scene.age));
  if (!compare.length && alike.length) {
    const nearest = Math.min(...alike.map((m) => Math.abs(m.scene.age - reading.scene.age)));
    compare = alike.filter((m) => Math.abs(m.scene.age - reading.scene.age) < nearest + 0.6);
  }
  if (!compare.length) compare = [...all];
  return !compare.some((m) => sameReading(reading.test, reading.value, readAgain(m.f, parts, reading.test)));
}

export type SceneSeen = { readonly scene: Scene; readonly controls: Controls };

/** Each problem, in each amount, that still fits the symptoms alone. */
export function suspectsFromScenes(scenes: readonly SceneSeen[]): readonly Case[] {
  // For each way it has looked, the longest it looked that way.
  const longest = new Map<string, SceneSeen>();
  for (const s of scenes) {
    const k = `${controlsKey(s.controls)}/${sceneKey(s.scene)}`;
    const had = longest.get(k);
    if (!had || had.scene.age < s.scene.age) longest.set(k, s);
  }
  const unique = [...longest.values()];
  return CASES.filter((f) => unique.every((s) => couldLook(f, s.scene, s.controls)));
}

/** The problems behind a list of cases, each counted once however many amounts of it are left. */
export function problemsIn(cases: readonly Case[]): readonly Fault[] {
  return [...new Set(cases.map((c) => c.of))];
}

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
 * `truth` is the problem really on the bench. A sight or a reading caught in
 * the split second between two states, which even the true problem would not
 * repeat a moment later, proves nothing and is set aside.
 */
export function gradeEvidence(scenes: readonly SceneSeen[], taken: readonly Reading[], truth: Fault | null = null): Grade {
  let left = suspectsFromScenes(truth ? scenes.filter((s) => couldLook(truth, s.scene, s.controls)) : scenes);
  const firm = taken.map(settled).filter((r) => r !== null);
  const readings = truth ? firm.filter((r) => couldRead(truth, r)) : firm;
  const afterSymptoms = problemsIn(left).length;
  const steps = readings.map((reading) => {
    const next = left.filter((f) => couldRead(f, reading));
    const ruledOut = problemsIn(left).length - problemsIn(next).length;
    left = next;
    return { reading, ruledOut };
  });
  const answers = [...new Set(left.map((f) => f.answer))];
  // Proof takes a meter. Either a reading no healthy furnace gives, or one that
  // ruled something out: 24 volts and gas at a valve that won't open are both
  // normal readings, and together they condemn the valve.
  const measured = steps.some((s) => s.ruledOut > 0 || isAbnormal(s.reading));
  return { afterSymptoms, suspects: problemsIn(left), cases: left, steps, taken, proven: answers.length === 1 && measured, measured, answers };
}

// ------------------------------------------------------------------- hints

/**
 * The next test worth making: the one whose possible answers split the
 * remaining suspects most evenly, at a moment that looks like this one.
 */
export function bestNextTest(suspects: readonly Case[], scene: Scene, controls: Controls, tests: readonly Test[]): Test | null {
  const total = problemsIn(suspects).length;
  let best: { test: Test; worst: number } | null = null;
  for (const test of tests) {
    const groups: { value: number | string; of: Set<Fault> }[] = [];
    for (const fault of suspects) {
      const parts = partsFor(fault);
      const at = moments(fault, controls).filter((m) => matches(m.scene, scene) && sameAge(m.scene.age, scene.age)).at(-1);
      if (!at && test.tool !== "look") continue;
      const value = test.tool === "look" ? look(parts, test.item) : readAgain((at as Snapshot).f, parts, test);
      const group = groups.find((g) => sameReading(test, g.value, value) || g.value === value);
      if (group) group.of.add(fault.of);
      else groups.push({ value, of: new Set([fault.of]) });
    }
    if (groups.length < 2) continue;
    const worst = Math.max(...groups.map((g) => g.of.size));
    if (worst >= total) continue;
    if (!best || worst < best.worst) best = { test, worst };
  }
  return best?.test ?? null;
}

export type Advice =
  | { readonly kind: "test"; readonly test: Test }
  /** Put this on first, then cycle the heat call and watch: the board quit, or the moment is too short to catch. */
  | { readonly kind: "restart"; readonly test: Test | null }
  /** Put this on now and leave it on while the furnace runs to its next step. */
  | { readonly kind: "watch"; readonly test: Test | null }
  | { readonly kind: "done" };

/** What to do next, from what has been found so far. It never says more than the readings do. */
export function adviseNext(grade: Grade, f: FurnaceState, scene: Scene, controls: Controls, all: readonly Test[]): Advice {
  if (grade.proven) return { kind: "done" };
  // Never the same test twice at the same point of the cycle.
  const done = new Set(
    grade.taken.filter((r) => controlsKey(r.controls) === controlsKey(controls) && matches(r.scene, scene) && sameAge(Math.max(r.scene.age, r.span?.to ?? 0), scene.age)).map((r) => JSON.stringify(r.test)),
  );
  const tests = all.filter((t) => !done.has(JSON.stringify(t)));
  const many = grade.answers.length > 1;
  const now = many ? bestNextTest(grade.cases, scene, controls, tests) : failingTest(grade.cases, scene, controls, tests);
  if (now) return { kind: "test", test: now };
  // Least watched first, so a test that has had its chance makes way for another.
  const watched = new Map<string, number>();
  for (const r of grade.taken) if (r.span) watched.set(JSON.stringify(r.test), (watched.get(JSON.stringify(r.test)) ?? 0) + r.span.to - r.span.from);
  let test: Test | null = null;
  for (const most of [30, 60, 120, 240, Infinity]) {
    const tests = all.filter((t) => (watched.get(JSON.stringify(t)) ?? 0) <= most);
    test = many ? bestWatch(grade.cases, controls, tests) : watchItFail(grade.cases, controls, tests);
    if (test) break;
  }
  return { kind: lockedOut(f) ? "restart" : "watch", test };
}

/** A test that would read wrong right now, for whatever is left standing. */
function failingTest(suspects: readonly Fault[], scene: Scene, controls: Controls, tests: readonly Test[]): Test | null {
  for (const fault of suspects) {
    const at = moments(fault, controls).filter((m) => matches(m.scene, scene) && sameAge(m.scene.age, scene.age)).at(-1);
    if (!at) continue;
    for (const test of tests) if (isAbnormal({ test, value: takeReading(at.f, partsFor(fault), test), controls, scene })) return test;
  }
  return null;
}

type Range = { readonly min: number; readonly max: number; readonly from: number; readonly to: number; readonly scene: Scene };

/** The lowest and highest each test settles at in each way the furnace looks, for leads left on through a whole try. */
function ranges(fault: Fault, controls: Controls, test: Test): Map<string, Range> {
  const out = new Map<string, Range>();
  for (const visit of visits(fault, controls)) {
    const firm = runsIn(visit, partsFor(fault), test).filter((x) => x.to - x.from >= SETTLE);
    if (!firm.length) continue;
    const { scene } = visit.samples[0];
    const now = { scene, from: visit.samples[0].scene.age, to: visit.end, min: Math.min(...firm.map((x) => x.min)), max: Math.max(...firm.map((x) => x.max)) };
    const had = out.get(sceneKey(scene));
    out.set(sceneKey(scene), had ? { scene, from: Math.min(had.from, now.from), to: Math.max(had.to, now.to), min: Math.min(had.min, now.min), max: Math.max(had.max, now.max) } : now);
  }
  return out;
}

/** The test that tells the most apart when it is left on while the furnace tries. */
function bestWatch(suspects: readonly Case[], controls: Controls, tests: readonly Test[]): Test | null {
  const total = problemsIn(suspects).length;
  let best: { test: Test; worst: number } | null = null;
  for (const test of tests) {
    if (test.tool === "look") continue;
    const seen = suspects.map((s) => ranges(s, controls, test));
    const apart = (a: (typeof seen)[number], b: (typeof seen)[number]) =>
      [...a].some(([k, x]) => {
        const y = b.get(k);
        return y && x.to > 2.5 && y.to > 2.5 && !(sameReading(test, x.min, y.min) && sameReading(test, x.max, y.max));
      });
    const worst = Math.max(...seen.map((a) => problemsIn(suspects.filter((_, i) => seen[i] === a || !apart(a, seen[i]))).length));
    if (worst < total && (!best || worst < best.worst)) best = { test, worst };
  }
  return best?.test ?? null;
}

/** A test that shows the last suspect failing when it is left on through a whole try. */
function watchItFail(suspects: readonly Fault[], controls: Controls, tests: readonly Test[]): Test | null {
  for (const fault of suspects)
    for (const test of tests) {
      if (test.tool === "look") continue;
      for (const r of ranges(fault, controls, test).values())
        if (r.to - r.from >= 6 && isAbnormal({ test, value: r.max, controls, scene: { ...r.scene, age: r.to }, span: r })) return test;
    }
  return null;
}
