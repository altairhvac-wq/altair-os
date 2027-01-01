"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatValue } from "./formatValue";
import {
  type BenchRun, type BenchScreen, type LogEntry, type SharedEntry, type SharedUnit, type UnitChange, TICK, adoptBench, adoptUnit, advanceBench, beginBench, clockOfBench, gradeBench, holdLocks, lockedOf, modeForSpot, pointsOfTest, recordBench, reliftBench, sceneOfBench, screenOfBench, shareUnit, powerOffWords,
} from "@/shared/lib/hvac-lab/engine/bench";
import { type AnyKit, type BaseFault, type BaseTest, callControls, type Hand, inSentence, type Point, pressSpot } from "@/shared/lib/hvac-lab/kit";

export type { LogEntry };
export type Screen = BenchScreen;
export type MeterMode = string;
/** A suggestion, the points on the pictures it talks about, and its test (so the bench can put the right tool in hand). */
export type Hint = { readonly text: string; readonly points: readonly Point[]; readonly test: BaseTest | null; /** Nothing given away (it is already proven, or there is nothing to test yet): it costs no points. */ readonly free: boolean };
export { pointName } from "@/shared/lib/hvac-lab/kit";

/**
 * The bench in React: the running unit, stepped in real seconds times the chosen speed, the screen refreshed about
 * eight times a second. Everything unit-specific comes from the kit.
 */
