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
import { nameAllowed } from "@/shared/lib/hvac-lab/player";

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
  /** A crew's shared unit (below): how many changes have been made to it, and who made the newest. */
  rev: number;
  revBy: string;
  /** The wires each crew mate has lifted, by their id in the room. Alone, there are none. */
  mates: Readonly<Record<string, readonly string[]>>;
  /** This player's own lock on a crew's shared unit: the switches (by toggle id) it holds off. Alone, the lockout panel keeps it. */
  lock: readonly string[];
  /** Each crew mate's lock, by their id in the room. */
  locks: Readonly<Record<string, readonly string[]>>;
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
  /** On a crew's shared unit: who has a lock on each switch (a mate's id in the room; "me" for this player's own). */
  readonly locked: Readonly<Record<string, readonly string[]>>;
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
    rev: 0, revBy: "", mates: {}, lock: [], locks: {},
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

const NO_LOCKS: Readonly<Record<string, readonly string[]>> = {};
/** Who has a lock on each switch of a crew's shared unit: a mate's id in the room, or "me". */
export function lockedOf(r: BenchRun): Readonly<Record<string, readonly string[]>> {
  if (r.lock.length === 0 && Object.keys(r.locks).length === 0) return NO_LOCKS;
  const out: Record<string, string[]> = {};
  for (const id of r.lock) (out[id] ??= []).push("me");
  for (const [mate, ids] of Object.entries(r.locks)) for (const id of ids) (out[id] ??= []).push(mate);
  return out;
}

/**
 * A lock holds its switch off: any locked switch that is on is put back off. Returns the ones it held, so the player
 * who tried can be told whose lock it is. (One lock for each person: it stays off until every lock is off.)
 */
export function holdLocks(r: BenchRun): string[] {
  const held: string[] = [];
  for (const id of Object.keys(lockedOf(r))) {
    const t = (r.kit.toggles as readonly { id: string; on: (c: Any) => boolean; set: (c: Any, on: boolean) => Any }[]).find((x) => x.id === id);
    if (t && t.on(r.controls)) {
      r.controls = t.set(r.controls, false);
      held.push(id);
    }
  }
  return held;
}

