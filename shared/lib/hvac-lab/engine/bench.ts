/**
 * The bench's state for any unit: the running unit, the leads, the meter, the readings taken and the evidence. The
 * kit (kit.ts) supplies everything unit-specific. This is the furnace's run.ts made general; the React hook (useBench)
 * and the walkthrough planner both drive it, so what the planner plans is exactly what the screen shows.
 *
 * Pure module.
 */
import { type Reading, type Scene, type Span, beginSpan, extendSpan, settled } from "@/shared/lib/hvac-lab/engine/evidence";
import type { AnyKit, BaseFault, BaseTest, NodeId, Point, Spot } from "@/shared/lib/hvac-lab/kit";
import { callControls, pointName, inSentence } from "@/shared/lib/hvac-lab/kit";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a unit's own state, parts and controls; each kit types them
type Any = any;
type Controls = { readonly lifted: readonly string[] };

export type LogEntry = Reading<BaseTest, Any, Any> & {
  readonly id: number;
  readonly label: string;
  readonly unit: string;
  readonly when: string;
  /** Evidence kept while leads stay on through a change the learner already saw. */
  readonly quiet: boolean;
  readonly span?: Span;
  /** A reading a crew mate took on the same call (2026-12-26): who (their id in the room) and its number in their log. */
  readonly from?: string;
  readonly eid?: number;
};

/** What one player sends the rest of the crew about a reading: everything the evidence needs, nothing about who they are. */
export type SharedEntry = Pick<LogEntry, "test" | "value" | "controls" | "scene" | "label" | "unit" | "when" | "span" | "quiet"> & { readonly eid: number };
export const shareEntry = (e: LogEntry): SharedEntry => ({ eid: e.id, test: e.test, value: e.value, controls: e.controls, scene: e.scene, label: e.label, unit: e.unit, when: e.when, quiet: e.quiet, span: e.span });

export type BenchRun = {
  kit: AnyKit;
  fault: BaseFault | null;
  parts: Any;
  s: Any;
  controls: Any;
  hold: boolean;
  speed: number;
  mode: string;
  red: Point | null;
  black: Point | null;
  liftWires: boolean;
  log: LogEntry[];
  scenes: Map<string, { readonly scene: Scene<Any>; readonly controls: Any }>;
  sceneSince: number;
  sceneNow: string;
  lastRead: number;
  fixed: boolean;
  unsafe: number;
  nextId: number;
};