export function useBench(kit: AnyKit, initial: BaseFault | null, initialSpeed = 4) {
  const run = useRef<BenchRun>(null as unknown as BenchRun);
  if (run.current === null) run.current = beginBench(kit, initial, initialSpeed);

  const record = useCallback((placed: boolean) => recordBench(run.current, placed), []);
  const [screen, setScreen] = useState<Screen>(() => screenOfBench(beginBench(kit, initial, initialSpeed)));
  const refresh = useCallback(() => setScreen(screenOfBench(run.current)), []);
  const advance = useCallback((seconds: number) => advanceBench(run.current, seconds), []);

  const paused = useRef(false);
  // A crew's shared unit (LabCrew.tsx): who this player is in the room, and who to tell when they change the unit.
  const shared = useRef<{ readonly me: string; readonly changed: (u: SharedUnit) => void; /** A lock stopped a switch: which switches, and who holds a lock on them. */ readonly held?: (ids: readonly string[], by: readonly string[]) => void } | null>(null);
  // This player's newest switch flip, kept a moment: if a mate's change made at the same instant wins, it is done again.
  const lastOwn = useRef<{ readonly rev: number; readonly at: number; readonly redo: (r: BenchRun) => void } | null>(null);
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let drawn = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const r = run.current;
      if (!r.hold && !paused.current) advance(dt * r.speed);
      if (now - drawn > 120) {
        drawn = now;
        refresh();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [advance, record, refresh]);

  const actions = useMemo(() => {
    const pointById = new Map((kit.points as readonly Point[]).map((p) => [p.id, p] as const));
    const two = (mode: string) => Boolean(kit.tools.find((t: { mode: string }) => t.mode === mode)?.twoLead);
    /** The unit as the crew shares it: its controls, whether it is paused, its speed. */
    const face = (r: BenchRun) => `${JSON.stringify(r.controls)}|${r.hold}|${r.speed}|${r.lock.join()}|${JSON.stringify(r.locks)}`;
    /** This player changed the shared unit: it counts as one more change, theirs, and the crew is told. */
    const tell = (r: BenchRun, redo: ((r: BenchRun) => void) | null) => {
      const sh = shared.current;
      if (!sh || r.fixed) return;
      r.rev += 1;
      r.revBy = sh.me;
      lastOwn.current = redo ? { rev: r.rev, at: Date.now(), redo } : null;
      // (The unit as it is right now: a change made just before the repair still reaches the crew.)
      sh.changed(shareUnit(r, sh.me));
    };
    /** `again`: doing it twice changes nothing more (a switch set on or off), so it can be redone after a mate's change. */
    const change = (fn: (r: BenchRun) => void, placed = false, again = false) => {
      const was = shared.current ? face(run.current) : "";
      fn(run.current);
      // A lock holds its switch off, whoever tries it and however (the tray, the picture, a reset).
      if (shared.current && !run.current.fixed) {
        const by = lockedOf(run.current);
        const held = holdLocks(run.current);
        if (held.length) shared.current.held?.(held, [...new Set(held.flatMap((id) => by[id] ?? []))]);
      }
      record(placed);
      refresh();
      if (shared.current && face(run.current) !== was) tell(run.current, again ? fn : null);
    };
    const toggle = (id: string) => kit.toggles.find((t: { id: string }) => t.id === id);
    return {
      load: (fault: BaseFault | null, speed?: number) => {
        run.current = beginBench(kit, fault, speed ?? run.current.speed);
        refresh();
      },
      /** One click or tap on a point. Moving to a tool with one lead, or back from one, starts with both leads off. */
      pick: (id: string, hand: Hand) =>
        change((r) => {
          const p = pointById.get(id);
          if (!p) return;
          const mode = modeForSpot(kit, p.spot, r.mode);
          if (!two(mode)) {
            r.red = r.mode === mode && r.red?.id === p.id ? null : p;
            r.black = null;
          } else {
            const had = two(r.mode) ? { red: r.red, black: r.black } : { red: null, black: null };
            const now = pressSpot(had, p, hand);
            r.red = now.red;
            r.black = now.black;
          }
          r.mode = mode;
          reliftBench(r);
        }, true),
      /** Puts one lead on a point, or back in its holster. */
      putLead: (lead: "red" | "black", id: string | null) =>
        change((r) => {
          const p = id ? pointById.get(id) : null;
          if (!p) {
            r[lead] = null;
            reliftBench(r);
            return;
          }
          const mode = modeForSpot(kit, p.spot, r.mode);
          if (!two(mode) || !two(r.mode)) {
            r.red = null;
            r.black = null;
          }
          r.mode = mode;
          if (two(mode)) {
            const other = lead === "red" ? "black" : "red";
            if (r[other]?.id === p.id) r[other] = null;
            r[lead] = p;
          } else r.red = p;
          reliftBench(r);
        }, true),
      placeTest: (test: BaseTest) =>
        change((r) => {
          const pts = pointsOfTest(kit, test as BaseTest & Record<string, unknown>);
          r.mode = test.tool;
          r.red = pts[0] ?? null;
          r.black = two(test.tool) ? (pts[1] ?? null) : null;
        }, true),
      setMode: (mode: string) =>
        change((r) => {
          if (!(two(mode) && two(r.mode)) && mode !== r.mode) {
            r.red = null;
            r.black = null;
          }
          r.mode = mode;
          // A one-place tool with only one place to go (the furnace's flame signal) goes straight there.
          const spot = kit.tools.find((t: { mode: string }) => t.mode === mode)?.spot;
          const only = spot && spot !== "terminal" ? (kit.points as readonly Point[]).filter((p) => p.spot.kind === spot) : [];
          if (only.length === 1) r.red = only[0];
          reliftBench(r);
        }, true),
      clearLeads: () => change((r) => { r.red = null; r.black = null; reliftBench(r); }),
      setLift: (on: boolean) => change((r) => { r.liftWires = on; reliftBench(r); }, true),
      /** A switch on the tray, by its id (the furnace's "power" and "call"; the AC's "breaker", "disconnect", "call"). */
      setToggle: (id: string, on: boolean) =>
        change((r) => {
          const t = toggle(id);
          if (!t) return;
          if (on && id !== "call") r.liftWires = false;
          r.controls = t.set(r.controls, on);
        }, false, true),
      setPower: (on: boolean) =>
        change((r) => {
          const t = toggle("power") ?? toggle("disconnect");
          if (!t) return;
          if (on) r.liftWires = false;
          r.controls = t.set(r.controls, on);
        }, false, true),
      setCall: (on: boolean) => change((r) => { r.controls = kit.call.set(r.controls, on); }, false, true),
      /** Sets every control at once (a walkthrough's power-off test, or power back on after it). */
      setControls: (controls: unknown) => change((r) => { r.controls = controls; }),
      setHold: (on: boolean) => change((r) => { r.hold = on; }, false, true),
      setSpeed: (speed: number) => change((r) => { r.speed = speed; }, false, true),
      pause: (on: boolean) => { paused.current = on; },
      /**
       * A crew shares this unit: `changed` gets it each time this player changes it (LabCrew.tsx sends it on).
       * Null: the unit is this player's own again.
       */
      share: (me: string | null, changed?: (u: SharedUnit) => void, held?: (ids: readonly string[], by: readonly string[]) => void) => {
        shared.current = me && changed ? { me, changed, held } : null;
        lastOwn.current = null;
      },
      /**
       * This player's lock on the crew's unit: the switches it holds off (it turns them off, the way a lock only goes on
       * in OFF). An empty list takes it off. On a unit that isn't shared it does nothing: the lockout panel keeps the lock.
       */
      setLock: (ids: readonly string[]) =>
        change((r) => {
          if (!shared.current) return;
          r.lock = [...ids].sort();
        }, false, true),
      /** Who is in the room now: a lock whose owner has left comes off (nobody is there to take it off). */
      crewIs: (ids: readonly string[]) =>
        change((r) => {
          if (!shared.current || Object.keys(r.locks).every((id) => ids.includes(id))) return;
          r.locks = Object.fromEntries(Object.entries(r.locks).filter(([id]) => ids.includes(id)));
        }),
      /** The unit as this player has it, to send to the crew. Null: not shared, or already repaired here. */
      unit: (): SharedUnit | null => (shared.current && !run.current.fixed ? shareUnit(run.current, shared.current.me) : null),
      /** Where this player's unit is: its change count, its own clock, and whether this player is looking away (a sheet is open). */
      clock: () => ({ ...clockOfBench(run.current), paused: paused.current }),
      /**
       * Takes the crew's unit as a mate sent it, if it is newer or further along. Returns what changed, for the line
       * the player sees; null if it wasn't taken.
       */
      adoptUnit: (u: SharedUnit): { readonly changes: readonly UnitChange[]; readonly newer: boolean } | null => {
        const sh = shared.current;
        if (!sh) return null;
        const mine = lastOwn.current;
        const got = adoptUnit(run.current, u, sh.me);
        if (!got) return null;
        const r = run.current;
        // A mate's change made at the same moment as this player's won: this player's switch is flipped again on top of it.
        const redo = got.newer && mine && mine.rev === u.rev && Date.now() - mine.at < 2500 ? mine.redo : null;
        lastOwn.current = null;
        const was = face(r);
        if (redo) {
          redo(r);
          record(false);
        }
        if (got.again || face(r) !== was) tell(r, null);
        refresh();
        return got;
      },
      /** Takes in a crew mate's readings on the same call. False: they made no sense to this unit, and none were kept. */
      adopt: (entries: readonly SharedEntry[], from: string) => {
        const kept = adoptBench(run.current, entries, from);
        if (kept) refresh();
        return kept;
      },
      /** Runs exactly this many tenth-second steps, the way the walkthrough planned them (walkthrough.ts). */
      ticks: (n: number) => {
        for (let i = 0; i < n; i += 1) advanceBench(run.current, TICK);
        refresh();
      },
      repair: () =>
        change((r) => {
          const speed = r.speed;
          const log = r.log;
          // The repaired unit runs on the same day as the call.
          run.current = { ...beginBench(kit, null, speed, callControls(kit, r.fault)), fault: r.fault, parts: kit.goodParts, fixed: true, log };
        }),
      /** Runs the unit to one point of its cycle and stops there (the furnace's tour). */
      goTo: (phase: string, seconds: number, call: boolean) =>
        change((r) => {
          r.controls = kit.call.set({ ...(callControls(kit, r.fault) as object), lifted: [] }, call);
          r.s = kit.unit.start(r.parts, r.controls);
          for (let i = 0; i < 6000; i += 1) {
            if (r.s.phase === phase && r.s.phaseTime >= seconds) break;
            r.s = kit.unit.step(r.s, r.parts, r.controls, TICK);
          }
          r.hold = true;
        }),
    };
  }, [kit, record, refresh]);

  const grade = useCallback(() => gradeBench(run.current), []);
  const hint = useCallback((): Hint => {
    const r = run.current;
    const g = gradeBench(r);
    const advice = kit.evidence.adviseNext(g, r.s, sceneOfBench(r), r.controls, kit.hintTests);
    // Narrowed to one, but not yet seen failing: confirm it on the part itself before calling it (QA 2026-12-24: on the
    // loaded-filters call the screen alone was "enough", and the learner never measured across the filters).
    const confirm = advice.kind === "done" ? (kit.evidence.showFailing(g, sceneOfBench(r), r.controls, kit.hintTests) as BaseTest | null) : null;
    const test = advice.kind === "done" ? confirm : (advice.test as BaseTest | null);
    const points = test ? pointsOfTest(kit, test as BaseTest & Record<string, unknown>) : [];
    const name = test ? kit.describeTest(test) : "";
    // What restarts it: the unit's own restart (a reset button is pressed, a switch is cycled), not always the call.
    const again = kit.restartToggle(r.s);
    const restart = again.id === "reset" ? `press ${again.short}` : `turn ${/^\d/.test(again.short) ? "" : "the "}${inSentence(again.short)} off and back on`;
    // Proven already: show them the reading that did it, so they can see they've solved it (owner 2027-01-01).
    const proof = (grade: typeof g) => {
      const steps = grade.steps.filter((x) => x.ruledOut > 0);
      const step = [...steps].reverse().find((x) => kit.evidence.isAbnormal(x.reading as never)) ?? steps.at(-1);
      if (!step) return "What you\u2019ve seen leaves one cause. Tap \u201cI found it\u201d and name the part that would do that.";
      const e = step.reading as LogEntry;
      const value = e.value as number | string | null;
      const read = typeof value === "string" ? value.replace(/\.\s*$/, "") : `${formatValue(e.test.tool, value)}${value === Infinity ? "" : ` ${e.unit}`}`;
      const why = kit.evidence.isAbnormal(step.reading as never) ? "That isn\u2019t what a good unit reads" : "Put that with your other readings";
      return `You already have it. Look at ${e.label}: you got ${read}. ${why}, and only one cause still fits. Tap \u201cI found it\u201d and pick the part that would do that.`;
    };
    const say = (): Omit<Hint, "test" | "free"> => {
      switch (advice.kind) {
        case "test":
          return { text: `${name}.`, points };
        case "restart":
          return {
            points,
            text: test
              ? `${name}. Put it on first, then ${restart} and watch while the ${kit.noun} tries.`
              : `${kit.id === "furnace" ? "The board quit trying" : "It stopped trying"}. ${restart[0].toUpperCase()}${restart.slice(1)}, then test while it tries again.`,
          };
        case "watch":
          return {
            points,
            text: test
              ? `${name}. Leave it on and watch while the ${kit.noun} runs.`
              : "Nothing you can measure right now would narrow it down. Let it run to its next step, then ask again.",
          };
        case "dead":
          return { points, text: `${powerOffWords(kit)}${test?.tool === "ohms" ? ", lift the wires off the part" : ""}, then: ${name}.` };
        case "done":
          return confirm
            ? { text: `It points to one thing now. Before you call it, see it for yourself: ${name}.`, points }
            : { text: proof(g), points };
      }
    };
    return { ...say(), test, free: advice.kind === "done" || !test };
  }, [kit]);

  /** Works out the other problems a little at a time, so the first grade is instant. */
  useEffect(() => {
    let stop = false;
    let i = 0;
    const next = () => {
      if (stop || i > kit.cases.length) return;
      kit.evidence.moments(i === 0 ? null : kit.cases[i - 1], callControls(kit, initial));
      i += 1;
      window.setTimeout(next, 30);
    };
    const start = window.setTimeout(next, 1200);
    return () => {
      stop = true;
      window.clearTimeout(start);
    };
  }, [initial, kit]);

  const faultNow = useCallback(() => run.current.fault, []);
  return { screen, actions, grade, hint, faultNow };
}
