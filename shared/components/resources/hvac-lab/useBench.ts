"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type NodeId } from "@/shared/lib/hvac-lab/circuit";
import { type Grade, type Test, adviseNext, gradeEvidence, moments } from "@/shared/lib/hvac-lab/evidence";
import { type Fault, CASES } from "@/shared/lib/hvac-lab/faults";
import { TICK } from "@/shared/lib/hvac-lab/walkthrough";
import { GOOD_PARTS, startFurnace, stepFurnace } from "@/shared/lib/hvac-lab/furnace";
import { type Hand, HINT_TESTS, pointById, POINTS, pressSpot } from "@/shared/lib/hvac-lab/points";
import {
  type Hint, type MeterMode, type Run, advanceRun, begin, describeTest, fresh, modeFor, pointsOf, recordRun, sceneOfRun, screenOf, testFor, wiresAt, type Screen,
} from "@/shared/lib/hvac-lab/run";

export type { Hint, LogEntry, MeterMode, Screen } from "@/shared/lib/hvac-lab/run";
export { describeTest, pointName } from "@/shared/lib/hvac-lab/run";

export function useBench(initial: Fault | null, initialSpeed = 4) {
  const run = useRef<Run>(null as unknown as Run);
  if (run.current === null) run.current = begin(initial, initialSpeed);

  const record = useCallback((placed: boolean) => recordRun(run.current, placed), []);

  const [screen, setScreen] = useState<Screen>(() => screenOf(begin(initial, initialSpeed)));
  const refresh = useCallback(() => setScreen(screenOf(run.current)), []);

  const advance = useCallback((seconds: number) => advanceRun(run.current, seconds), []);

  const paused = useRef(false);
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
    const change = (fn: (r: Run) => void, placed = false) => {
      fn(run.current);
      record(placed);
      refresh();
    };
    const relift = (r: Run) => {
      const test = testFor(r.mode, r.red, r.black);
      const lifted = r.liftWires && test?.tool === "ohms" ? wiresAt(test.a, test.b).sort() : [];
      if (lifted.join() !== r.controls.lifted.join()) {
        r.controls = { ...r.controls, lifted };
        // The wires come off a dead circuit, so let the furnace settle to it.
        r.f = stepFurnace(r.f, r.parts, r.controls, 0.1);
      }
    };
    return {
      load: (fault: Fault | null, speed?: number) => {
        run.current = begin(fault, speed ?? run.current.speed);
        refresh();
      },
      /**
       * One click or tap on a point. Moving to a tool with one lead, or back
       * from one, starts with both leads off.
       */
      pick: (id: string, hand: Hand) =>
        change((r) => {
          const p = pointById.get(id);
          if (!p) return;
          const mode = modeFor(p.spot, r.mode);
          const two = mode === "volts" || mode === "ohms";
          if (!two) {
            r.red = r.mode === mode && r.red?.id === p.id ? null : p;
            r.black = null;
          } else {
            const had = r.mode === "volts" || r.mode === "ohms" ? { red: r.red, black: r.black } : { red: null, black: null };
            const now = pressSpot(had, p, hand);
            r.red = now.red;
            r.black = now.black;
          }
          r.mode = mode;
          relift(r);
        }, true),
      /** Puts one lead on a point, or back in its holster. */
      putLead: (lead: "red" | "black", id: string | null) =>
        change((r) => {
          const p = id ? pointById.get(id) : null;
          if (!p) {
            r[lead] = null;
            relift(r);
            return;
          }
          const mode = modeFor(p.spot, r.mode);
          const two = mode === "volts" || mode === "ohms";
          if (!two || (r.mode !== "volts" && r.mode !== "ohms")) {
            r.red = null;
            r.black = null;
          }
          r.mode = mode;
          if (two) {
            const other = lead === "red" ? "black" : "red";
            if (r[other]?.id === p.id) r[other] = null;
            r[lead] = p;
          } else r.red = p;
          relift(r);
        }, true),
      placeTest: (test: Test) =>
        change((r) => {
          const named = (n: NodeId) => POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === n) ?? null;
          r.mode = test.tool;
          r.black = null;
          if (test.tool === "volts" || test.tool === "ohms") {
            r.red = named(test.a);
            r.black = named(test.b);
          } else r.red = POINTS.find((p) => JSON.stringify(testFor(test.tool, p, null)) === JSON.stringify(test)) ?? null;
        }, true),
      setMode: (mode: MeterMode) =>
        change((r) => {
          const twoLead = (m: MeterMode) => m === "volts" || m === "ohms";
          if (!(twoLead(mode) && twoLead(r.mode)) && mode !== r.mode) {
            r.red = null;
            r.black = null;
          }
          r.mode = mode;
          if (mode === "microamps") r.red = pointById.get("flame") ?? null;
          relift(r);
        }, true),
      clearLeads: () => change((r) => { r.red = null; r.black = null; relift(r); }),
      setLift: (on: boolean) => change((r) => { r.liftWires = on; relift(r); }, true),
      setPower: (on: boolean) =>
        change((r) => {
          if (on) r.liftWires = false;
          r.controls = { ...r.controls, serviceSwitch: on, lifted: on ? [] : r.controls.lifted };
        }),
      setCall: (on: boolean) => change((r) => { r.controls = { ...r.controls, callForHeat: on }; }),
      setHold: (on: boolean) => change((r) => { r.hold = on; }),
      setSpeed: (speed: number) => change((r) => { r.speed = speed; }),
      pause: (on: boolean) => { paused.current = on; },
      /** Runs exactly this many tenth-second steps, the way the walkthrough planned them (walkthrough.ts). */
      ticks: (n: number) => {
        for (let i = 0; i < n; i += 1) advanceRun(run.current, TICK);
        refresh();
      },
      repair: () =>
        change((r) => {
          const speed = r.speed;
          const log = r.log;
          run.current = { ...begin(null, speed), fault: r.fault, parts: GOOD_PARTS, fixed: true, log };
        }),
      /** Runs a furnace to one point of its cycle and stops there. */
      goTo: (phase: string, seconds: number, call: boolean) =>
        change((r) => {
          r.controls = { serviceSwitch: true, callForHeat: call, lifted: [] };
          r.f = startFurnace(r.parts, r.controls);
          for (let i = 0; i < 6000; i += 1) {
            if (r.f.phase === phase && r.f.phaseTime >= seconds) break;
            r.f = stepFurnace(r.f, r.parts, r.controls, 0.1);
          }
          r.hold = true;
        }),
    };
  }, [record, refresh]);

  const evidence = useCallback(() => {
    const r = run.current;
    return { scenes: [...r.scenes.values()], readings: [...r.log].reverse() };
  }, []);
  const grade = useCallback((): Grade => {
    const { scenes, readings } = evidence();
    return gradeEvidence(scenes, readings, run.current.fault);
  }, [evidence]);
  const hint = useCallback((): Hint => {
    const r = run.current;
    const advice = adviseNext(grade(), r.f, sceneOfRun(r), r.controls, HINT_TESTS);
    const test = advice.kind === "done" ? null : advice.test;
    const points = test ? pointsOf(test) : [];
    const name = test ? describeTest(test) : "";
    switch (advice.kind) {
      case "test":
        return { text: `${name}.`, points };
      case "restart":
        return {
          points,
          text: test
            ? `${name}. Put it on first, then turn the heat call off and back on and watch while the furnace tries.`
            : "The board quit trying. Turn the heat call off and back on, then test while it tries again.",
        };
      case "watch":
        return {
          points,
          text: test
            ? `${name}. Leave it on and watch while the furnace runs.`
            : "Nothing you can measure right now would narrow it down. Let it run to its next step, then ask again.",
        };
      case "done":
        return { text: "You have enough to name the part. Tap \u201cI found it.\u201d", points };
    }
  }, [grade]);

  /** Works out the other faults a little at a time, so the first grade is instant. */
  useEffect(() => {
    let stop = false;
    let i = 0;
    const next = () => {
      if (stop || i > CASES.length) return;
      moments(i === 0 ? null : CASES[i - 1], fresh);
      i += 1;
      window.setTimeout(next, 30);
    };
    const start = window.setTimeout(next, 1200);
    return () => {
      stop = true;
      window.clearTimeout(start);
    };
  }, []);

  const faultNow = useCallback(() => run.current.fault, []);
  return { screen, actions, grade, hint, faultNow };
}
