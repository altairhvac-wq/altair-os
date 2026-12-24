/**
 * Grading by evidence, for any unit in the lab (the furnace's evidence.ts, made general for the air conditioner and
 * whatever comes next).
 *
 * A reading is evidence because other problems would have given a different one. So the lab runs every problem
 * through the same model under the same controls, and asks of each: at a moment when this unit looked the same,
 * would the same test have read the same? If not, that problem is ruled out. A diagnosis is proven when every
 * problem still standing has the same answer, and at least one reading (not the symptoms alone) helped get there.
 *
 * A unit plugs in through `LabUnit`: how it starts and steps, what anyone standing in front of it can see and hear,
 * how a test reads, and which problems it has. Nothing here knows what a furnace or a condenser is.
 *
 * Pure module.
 */

export type Value = number | string;

/** What anyone standing in front of the unit can see and hear, with how long it has looked that way. */
export type Scene<Sight> = Sight & { readonly age: number };

export type Span = {
  readonly from: number;
  readonly to: number;
  readonly min: number;
  readonly max: number;
  readonly last?: number;
  readonly since?: number;
  readonly held?: { readonly value: number; readonly age: number };
};

export type Reading<Test, Controls, Sight> = {
  readonly test: Test;
  readonly value: Value;
  readonly controls: Controls;
  readonly scene: Scene<Sight>;
  /** Leads left in place while the unit ran: MIN/MAX on the meter, and how long. */
  readonly span?: Span;
};

/** A run of the model a technician's controls imply: start with `first` for `seconds`, then switch to `then`. */
export type Scenario<Controls> = { readonly first: Controls; readonly seconds: number; readonly then?: Controls; readonly more?: number; readonly noteFirst: boolean };

export type Problem<Diagnosis> = { readonly id: string; readonly answer: Diagnosis };
/** One problem in one amount (a weak capacitor at 28 uF, or 32): `of` is the problem it belongs to. */
export type Case<P extends Problem<unknown>> = P & { readonly of: P };

export type LabUnit<State, Parts, Controls, Test extends { readonly tool: string }, Sight, Fault extends Problem<Diagnosis>, Diagnosis> = {
  readonly start: (parts: Parts, controls: Controls) => State;
  readonly step: (state: State, parts: Parts, controls: Controls, dt: number) => State;
  readonly time: (state: State) => number;
  readonly sight: (state: State) => Sight;
  readonly sightKey: (sight: Sight) => string;
  /** What changes inside one look: a new mark starts a new moment worth remembering. */
  readonly mark: (state: State, age: number) => string;
  readonly read: (state: State, parts: Parts, test: Test) => Value;
  /** Readings that solve a circuit are slow; a key lets the same state and test be read once. Null: don't cache. */
  readonly readKey: (state: State, test: Test) => string | null;
  readonly same: (test: Test, a: Value, b: Value) => boolean;
  readonly isLook: (test: Test) => boolean;
  readonly controlsKey: (controls: Controls) => string;
  readonly scenarios: (controls: Controls) => readonly Scenario<Controls>[];
  readonly cases: readonly Case<Fault>[];
  readonly partsFor: (fault: Fault | null) => Parts;
  /** It has stopped and won't try again until it is reset (the furnace board's lockout, a tripped protector). */
  readonly lockedOut: (state: State) => boolean;
  /**
   * Tests taken with the power off (ohms with the wires lifted, microfarads), and the controls they need: a unit whose
   * last suspects can only be split on a dead circuit (a weak capacitor, a grounded compressor) lists them. The furnace
   * needs none: everything it hides shows up live.
   */
  readonly deadTests?: readonly Test[];
  /**
   * How the unit looks for comparing a reading with a healthy unit's, when that differs from `sightKey`: a heat pump's
   * iced coil is a symptom a healthy unit never shows, but a reading during a defrost should still be held against a
   * healthy unit's defrost. Without it, sightKey.
   */
  readonly normalKey?: (sight: Sight) => string;
  readonly deadControls?: (controls: Controls, test: Test) => Controls;
  /**
   * Readings that only point at a group of parts (a mini split's blink codes: "an outdoor thermistor"). An abnormal one
   * doesn't count as having shown the failed part, so a walkthrough still ends on a reading of the part itself.
   * Without it, every abnormal reading counts.
   */
  readonly pointsAtGroup?: (test: Test) => boolean;
};