export type BenchScreen = {
  readonly s: Any;
  readonly controls: Any;
  readonly hold: boolean;
  readonly speed: number;
  readonly mode: string;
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

export const TICK = 0.1;
const toolOf = (kit: AnyKit, mode: string) => kit.tools.find((t: { mode: string }) => t.mode === mode);
/** Whether a tool takes a red and a black lead: each unit's own tool list says (DC volts and microfarads do too). */
export const twoLead = (kit: AnyKit, mode: string) => Boolean(toolOf(kit, mode)?.twoLead);

/**
 * The tool in hand after a hint: the one its test uses, so a DC test never leaves the meter on AC volts (it would read
 * about zero, 2026-12-22). A power-off tool is the tech's own choice, so a hint never puts ohms on a live circuit.
 */
export function hintMode(kit: AnyKit, test: BaseTest, now: string): string {
  const tool = toolOf(kit, test.tool);
  if (tool && !tool.deadOnly) return tool.mode;
  return toolOf(kit, now)?.spot === "terminal" ? now : "volts";
}

/**
 * How a tech kills the power for an ohms or capacitance test, in this unit's own words (2026-12-24: every unit said "pull
 * the disconnect and turn the thermostat off", also the ones with neither).
 */
export function powerOffWords(kit: AnyKit): string {
  const toggles = kit.toggles as readonly { id: string; short: string }[];
  const power = ["disconnect", "power", "serviceSwitch", "breaker"].map((id) => toggles.find((t) => t.id === id)).find(Boolean);
  const off = !power
    ? "Kill the power"
    : power.id === "disconnect" && power.short === "Disconnect"
      ? "Pull the disconnect"
      : power.id === "disconnect"
        ? `Open the ${inSentence(power.short)}`
        : power.id === "power" && power.short === "Power"
          ? "Turn the power switch off"
          : /^\d/.test(power.short)
            ? `Turn ${power.short} off`
            : `Turn the ${inSentence(power.short)} off`;
  if (kit.call.id === power?.id) return off;
  const call = kit.call.short as string;
  const rest = /call|thermostat/i.test(call) ? "turn the thermostat off" : call === "Occupied" ? "set it to unoccupied" : call === "Run" ? "stop it at the controls" : `turn the ${inSentence(call)} off`;
  return rest === "turn the thermostat off" && /^Turn .* off$/.test(off) ? `${off.replace(/ off$/, "")} and the thermostat off` : `${off} and ${rest}`;
}

/** The tool a spot calls for: a terminal keeps ohms or microfarads if that's in hand, else volts. */
export function modeForSpot(kit: AnyKit, spot: Spot, now: string): string {
  if (spot.kind === "terminal") return toolOf(kit, now)?.spot === "terminal" ? now : "volts";
  return kit.tools.find((t: { spot: string }) => t.spot === spot.kind)?.mode ?? now;
}

/** Wires that hang on either of two terminals: what "lift the wires" takes off. */
export function wiresAt(kit: AnyKit, a: NodeId, b: NodeId): string[] {
  return Object.entries(kit.wires as Record<string, { ends: readonly NodeId[] }>)
    .filter(([, w]) => w.ends.some((n) => n === a || n === b))
    .map(([id]) => id);
}

/** The points on the pictures a test talks about: both leads on one picture when one shows both. */
export function pointsOfTest(kit: AnyKit, test: BaseTest & Record<string, unknown>): readonly Point[] {
  const pts = kit.points as readonly Point[];
  if (typeof test.a === "string" && typeof test.b === "string") {
    const at = (node: unknown) => pts.filter((p) => p.spot.kind === "terminal" && p.spot.node === node);
    const b = at(test.b);
    const a = at(test.a).find((p) => b.some((q) => q.view === p.view)) ?? at(test.a)[0];
    return [a, b.find((q) => q.view === a?.view) ?? b[0]].filter((p): p is Point => p !== undefined);
  }
  const found = pts.find((p) => JSON.stringify(kit.testFor(test.tool, p, null)) === JSON.stringify(test));
  return found ? [found] : [];
}

function labelFor(red: Point, black: Point | null): string {
  if (!black) return red.spot.kind === "clamp" ? `${red.label}${/\b(wire|lead)\b/i.test(red.label) ? "" : " wire"}, clamp` : red.spot.kind === "look" ? `Look: ${inSentence(red.label)}` : red.spot.kind === "readout" ? `Read: ${inSentence(red.label)}` : pointName(red);
  return red.group === black.group ? `${red.group}, ${red.label} to ${black.label}` : `${pointName(red)} to ${pointName(black)}`;
}

export function beginBench(kit: AnyKit, fault: BaseFault | null, speed: number, controls: Any = callControls(kit, fault)): BenchRun {
  const parts = fault ? kit.unit.partsFor(fault) : kit.goodParts;
  const r: BenchRun = {
    kit, fault, parts, s: kit.unit.start(parts, controls), controls, hold: false, speed, mode: "volts", red: null, black: null,
    liftWires: false, log: [], scenes: new Map(), sceneSince: 0, sceneNow: "", lastRead: 0, fixed: false, unsafe: 0, nextId: 1,
  };
  // A unit that has been running a while when the tech walks up (kit.walkUp). The customer watched those minutes and
  // told dispatch what it did, so they count as seen, the same way the walkthrough's arrival does.
  for (let i = Math.round((kit.walkUp ?? 0) / TICK); i > 0; i -= 1) advanceBench(r, TICK);
  return r;
}

const sightOf = (r: BenchRun) => r.kit.unit.sight(r.s);
const keyOf = (r: BenchRun) => `${JSON.stringify(r.controls)}/${r.kit.unit.sightKey(sightOf(r))}`;
const timeOf = (r: BenchRun) => r.kit.unit.time(r.s) as number;
export const sceneOfBench = (r: BenchRun): Scene<Any> => ({ ...sightOf(r), age: timeOf(r) - r.sceneSince });

/** Remembers the longest the unit has looked one way. */
function remember(r: BenchRun, scene: Scene<Any>, controls: Any) {
  if (r.fixed || scene.age < 0.6) return;
  const k = `${JSON.stringify(controls)}/${r.kit.unit.sightKey(scene)}`;
  const had = r.scenes.get(k);
  if (!had || had.scene.age < scene.age) r.scenes.set(k, { scene, controls });
}

/** Restarts the stopwatch when the unit, or a control, changed how things look. */
function settle(r: BenchRun) {
  const k = keyOf(r);
  if (k === r.sceneNow) return;
  r.sceneNow = k;
  r.sceneSince = timeOf(r);
}

const ASK: Record<string, string> = {
  terminal: "Leads not placed", flame: "Goes on the flame sensor", clamp: "Clamp one wire", port: "Put the hose on a port", probe: "Put the probe on", look: "Tap a blue square",
};

export function measureBench(r: BenchRun): { readonly value: number | string | null; readonly note: string; readonly danger: boolean; readonly test: BaseTest | null } {
  const kit = r.kit;
  const tool = toolOf(kit, r.mode);
  const test = kit.testFor(r.mode, r.red, r.black);
  if (!test) return { value: null, note: (r.red || r.black) && twoLead(kit, r.mode) ? "One more lead" : (ASK[tool?.spot ?? "terminal"] ?? ""), danger: false, test: null };
  if (tool?.deadOnly && kit.liveAcross(r.s, test)) {
    return { value: null, note: `There is voltage here. Never put ${r.mode === "ohms" ? "an ohmmeter" : "a capacitance meter"} on a live circuit.`, danger: true, test: null };
  }
  return { value: kit.read(r.s, r.parts, test), note: "", danger: false, test };
}

export function screenOfBench(r: BenchRun): BenchScreen {
  const m = measureBench(r);
  return {
    s: r.s, controls: r.controls, hold: r.hold, speed: r.speed, mode: r.mode, red: r.red, black: r.black, liftWires: r.liftWires,
    value: m.value, unit: toolOf(r.kit, r.mode)?.unit ?? "", note: m.note, danger: m.danger, log: r.log, fixed: r.fixed, unsafe: r.unsafe, volts: r.kit.volts(r.s),
  };
}

/** Keeps the evidence: every reading, how long the leads stayed, and what the unit looked like. */
export function recordBench(r: BenchRun, placed: boolean) {
  const kit = r.kit;
  settle(r);
  const scene = sceneOfBench(r);
  remember(r, scene, r.controls);
  const { value, test, danger } = measureBench(r);
  if (danger && placed) r.unsafe += 1;
  if (!test || value === null || !r.red) return;
  const same = kit.unit.same;
  // The player's own newest reading: a crew mate's readings sit in the same log and are never added to.
  const at = r.log.findIndex((e) => !e.from);
  const top = at >= 0 ? r.log[at] : undefined;
  const sameTest = top && JSON.stringify(top.test) === JSON.stringify(test);
  const when = kit.phaseWords(r.s, r.controls);
  if (top && sameTest && JSON.stringify(top.controls) === JSON.stringify(r.controls) && kit.unit.sightKey(top.scene) === kit.unit.sightKey(scene) && scene.age >= (top.span?.to ?? top.scene.age) - 0.01) {
    if (typeof value === "number" && Number.isFinite(value)) {
      const span = top.span ?? beginSpan(scene.age, value, placed);
      const merged = { ...top, value, span: extendSpan(same, test, span, scene.age, value), when };
      r.log = r.log.map((e, i) => (i === at ? merged : e));
    }
    return;
  }
  const entry: LogEntry = {
    id: r.nextId, test, value, controls: r.controls, scene, label: labelFor(r.red, twoLead(kit, r.mode) ? r.black : null), unit: toolOf(kit, r.mode)?.unit ?? "",
    when, span: typeof value === "number" && Number.isFinite(value) ? beginSpan(scene.age, value, placed || r.hold) : undefined,
    quiet: !placed && Boolean(sameTest && top && same(test, top.value, value)),
  };
  r.nextId += 1;
  r.log = [entry, ...r.log].slice(0, 160);
}

/** Runs the unit forward in tenth-second steps, reading the meter as it goes. */
export function advanceBench(r: BenchRun, seconds: number) {
  let left = seconds;
  while (left > 1e-6) {
    const dt = Math.min(TICK, left);
    settle(r);
    const before = sceneOfBench(r);
    r.s = r.kit.unit.step(r.s, r.parts, r.controls, dt);
    left -= dt;
    if (keyOf(r) !== r.sceneNow) remember(r, before, r.controls);
    settle(r);
    // Read by the unit's clock, so nothing slips between two looks at 12x.
    if (timeOf(r) - r.lastRead >= 0.3) {
      r.lastRead = timeOf(r);
      recordBench(r, false);
    }
  }
}

/** Lifts the wires off the two terminals an ohms or capacitance test is on, when the learner asked to. */
export function reliftBench(r: BenchRun) {
  const test = r.kit.testFor(r.mode, r.red, r.black) as (BaseTest & { a?: NodeId; b?: NodeId }) | null;
  const lifted = r.liftWires && test && toolOf(r.kit, r.mode)?.deadOnly && test.a && test.b ? wiresAt(r.kit, test.a, test.b).sort() : [];
  if (lifted.join() !== (r.controls as Controls).lifted.join()) {
    r.controls = r.kit.withLifted(r.controls, lifted);
    // The wires come off a dead circuit, so let the unit settle to it.
    r.s = r.kit.unit.step(r.s, r.parts, r.controls, TICK);
  }
}

/** Puts the leads where a suggested test goes. */
export function placeTestBench(r: BenchRun, test: BaseTest) {
  const pts = pointsOfTest(r.kit, test as BaseTest & Record<string, unknown>);
  r.mode = test.tool;
  r.red = pts[0] ?? null;
  r.black = twoLead(r.kit, test.tool) ? (pts[1] ?? null) : null;
  recordBench(r, true);
}

export function setControlsBench(r: BenchRun, next: Any) {
  r.controls = next;
  recordBench(r, false);
}

/**
 * Takes in readings a crew mate took on the same call (the same unit with the same fault, on their own screen), so the
 * crew shares one notebook and one proof. They come from another browser, so they are not trusted: the whole batch is
 * graded once, and if the unit's own rules can't make sense of it, none of it is kept. Returns whether it was kept.
 */
export function adoptBench(r: BenchRun, entries: readonly SharedEntry[], from: string): boolean {
  if (r.fixed || entries.length === 0) return false;
  const was = { log: r.log, scenes: new Map(r.scenes), nextId: r.nextId };
  try {
    for (const e of entries) {
      const k = `${JSON.stringify(e.controls)}/${r.kit.unit.sightKey(e.scene)}`;
      const had = r.scenes.get(k);
      if (e.scene.age >= 0.6 && (!had || had.scene.age < e.scene.age)) r.scenes.set(k, { scene: e.scene, controls: e.controls });
      const at = r.log.findIndex((x) => x.from === from && x.eid === e.eid);
      const entry: LogEntry = { ...e, id: at >= 0 ? r.log[at].id : r.nextId, from };
      if (at >= 0) r.log = r.log.map((x, i) => (i === at ? entry : x));
      else {
        r.nextId += 1;
        r.log = [entry, ...r.log].slice(0, 160);
      }
    }
    gradeBench(r);
    return true;
  } catch {
    r.log = was.log;
    r.scenes = was.scenes;
    r.nextId = was.nextId;
    return false;
  }
}

export function gradeBench(r: BenchRun) {
  return r.kit.evidence.grade([...r.scenes.values()], [...r.log].reverse(), r.fault);
}

export function adviceBench(r: BenchRun) {
  return r.kit.evidence.adviseNext(gradeBench(r), r.s, sceneOfBench(r), r.controls, r.kit.hintTests);
}

export { settled };
