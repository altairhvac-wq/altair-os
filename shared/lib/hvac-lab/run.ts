import { inSentence } from "@/shared/lib/hvac-lab/kit";
import { isLiveAt, type NodeId, WIRES, type WireId, solveCircuit } from "@/shared/lib/hvac-lab/circuit";
import {
  type Advice, type Grade, type Reading, type Scene, type SceneSeen, type Test,
  adviseNext, beginSpan, extendSpan, gradeEvidence, sameReading, sceneKey, sceneOf, takeReading,
} from "@/shared/lib/hvac-lab/evidence";
import { type Fault, partsFor } from "@/shared/lib/hvac-lab/faults";
import { type Controls, type FurnaceState, type Parts, startFurnace, stepFurnace } from "@/shared/lib/hvac-lab/furnace";
import { HINT_TESTS, type Point, POINTS, type Spot } from "@/shared/lib/hvac-lab/points";

/**
 * Everything the bench knows: the running furnace, the leads, the readings
 * taken and what they prove. The furnace steps in real seconds times the
 * chosen speed; the screen refreshes about eight times a second.
 */

export type MeterMode = "volts" | "ohms" | "microamps" | "amps" | "pressure" | "temperature" | "look";
export type LogEntry = Reading & {
  readonly id: number;
  readonly label: string;
  readonly unit: string;
  readonly when: string;
  /** Evidence kept while leads stay on through a change the learner already saw. */
  readonly quiet: boolean;
};

export type Screen = {
  readonly f: FurnaceState;
  readonly controls: Controls;
  readonly hold: boolean;
  readonly speed: number;
  readonly mode: MeterMode;
  readonly red: Point | null;
  readonly black: Point | null;
  readonly liftWires: boolean;
  readonly value: number | string | null;
  readonly unit: string;
  readonly note: string;
  readonly danger: boolean;
  readonly log: readonly LogEntry[];
  readonly fixed: boolean;
  readonly unsafe: number;
  readonly volts: Readonly<Record<NodeId, number>>;
};

export const UNIT: Record<MeterMode, string> = { volts: "V AC", ohms: "Ω", microamps: "µA DC", amps: "A AC", pressure: "in. w.c.", temperature: "°F", look: "" };
export const PHASE: Record<string, string> = {
  off: "Board has no power", idle: "Waiting", check: "Safety check", inducer: "Inducer starting", purge: "Pre-purge", warmup: "Igniter warm-up", trial: "Trying to light",
  blowerDelay: "Burning, blower waiting", heat: "Heating", postPurge: "Post-purge", blowerOff: "Cooling down", fault: "Stopped on a fault",
};

export const fresh: Controls = { serviceSwitch: true, callForHeat: true, lifted: [] };

export const modeFor = (spot: Spot, now: MeterMode): MeterMode => {
  switch (spot.kind) {
    case "terminal":
      return now === "ohms" ? "ohms" : "volts";
    case "flame":
      return "microamps";
    case "clamp":
      return "amps";
    case "port":
      return "pressure";
    case "probe":
      return "temperature";
    case "look":
      return "look";
  }
};

export function testFor(mode: MeterMode, red: Point | null, black: Point | null): Test | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "ohms") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "microamps" && s.kind === "flame") return { tool: "microamps" };
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire };
  if (mode === "pressure" && s.kind === "port") return { tool: "pressure", port: s.port };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item };
  return null;
}

export const pointName = (p: Point) => (p.group === p.label ? p.label : `${p.group}, ${p.label}`);

function labelFor(red: Point, black: Point | null): string {
  if (!black) return red.spot.kind === "clamp" ? `${red.label}${/\b(wire|lead)\b/i.test(red.label) ? "" : " wire"}, clamp` : red.spot.kind === "look" ? `Look: ${inSentence(red.label)}` : pointName(red);
  return red.group === black.group ? `${red.group}, ${red.label} to ${black.label}` : `${pointName(red)} to ${pointName(black)}`;
}

/** Wires that hang on either of two terminals. */
export function wiresAt(a: NodeId, b: NodeId): WireId[] {
  return (Object.keys(WIRES) as WireId[]).filter((w) => WIRES[w].ends.some((n) => n === a || n === b));
}

/** A suggestion, and the points on the pictures it talks about. */
export type Hint = { readonly text: string; readonly points: readonly Point[] };