/** Seconds a value has to stay put before it counts. */
export const SETTLE = 1.6;
/** Early moments are told apart to a few seconds. Past 40 seconds, "a long time" is one thing. */
const LONG = 40;
const SURE = 0.8;
const STEP = 0.1;
const sameAge = (a: number, b: number) => (a > LONG && b > LONG) || Math.abs(a - b) <= 2.6;

export function beginSpan(age: number, value: number, placed: boolean): Span {
  const from = { from: age, to: age, last: value, since: age };
  return placed ? { ...from, min: value, max: value, held: { value, age } } : { ...from, min: Infinity, max: -Infinity };
}

export function extendSpan<Test>(same: (t: Test, a: Value, b: Value) => boolean, test: Test, span: Span, age: number, value: number): Span {
  const still = span.last !== undefined && same(test, span.last, value);
  const since = still ? (span.since ?? age) : age;
  const next = { ...span, to: age, last: still ? span.last : value, since };
  if (age - since < SETTLE) return next;
  return { ...next, min: Math.min(span.min, value), max: Math.max(span.max, value), held: { value, age } };
}

export function settled<R extends Reading<unknown, unknown, unknown>>(reading: R): R | null {
  const { span } = reading;
  if (!span || span.last === undefined) return reading;
  if (!span.held) return null;
  return span.to - span.from >= 6 ? reading : { ...reading, value: span.held.value, scene: { ...reading.scene, age: span.held.age } };
}

/** The tolerances a technician uses to call two readings the same. */
export function sameBy(tolerance: (tool: string, size: number) => number) {
  return (test: { readonly tool: string }, a: Value, b: Value): boolean => {
    if (typeof a === "string" || typeof b === "string") return a === b;
    if (a === Infinity || b === Infinity) return a === b;
    return Math.abs(a - b) <= tolerance(test.tool, Math.max(Math.abs(a), Math.abs(b)));
  };
}

export type Grade<Test, Controls, Sight, Fault, Diagnosis> = {
  readonly afterSymptoms: number;
  readonly suspects: readonly Fault[];
  readonly cases: readonly Case<Fault & Problem<Diagnosis>>[];
  readonly steps: readonly { readonly reading: Reading<Test, Controls, Sight>; readonly ruledOut: number; /** The problems this reading ruled out. */ readonly out: readonly Fault[] }[];
  readonly taken: readonly Reading<Test, Controls, Sight>[];
  readonly proven: boolean;
  readonly measured: boolean;
  readonly answers: readonly Diagnosis[];
};

export type Advice<Test> =
  | { readonly kind: "test"; readonly test: Test }
  /** Kill the power (and lift the wires the test needs), then take this test. */
  | { readonly kind: "dead"; readonly test: Test; readonly controls: unknown }
  | { readonly kind: "restart"; readonly test: Test | null }
  | { readonly kind: "watch"; readonly test: Test | null }
  | { readonly kind: "done" };