export function screenOfBench(r: BenchRun): BenchScreen {
  const m = measureBench(r);
  return {
    s: r.s, controls: r.controls, hold: r.hold, speed: r.speed, mode: r.mode, red: r.red, black: r.black, liftWires: r.liftWires,
    value: m.value, unit: toolOf(r.kit, r.mode)?.unit ?? "", note: m.note, danger: m.danger, log: r.log, fixed: r.fixed, unsafe: r.unsafe, volts: r.kit.volts(r.s),
    locked: lockedOf(r),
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

/** The wires this player has off: the ones on the two terminals an ohms or capacitance test is on, when they asked to. */
function ownLifted(r: BenchRun): string[] {
  const test = r.kit.testFor(r.mode, r.red, r.black) as (BaseTest & { a?: NodeId; b?: NodeId }) | null;
  return r.liftWires && test && toolOf(r.kit, r.mode)?.deadOnly && test.a && test.b ? wiresAt(r.kit, test.a, test.b).sort() : [];
}

/** Lifts the wires this player asked to, and keeps off the ones a crew mate has lifted (it is one unit). */
export function reliftBench(r: BenchRun) {
  const lifted = [...new Set([...ownLifted(r), ...Object.values(r.mates).flat()])].sort();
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

// ------------------------------------------------------------------ one unit, shared by a crew
/**
 * A crew in a room works on one unit (owner 2026-12-26: "when one player pulls a disconnect or flips a breaker, the
 * other sees it happen"). Each player keeps their own meter and leads; what crosses is the unit itself: its state, its
 * controls, whether it is paused, its speed, how long it has looked this way, the wires each player has lifted, and
 * the lock each player has hung on it (a lock holds its switch off for the whole crew until every lock is off).
 *
 * `rev` counts the changes made to the unit and `by` is who made the newest. A browser takes a unit that is newer
 * than its own (a higher rev; at the same rev, the higher `by`), or the same one further along in time. That settles two
 * changes made at the same moment the same way everywhere, and lets a browser that fell behind catch up.
 */
export type SharedUnit = {
  readonly rev: number;
  readonly by: string;
  readonly s: Any;
  readonly controls: Any;
  readonly since: number;
  readonly hold: boolean;
  readonly speed: number;
  readonly lift: Readonly<Record<string, readonly string[]>>;
  /** Each player's lock: the switches (by toggle id) it holds off. */
  readonly locks: Readonly<Record<string, readonly string[]>>;
};
export const SHARED_SPEEDS: readonly number[] = [1, 4, 12, 60];
/** How far apart two browsers' units may run before the one behind is brought up, in the unit's own seconds. */
export const sharedSlack = (speed: number) => Math.max(0.6, 0.4 * speed);

export function shareUnit(r: BenchRun, me: string): SharedUnit {
  settle(r);
  return { rev: r.rev, by: r.revBy, s: r.s, controls: r.controls, since: r.sceneSince, hold: r.hold, speed: r.speed, lift: { ...r.mates, [me]: ownLifted(r) }, locks: allLocks(r, me) };
}
/** Every lock on the unit by who hung it, this player's included. */
const allLocks = (r: BenchRun, me: string): Readonly<Record<string, readonly string[]>> => (r.lock.length ? { ...r.locks, [me]: r.lock } : r.locks);
export const clockOfBench = (r: BenchRun) => ({ rev: r.rev, by: r.revBy, time: timeOf(r), speed: r.speed, hold: r.hold, fixed: r.fixed });

/** What a crew mate did to the unit, for the line the rest of the crew sees. */
export type UnitChange =
  | { readonly kind: "toggle"; readonly id: string; readonly on: boolean; readonly label: string }
  | { readonly kind: "lift"; readonly on: boolean }
  | { readonly kind: "setting" }
  | { readonly kind: "hold"; readonly on: boolean }
  | { readonly kind: "speed"; readonly speed: number }
  /** A player hung their lock (`ids`: the switches it holds off), or took it off. */
  | { readonly kind: "lock"; readonly on: boolean; readonly who: string; readonly ids: readonly string[] };
type UnitFace = { readonly controls: Any; readonly hold: boolean; readonly speed: number; readonly locks?: Readonly<Record<string, readonly string[]>> };
export function unitChanges(kit: AnyKit, before: UnitFace, after: UnitFace): UnitChange[] {
  const out: UnitChange[] = [];
  for (const t of kit.toggles as readonly { id: string; on: (c: Any) => boolean; label: (c: Any) => string }[]) {
    const on = t.on(after.controls);
    if (on !== t.on(before.controls)) out.push({ kind: "toggle", id: t.id, on, label: t.label(after.controls) });
  }
  const lifted = (c: Any) => (c as Controls).lifted.length;
  if (lifted(after.controls) !== lifted(before.controls)) out.push({ kind: "lift", on: lifted(after.controls) > lifted(before.controls) });
  // Something else on the unit (a setpoint on its service tool).
  if (out.length === 0 && JSON.stringify(kit.withLifted(before.controls, [])) !== JSON.stringify(kit.withLifted(after.controls, []))) out.push({ kind: "setting" });
  if (after.hold !== before.hold) out.push({ kind: "hold", on: after.hold });
  if (after.speed !== before.speed) out.push({ kind: "speed", speed: after.speed });
  // A lock last: it is the line a player most needs to see, and the newest line is the one shown over the bench.
  for (const who of new Set([...Object.keys(before.locks ?? {}), ...Object.keys(after.locks ?? {})])) {
    const was = before.locks?.[who] ?? [];
    const now = after.locks?.[who] ?? [];
    if ((was.length > 0) !== (now.length > 0)) out.push({ kind: "lock", on: now.length > 0, who, ids: now.length ? now : was });
  }
  return out;
}

const none = (v: unknown): v is null | undefined => v === null || v === undefined;
/**
 * A word inside a unit that came from another browser. Some of a unit's words reach the screen as they are (a fault
 * code on a display, an alarm), and nobody may put their own words on another player's screen (the Lab is used in
 * classrooms). Every word a unit really holds is one short code ("lockout", "E10", "FANFAIL"), so that is all that is
 * let through: letters and digits only, no spaces, 24 at most, and past the same filter as a call sign.
 */
export const sharedWordOk = (word: string): boolean => word.length <= 24 && /^[A-Za-z0-9]*$/.test(word) && nameAllowed(word);

/** The words each of a unit's controls can be set to (a mode: "heat", "cool"): from its own calls and its own switches. */
const controlWordsOf = new WeakMap<object, Map<string, Set<string>>>();
function controlWords(kit: AnyKit): Map<string, Set<string>> {
  const had = controlWordsOf.get(kit);
  if (had) return had;
  const words = new Map<string, Set<string>>();
  const add = (c: Any) => {
    for (const [k, v] of Object.entries(c as Record<string, unknown>)) if (typeof v === "string") words.set(k, (words.get(k) ?? new Set<string>()).add(v));
  };
  for (const base of [kit.controls, ...(kit.faults as readonly BaseFault[]).map((f) => callControls(kit, f))]) {
    add(base);
    for (const t of kit.toggles as readonly { set: (c: Any, on: boolean) => Any }[]) {
      add(t.set(base, true));
      add(t.set(base, false));
    }
  }
  controlWordsOf.set(kit, words);
  return words;
}

/**
 * Plain data only, of a sane size, and the same kind of thing as what this bench holds wherever both hold something:
 * a list where this bench has a list, a thing with fields where it has one, a plain value where it has a plain value
 * (a unit keeps some values as a number at one moment and a word at another: a status, a light). Its words are short
 * codes only (sharedWordOk).
 * (A unit from another browser is not trusted: this, then a trial run, before any of it is used.)
 */
function fits(mine: unknown, theirs: unknown, budget: { left: number }): boolean {
  budget.left -= 1;
  if (budget.left < 0) return false;
  if (none(theirs)) return true;
  if (typeof theirs === "number" || typeof theirs === "boolean") return none(mine) || typeof mine !== "object";
  if (typeof theirs === "string") return sharedWordOk(theirs) && (none(mine) || typeof mine !== "object");
  if (typeof theirs !== "object") return false;
  if (Array.isArray(theirs)) {
    if (!(none(mine) || Array.isArray(mine)) || theirs.length > 2000) return false;
    const like: unknown = Array.isArray(mine) ? mine[0] : undefined;
    return theirs.every((x) => fits(like, x, budget));
  }
  if (!none(mine) && (typeof mine !== "object" || Array.isArray(mine))) return false;
  const m = (mine ?? {}) as Record<string, unknown>;
  // (A field this bench doesn't have is named like a field: a short code too.)
  return Object.entries(theirs as Record<string, unknown>).every(([k, v]) => k !== "__proto__" && k !== "constructor" && k !== "prototype" && (k in m || (k.length <= 40 && /^[A-Za-z0-9_]+$/.test(k))) && fits(m[k], v, budget));
}

/**
 * Takes the crew's unit as another browser has it, when it is newer than this one or further along. Null: it wasn't
 * taken (older, the same, not well made, or this bench couldn't run from it). `again` says this player's own lifted
 * wires weren't in it, so the unit changed once more here and has to be sent on.
 */
export function adoptUnit(r: BenchRun, u: SharedUnit, me: string): { readonly changes: readonly UnitChange[]; readonly newer: boolean; readonly again: boolean } | null {
  if (r.fixed) return null;
  const kit = r.kit;
  const lift = Object.entries(u.lift ?? {});
  const locks = Object.entries(u.locks ?? {});
  let newer = false;
  try {
    if (!Number.isInteger(u.rev) || u.rev < 0 || typeof u.by !== "string" || typeof u.hold !== "boolean" || !SHARED_SPEEDS.includes(u.speed) || !Number.isFinite(u.since)) return null;
    if (none(u.s) || typeof u.s !== "object" || Array.isArray(u.s) || !fits(r.s, u.s, { left: 20000 })) return null;
    if (none(u.controls) || typeof u.controls !== "object" || Object.keys(u.controls).sort().join() !== Object.keys(r.controls).sort().join() || !fits(r.controls, u.controls, { left: 2000 })) return null;
    for (const k of Object.keys(r.controls)) if (typeof u.controls[k] !== typeof r.controls[k] || Array.isArray(u.controls[k]) !== Array.isArray(r.controls[k])) return null;
    // A control that is a word (a mode) is set to one this unit has, never to anything else.
    const words = controlWords(kit);
    for (const [k, v] of Object.entries(u.controls as Record<string, unknown>)) if (typeof v === "string" && v !== r.controls[k] && !words.get(k)?.has(v)) return null;
    const wire = (w: unknown) => typeof w === "string" && Object.prototype.hasOwnProperty.call(kit.wires, w);
    if (!Array.isArray(u.controls.lifted) || !u.controls.lifted.every(wire)) return null;
    if (lift.length > 8 || !lift.every(([id, ws]) => /^[a-z0-9]{10}$/.test(id) && Array.isArray(ws) && ws.every(wire))) return null;
    // A lock is on switches this unit has, and nothing else.
    const switches = (kit.toggles as readonly { id: string }[]).map((t) => t.id);
    if (locks.length > 8 || !locks.every(([id, ids]) => /^[a-z0-9]{10}$/.test(id) && Array.isArray(ids) && ids.length <= switches.length && ids.every((x) => typeof x === "string" && switches.includes(x)))) return null;
    // Would this bench run from there? Everything the screen asks of a unit, tried before anything is kept.
    const time = kit.unit.time(u.s) as number;
    const next = kit.unit.step(u.s, r.parts, u.controls, TICK);
    if (!Number.isFinite(time) || time < 0 || !Number.isFinite(kit.unit.time(next) as number)) return null;
    newer = u.rev > r.rev || (u.rev === r.rev && u.by > r.revBy);
    const ahead = u.rev === r.rev && u.by === r.revBy && time > timeOf(r) + sharedSlack(r.speed) / 2;
    if (!newer && !ahead) return null;
    kit.unit.sightKey(kit.unit.sight(u.s));
    kit.unit.lockedOut(u.s);
    kit.volts(u.s);
    kit.phaseWords(u.s, u.controls);
    kit.signs(u.s, true);
    kit.powered(u.controls);
    kit.working(u.s);
    for (const t of kit.toggles as readonly { label: (c: Any) => string; on: (c: Any) => boolean }[]) if (typeof t.label(u.controls) !== "string" || typeof t.on(u.controls) !== "boolean") return null;
    measureBench({ ...r, s: u.s, controls: u.controls });
  } catch {
    return null;
  }
  const before: UnitFace = { controls: r.controls, hold: r.hold, speed: r.speed, locks: allLocks(r, me) };
  // How this bench looked, and for how long, before the mate's unit took its place (see sceneSince below).
  const lookBefore = r.sceneNow;
  const ageBefore = timeOf(r) - r.sceneSince;
  // Power came back on (anything but the call): the wires go back on, the same as when this player does it.
  const turnedOn = (kit.toggles as readonly { id: string; on: (c: Any) => boolean }[]).some((t) => t.id !== "call" && t.on(u.controls) && !t.on(before.controls));
  r.s = u.s;
  r.controls = u.controls;
  r.hold = u.hold;
  r.speed = u.speed;
  r.rev = u.rev;
  r.revBy = u.by;
  r.mates = Object.fromEntries(lift.filter(([id]) => id !== me).map(([id, ws]) => [id, [...ws].sort()]));
  r.locks = Object.fromEntries(locks.filter(([id, ids]) => id !== me && ids.length > 0).map(([id, ids]) => [id, [...ids].sort()]));
  // This player's own lock is theirs to say: if the unit that arrived didn't have it (two changes crossed), it is still
  // on, and it still holds its switch off.
  const theirsOfMine = [...(u.locks?.[me] ?? [])].sort().join();
  const mineHeld = r.lock.length > 0 && (r.kit.toggles as readonly { id: string; on: (c: Any) => boolean; set: (c: Any, on: boolean) => Any }[]).some((t) => r.lock.includes(t.id) && t.on(r.controls));
  if (mineHeld) for (const t of r.kit.toggles as readonly { id: string; on: (c: Any) => boolean; set: (c: Any, on: boolean) => Any }[]) if (r.lock.includes(t.id) && t.on(r.controls)) r.controls = t.set(r.controls, false);
  const lockAgain = mineHeld || theirsOfMine !== [...r.lock].sort().join();
  r.lastRead = Math.min(r.lastRead, timeOf(r));
  if (turnedOn) r.liftWires = false;
  const had = (r.controls as Controls).lifted.join();
  reliftBench(r);
  const again = (r.controls as Controls).lifted.join() !== had || lockAgain;
  // The stopwatch for "how long has it looked this way". It is read once this bench's own lifted wires are back on the
  // unit that arrived, because a mate's copy can be a moment behind on them.
  r.sceneNow = keyOf(r);
  const since = Math.min(Math.max(0, u.since), timeOf(r));
  // The same look as a moment ago: this bench has watched it at least as long as it had, so the stopwatch never runs
  // backwards. Without this, every unit that arrived cut a reading being held into pieces too short to count, and a
  // call could not be proven in a room (found while filming, 2026-12-27: "Right. Now prove it." with the proof on screen).
  r.sceneSince = r.sceneNow === lookBefore ? Math.min(since, Math.max(0, timeOf(r) - ageBefore)) : since;
  recordBench(r, false);
  return { changes: unitChanges(kit, before, { controls: u.controls, hold: u.hold, speed: u.speed, locks: u.locks ?? {} }), newer, again };
}

export function gradeBench(r: BenchRun) {
  return r.kit.evidence.grade([...r.scenes.values()], [...r.log].reverse(), r.fault);
}

export function adviceBench(r: BenchRun) {
  return r.kit.evidence.adviseNext(gradeBench(r), r.s, sceneOfBench(r), r.controls, r.kit.hintTests);
}

export { settled };