export function pointsOf(test: Test): readonly Point[] {
  const of = (want: (p: Point) => boolean) => POINTS.find(want);
  if (test.tool === "volts" || test.tool === "ohms") {
    const at = (node: NodeId) => POINTS.filter((p) => p.spot.kind === "terminal" && p.spot.node === node);
    const b = at(test.b);
    // Both leads on one picture when there is one that shows both.
    const a = at(test.a).find((p) => b.some((q) => q.view === p.view)) ?? at(test.a)[0];
    return [a, b.find((q) => q.view === a?.view) ?? b[0]].filter((p) => p !== undefined);
  }
  const found = of((p) => JSON.stringify(testFor(test.tool, p, null)) === JSON.stringify(test));
  return found ? [found] : [];
}

/** The words for a suggested test, using the names on the pictures. */
export function describeTest(test: Test): string {
  const named = (n: NodeId) => POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === n);
  switch (test.tool) {
    case "volts":
    case "ohms": {
      const a = named(test.a);
      const b = named(test.b);
      return a && b ? `${test.tool === "volts" ? "Volts" : "Ohms"}: ${labelFor(a, b)}` : "Check the voltage again";
    }
    case "amps":
      return `Clamp the ${inSentence(POINTS.find((p) => p.spot.kind === "clamp" && p.spot.wire === test.wire)?.label ?? "wire")} wire`;
    case "microamps":
      return "Read the flame signal while it is burning";
    case "pressure": {
      const p = POINTS.find((x) => x.spot.kind === "port" && x.spot.port === test.port);
      return p ? `Pressure: ${pointName(p)}` : "Read the pressure";
    }
    case "temperature":
      return "Read the air temperature";
    case "look":
      if (test.item === "thermostatWires") return "Look at the wires on the thermostat";
      if (test.item === "fuse") return "Look at the fuse on the board";
      if (test.item === "valveSwitch") return "Look at the switch on the gas valve";
      return `Look at the ${inSentence(POINTS.find((x) => x.spot.kind === "look" && x.spot.item === test.item)?.label ?? "part")}`;
  }
}

export type Run = {
  fault: Fault | null;
  parts: Parts;
  f: FurnaceState;
  controls: Controls;
  hold: boolean;
  speed: number;
  mode: MeterMode;
  red: Point | null;
  black: Point | null;
  liftWires: boolean;
  log: LogEntry[];
  scenes: Map<string, SceneSeen>;
  sceneSince: number;
  sceneNow: string;
  /** When the meter was last read into the log. */
  lastRead: number;
  fixed: boolean;
  unsafe: number;
  nextId: number;
};

export function begin(fault: Fault | null, speed: number): Run {
  const parts = partsFor(fault);
  return {
    fault, parts, f: startFurnace(parts, fresh), controls: fresh, hold: false, speed, mode: "volts", red: null, black: null,
    liftWires: false, log: [], scenes: new Map(), sceneSince: 0, sceneNow: "", lastRead: 0, fixed: false, unsafe: 0, nextId: 1,
  };
}

export const keyOf = (r: Run) => `${JSON.stringify(r.controls)}/${sceneKey(sceneOf(r.f))}`;

/** Remembers the longest the furnace has looked one way. */
export function remember(r: Run, scene: Scene, controls: Controls) {
  if (r.fixed || scene.age < 0.6) return;
  const k = `${JSON.stringify(controls)}/${sceneKey(scene)}`;
  const had = r.scenes.get(k);
  if (!had || had.scene.age < scene.age) r.scenes.set(k, { scene, controls });
}

/** Restarts the stopwatch when the furnace, or a control, changed how things look. */
export function settle(r: Run) {
  const k = keyOf(r);
  if (k === r.sceneNow) return;
  r.sceneNow = k;
  r.sceneSince = r.f.time;
}

export const sceneOfRun = (r: Run): Scene => ({ ...sceneOf(r.f), age: r.f.time - r.sceneSince });

const ASK: Record<MeterMode, string> = {
  volts: "Leads not placed", ohms: "Leads not placed", microamps: "Goes on the flame sensor", amps: "Clamp one wire",
  pressure: "Put the hose on a port", temperature: "Supply or return air", look: "Click a blue square",
};