/** The grading engine for one unit. */
export function evidenceFor<State, Parts, Controls, Test extends { readonly tool: string }, Sight, Fault extends Problem<Diagnosis>, Diagnosis>(
  unit: LabUnit<State, Parts, Controls, Test, Sight, Fault, Diagnosis>,
) {
  type Snap = { readonly s: State; readonly scene: Scene<Sight> };
  type Visit = { readonly samples: Snap[]; end: number };
  type R = Reading<Test, Controls, Sight>;
  type C = Case<Fault>;

  const readCache = new Map<string, Value>();
  const readAgain = (s: State, parts: Parts, test: Test): Value => {
    const k = unit.readKey(s, test);
    if (k === null) return unit.read(s, parts, test);
    const hit = readCache.get(k);
    if (hit !== undefined) return hit;
    const v = unit.read(s, parts, test);
    if (readCache.size > 40000) readCache.clear();
    readCache.set(k, v);
    return v;
  };
  const matches = (a: Sight, b: Sight) => unit.sightKey(a) === unit.sightKey(b);

  const runs = new Map<string, readonly Snap[]>();
  const visitsIn = new WeakMap<readonly Snap[], readonly Visit[]>();

  /** The distinct moments one problem goes through under one set of controls. */
  function moments(fault: Fault | null, controls: Controls): readonly Snap[] {
    const id = `${fault?.id ?? "good"}#${unit.controlsKey(controls)}`;
    const hit = runs.get(id);
    if (hit) return hit;
    const parts = unit.partsFor(fault);
    const out: Snap[] = [];
    const all: Visit[] = [];
    const known = new Set<string>();
    let marks: string[] = [];
    let visit: Visit = { samples: [], end: 0 };
    let last = "";
    let since = 0;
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
    const note = (s: State) => {
      const sight = unit.sight(s);
      const k = unit.sightKey(sight);
      if (k !== last) {
        close();
        last = k;
        since = unit.time(s);
      }
      const age = unit.time(s) - since;
      const mark = unit.mark(s, age);
      visit.end = age;
      if (marks.at(-1) === mark) return;
      marks.push(mark);
      visit.samples.push({ s, scene: { ...sight, age } });
    };
    for (const sc of unit.scenarios(controls)) {
      close();
      last = "";
      let s = unit.start(parts, sc.first);
      if (sc.noteFirst) note(s);
      for (let t = 0; t < sc.seconds; t += STEP) {
        s = unit.step(s, parts, sc.first, STEP);
        if (sc.noteFirst) note(s);
      }
      for (let t = 0; sc.then && t < (sc.more ?? 0); t += STEP) {
        s = unit.step(s, parts, sc.then, STEP);
        note(s);
      }
    }
    close();
    visitsIn.set(out, all);
    if (runs.size > 400) runs.clear();
    runs.set(id, out);
    return out;
  }

  const visits = (fault: Fault | null, controls: Controls) => visitsIn.get(moments(fault, controls)) ?? [];

  type Stretch = { readonly from: number; to: number; min: number; max: number };
  function stretches(visit: Visit, parts: Parts, test: Test): readonly Stretch[] {
    const out: Stretch[] = [];
    let first = 0;
    for (const x of visit.samples) {
      const v = readAgain(x.s, parts, test);
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      const run = out.at(-1);
      if (run) run.to = x.scene.age;
      if (run && unit.same(test, first, v)) {
        run.min = Math.min(run.min, v);
        run.max = Math.max(run.max, v);
      } else {
        out.push({ from: x.scene.age, to: x.scene.age, min: v, max: v });
        first = v;
      }
    }
    const end = out.at(-1);
    if (end) end.to = visit.end;
    return out;
  }

  function fitsSpan(fault: Fault | null, parts: Parts, reading: R, span: Span): boolean {
    const same = (a: number, b: number) => unit.same(reading.test, a, b);
    const from = Math.min(span.from, LONG) - 2.6;
    const to = span.to > LONG ? Infinity : span.to + 2.6;
    return visits(fault, reading.controls)
      .filter((v) => matches(v.samples[0].scene, reading.scene))
      .some((visit) => {
        if (visit.end < Math.min(span.to, LONG) - 1.5) return false;
        const all = stretches(visit, parts, reading.test);
        const reaches = (goal: number) => all.some((x) => x.to >= from && x.from <= to && ((goal >= x.min && goal <= x.max) || same(x.min, goal) || same(x.max, goal)));
        if (!reaches(span.max) || !reaches(span.min)) return false;
        return all.every((x) => {
          const seen = Math.min(x.to, span.to - SURE) - Math.max(x.from, span.from + SURE);
          return seen < SETTLE || ((x.min <= span.max || same(x.min, span.max)) && (x.max >= span.min || same(x.max, span.min)));
        });
      });
  }

  function couldRead(fault: Fault | null, reading: R): boolean {
    const parts = unit.partsFor(fault);
    if (unit.isLook(reading.test)) return unit.read(unit.start(parts, reading.controls), parts, reading.test) === reading.value;
    if (reading.span && reading.span.to - reading.span.from >= 6) return fitsSpan(fault, parts, reading, reading.span);
    return moments(fault, reading.controls).some(
      (m) => matches(m.scene, reading.scene) && sameAge(m.scene.age, reading.scene.age) && unit.same(reading.test, reading.value, readAgain(m.s, parts, reading.test)),
    );
  }

  function couldLook(fault: Fault | null, scene: Scene<Sight>, controls: Controls): boolean {
    return moments(fault, controls).some((m) => matches(m.scene, scene) && m.scene.age >= Math.min(scene.age * 0.85 - 3, 60));
  }

  function isAbnormal(reading: R): boolean {
    const parts = unit.partsFor(null);
    if (unit.isLook(reading.test)) return unit.read(unit.start(parts, reading.controls), parts, reading.test) !== reading.value;
    const all = moments(null, reading.controls);
    if (reading.span && reading.span.to - reading.span.from >= 6 && all.some((m) => matches(m.scene, reading.scene))) return !fitsSpan(null, parts, reading, reading.span);
    const like = unit.normalKey ? (a: Sight, b: Sight) => unit.normalKey?.(a) === unit.normalKey?.(b) : matches;
    const alike = all.filter((m) => like(m.scene, reading.scene));
    let compare = alike.filter((m) => sameAge(m.scene.age, reading.scene.age));
    if (!compare.length && alike.length) {
      const nearest = Math.min(...alike.map((m) => Math.abs(m.scene.age - reading.scene.age)));
      compare = alike.filter((m) => Math.abs(m.scene.age - reading.scene.age) < nearest + 0.6);
    }
    if (!compare.length) compare = [...all];
    return !compare.some((m) => unit.same(reading.test, reading.value, readAgain(m.s, parts, reading.test)));
  }

  type Seen = { readonly scene: Scene<Sight>; readonly controls: Controls };
  function suspectsFromScenes(scenes: readonly Seen[]): readonly C[] {
    const longest = new Map<string, Seen>();
    for (const s of scenes) {
      const k = `${unit.controlsKey(s.controls)}/${unit.sightKey(s.scene)}`;
      const had = longest.get(k);
      if (!had || had.scene.age < s.scene.age) longest.set(k, s);
    }
    const unique = [...longest.values()];
    return unit.cases.filter((f) => unique.every((s) => couldLook(f, s.scene, s.controls)));
  }
  const problemsIn = (cases: readonly C[]): readonly Fault[] => [...new Set(cases.map((c) => c.of))];

  function grade(scenes: readonly Seen[], taken: readonly R[], truth: Fault | null = null): Grade<Test, Controls, Sight, Fault, Diagnosis> {
    let left = suspectsFromScenes(truth ? scenes.filter((s) => couldLook(truth, s.scene, s.controls)) : scenes);
    const firm = taken.map((r) => settled(r)).filter((r): r is R => r !== null);
    const readings = truth ? firm.filter((r) => couldRead(truth, r)) : firm;
    const afterSymptoms = problemsIn(left).length;
    const steps = readings.map((reading) => {
      const next = left.filter((f) => couldRead(f, reading));
      const stay = new Set(problemsIn(next));
      const out = problemsIn(left).filter((f) => !stay.has(f));
      left = next;
      return { reading, ruledOut: out.length, out };
    });
    const answers = [...new Set(left.map((f) => f.answer))];
    const measured = steps.some((s) => s.ruledOut > 0 || isAbnormal(s.reading));
    return { afterSymptoms, suspects: problemsIn(left), cases: left as never, steps, taken, proven: answers.length === 1 && measured, measured, answers };
  }

  /** The test whose possible answers split the remaining suspects most evenly, at a moment like this one. */
  function bestNextTest(suspects: readonly C[], scene: Scene<Sight>, controls: Controls, tests: readonly Test[]): Test | null {
    const total = problemsIn(suspects).length;
    let best: { test: Test; worst: number } | null = null;
    for (const test of tests) {
      const groups: { value: Value; of: Set<Fault> }[] = [];
      for (const fault of suspects) {
        const parts = unit.partsFor(fault);
        const at = moments(fault, controls).filter((m) => matches(m.scene, scene) && sameAge(m.scene.age, scene.age)).at(-1);
        if (!at && !unit.isLook(test)) continue;
        const value = unit.isLook(test) ? unit.read(unit.start(parts, controls), parts, test) : readAgain((at as Snap).s, parts, test);
        const group = groups.find((g) => unit.same(test, g.value, value) || g.value === value);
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

  type G = Grade<Test, Controls, Sight, Fault, Diagnosis>;
  /** A test that would read wrong right now, for whatever is left standing. */
  function failingTest(suspects: readonly C[], scene: Scene<Sight>, controls: Controls, tests: readonly Test[]): Test | null {
    for (const fault of suspects) {
      const at = moments(fault, controls).filter((m) => matches(m.scene, scene) && sameAge(m.scene.age, scene.age)).at(-1);
      if (!at) continue;
      for (const test of tests) if (isAbnormal({ test, value: unit.read(at.s, unit.partsFor(fault), test), controls, scene })) return test;
    }
    return null;
  }
  type Range = { readonly min: number; readonly max: number; readonly from: number; readonly to: number; readonly scene: Scene<Sight> };
  /** The lowest and highest each test settles at in each way the unit looks, for leads left on through a whole try. */
  function ranges(fault: Fault, controls: Controls, test: Test): Map<string, Range> {
    const out = new Map<string, Range>();
    for (const visit of visits(fault, controls)) {
      const firm = stretches(visit, unit.partsFor(fault), test).filter((x) => x.to - x.from >= SETTLE);
      if (!firm.length) continue;
      const { scene } = visit.samples[0];
      const now = { scene, from: visit.samples[0].scene.age, to: visit.end, min: Math.min(...firm.map((x) => x.min)), max: Math.max(...firm.map((x) => x.max)) };
      const had = out.get(unit.sightKey(scene));
      out.set(unit.sightKey(scene), had ? { scene, from: Math.min(had.from, now.from), to: Math.max(had.to, now.to), min: Math.min(had.min, now.min), max: Math.max(had.max, now.max) } : now);
    }
    return out;
  }
  /** The test that tells the most apart when it is left on while the unit tries. */
  function bestWatch(suspects: readonly C[], controls: Controls, tests: readonly Test[]): Test | null {
    const total = problemsIn(suspects).length;
    let best: { test: Test; worst: number } | null = null;
    for (const test of tests) {
      if (unit.isLook(test)) continue;
      const seen = suspects.map((s) => ranges(s, controls, test));
      const apart = (a: (typeof seen)[number], b: (typeof seen)[number]) =>
        [...a].some(([k, x]) => {
          const y = b.get(k);
          return y && x.to > 2.5 && y.to > 2.5 && !(unit.same(test, x.min, y.min) && unit.same(test, x.max, y.max));
        });
      const worst = Math.max(...seen.map((a) => problemsIn(suspects.filter((_, i) => seen[i] === a || !apart(a, seen[i]))).length));
      if (worst < total && (!best || worst < best.worst)) best = { test, worst };
    }
    return best?.test ?? null;
  }
  /** A test that shows the last suspect failing when it is left on through a whole try. */
  function watchItFail(suspects: readonly C[], controls: Controls, tests: readonly Test[]): Test | null {
    for (const fault of suspects)
      for (const test of tests) {
        if (unit.isLook(test)) continue;
        for (const r of ranges(fault, controls, test).values())
          if (r.to - r.from >= 6 && isAbnormal({ test, value: r.max, controls, scene: { ...r.scene, age: r.to }, span: r })) return test;
      }
    return null;
  }
  /** The power-off test that tells the most apart (or, with one answer left, shows it failing). */
  function deadTest(cases: readonly C[], controls: Controls, taken: readonly R[], many: boolean): { test: Test; controls: Controls } | null {
    if (!unit.deadTests || !unit.deadControls) return null;
    const done = new Set(taken.map((r) => JSON.stringify(r.test)));
    const total = problemsIn(cases).length;
    let best: { test: Test; controls: Controls; worst: number } | null = null;
    for (const test of unit.deadTests) {
      if (done.has(JSON.stringify(test))) continue;
      const c2 = unit.deadControls(controls, test);
      const groups: { value: Value; of: Set<Fault> }[] = [];
      for (const fault of cases) {
        const at = moments(fault, c2).at(-1);
        if (!at) continue;
        const value = readAgain(at.s, unit.partsFor(fault), test);
        const group = groups.find((x) => unit.same(test, x.value, value));
        if (group) group.of.add(fault.of);
        else groups.push({ value, of: new Set([fault.of]) });
      }
      if (!many) {
        const only = cases[0];
        const at = only ? moments(only, c2).at(-1) : undefined;
        if (at && isAbnormal({ test, value: readAgain(at.s, unit.partsFor(only), test), controls: c2, scene: at.scene })) return { test, controls: c2 };
        continue;
      }
      if (groups.length < 2) continue;
      const worst = Math.max(...groups.map((x) => x.of.size));
      if (worst >= total) continue;
      if (!best || worst < best.worst) best = { test, controls: c2, worst };
    }
    return best ? { test: best.test, controls: best.controls } : null;
  }

  /** What to do next, from what has been found so far. It never says more than the readings do. */
  function adviseNext(g: G, state: State, scene: Scene<Sight>, controls: Controls, all: readonly Test[]): Advice<Test> {
    if (g.proven) return { kind: "done" };
    const ck = unit.controlsKey(controls);
    const done = new Set(
      g.taken.filter((r) => unit.controlsKey(r.controls) === ck && matches(r.scene, scene) && sameAge(Math.max(r.scene.age, r.span?.to ?? 0), scene.age)).map((r) => JSON.stringify(r.test)),
    );
    const tests = all.filter((t) => !done.has(JSON.stringify(t)));
    const many = g.answers.length > 1;
    const cases = g.cases as unknown as readonly C[];
    const now = many ? bestNextTest(cases, scene, controls, tests) : failingTest(cases, scene, controls, tests);
    if (now) return { kind: "test", test: now };
    // Nothing live tells them apart: some things only show on a dead circuit.
    const dead = deadTest(cases, controls, g.taken, many);
    if (dead) return { kind: "dead", test: dead.test, controls: dead.controls };
    const watched = new Map<string, number>();
    for (const r of g.taken) if (r.span) watched.set(JSON.stringify(r.test), (watched.get(JSON.stringify(r.test)) ?? 0) + r.span.to - r.span.from);
    let test: Test | null = null;
    for (const most of [30, 60, 120, 240, Infinity]) {
      const pool = all.filter((t) => (watched.get(JSON.stringify(t)) ?? 0) <= most);
      test = many ? bestWatch(cases, controls, pool) : watchItFail(cases, controls, pool);
      if (test) break;
    }
    return { kind: unit.lockedOut(state) ? "restart" : "watch", test };
  }

  /**
   * A walkthrough's last step once the answer is proven: a look that shows the bad part, if there is one not yet
   * taken; otherwise, when it was proven only by ruling the rest out, a reading that shows it failing.
   */
  function showFailing(g: G, scene: Scene<Sight>, controls: Controls, all: readonly Test[]): Test | null {
    if (!g.proven) return null;
    const done = new Set(g.taken.map((r) => JSON.stringify(r.test)));
    const fresh = all.filter((t) => !done.has(JSON.stringify(t)));
    const look = failingTest(g.cases, scene, controls, fresh.filter((t) => unit.isLook(t)));
    if (look || g.steps.some((s) => !unit.pointsAtGroup?.(s.reading.test) && isAbnormal(s.reading))) return look;
    return failingTest(g.cases, scene, controls, fresh);
  }

  return { moments, visits, couldRead, couldLook, isAbnormal, suspectsFromScenes, problemsIn, grade, bestNextTest, adviseNext, showFailing, readAgain, matches, sameAge };
}