function measure(r: Run): { readonly value: number | string | null; readonly note: string; readonly danger: boolean; readonly test: Test | null } {
  const test = testFor(r.mode, r.red, r.black);
  if (!test) return { value: null, note: (r.red || r.black) && (r.mode === "volts" || r.mode === "ohms") ? "One more lead" : ASK[r.mode], danger: false, test: null };
  if (test.tool === "ohms" && isLiveAt(r.f.circuit, test.a, test.b)) {
    return { value: null, note: "There is voltage here. Never put an ohmmeter on a live circuit.", danger: true, test: null };
  }
  return { value: takeReading(r.f, r.parts, test), note: "", danger: false, test };
}

export function screenOf(r: Run): Screen {
  const m = measure(r);
  return {
    f: r.f, controls: r.controls, hold: r.hold, speed: r.speed, mode: r.mode, red: r.red, black: r.black, liftWires: r.liftWires,
    value: m.value, unit: UNIT[r.mode], note: m.note, danger: m.danger, log: r.log, fixed: r.fixed, unsafe: r.unsafe, volts: solveCircuit(r.f.circuit).volts,
  };
}


/** Keeps the evidence: every reading, how long the leads stayed, and what the furnace looked like. */
export function recordRun(r: Run, placed: boolean) {
  settle(r);
  const scene = sceneOfRun(r);
  remember(r, scene, r.controls);
  const { value, test, danger } = measure(r);
  if (danger && placed) r.unsafe += 1;
  if (!test || value === null || !r.red) return;
  const top = r.log[0];
  const sameTest = top && JSON.stringify(top.test) === JSON.stringify(test);
  if (top && sameTest && JSON.stringify(top.controls) === JSON.stringify(r.controls) && sceneKey(top.scene) === sceneKey(scene) && scene.age >= (top.span?.to ?? top.scene.age) - 0.01) {
    if (typeof value === "number" && Number.isFinite(value)) {
      const span = top.span ?? beginSpan(scene.age, value, placed);
      r.log = [{ ...top, value, span: extendSpan(test, span, scene.age, value), when: PHASE[r.f.phase] }, ...r.log.slice(1)];
    }
    return;
  }
  const entry: LogEntry = {
    id: r.nextId, test, value, controls: r.controls, scene, label: labelFor(r.red, test.tool === "volts" || test.tool === "ohms" ? r.black : null), unit: UNIT[r.mode],
    when: r.controls.serviceSwitch ? PHASE[r.f.phase] : "Power off",
    span: typeof value === "number" && Number.isFinite(value) ? beginSpan(scene.age, value, placed || r.hold) : undefined,
    quiet: !placed && Boolean(sameTest && top && sameReading(test, top.value, value)),
  };
  r.nextId += 1;
  r.log = [entry, ...r.log].slice(0, 160);
}

/** Runs the furnace forward in tenth-second steps, reading the meter as it goes. */
export function advanceRun(r: Run, seconds: number) {
  let left = seconds;
  while (left > 1e-6) {
    const dt = Math.min(0.1, left);
    settle(r);
    const before: Scene = { ...sceneOf(r.f), age: r.f.time - r.sceneSince };
    r.f = stepFurnace(r.f, r.parts, r.controls, dt);
    left -= dt;
    if (keyOf(r) !== r.sceneNow) remember(r, before, r.controls);
    settle(r);
    // Read by furnace time, so nothing slips between two looks at 12x.
    if (r.f.time - r.lastRead >= 0.3) {
      r.lastRead = r.f.time;
      recordRun(r, false);
    }
  }
}

/** Puts the leads where a suggested test goes. */
export function placeTestRun(r: Run, test: Test) {
  const named = (n: NodeId) => POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === n) ?? null;
  r.mode = test.tool;
  r.black = null;
  if (test.tool === "volts" || test.tool === "ohms") {
    r.red = named(test.a);
    r.black = named(test.b);
  } else r.red = POINTS.find((p) => JSON.stringify(testFor(test.tool, p, null)) === JSON.stringify(test)) ?? null;
  recordRun(r, true);
}

export function setCallRun(r: Run, on: boolean) {
  r.controls = { ...r.controls, callForHeat: on };
  recordRun(r, false);
}

export function gradeRun(r: Run): Grade {
  return gradeEvidence([...r.scenes.values()], [...r.log].reverse(), r.fault);
}

export function adviceRun(r: Run): Advice {
  return adviseNext(gradeRun(r), r.f, sceneOfRun(r), r.controls, HINT_TESTS);
}

export { measure };
