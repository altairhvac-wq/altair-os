/**
 * "Watch it solved" (owner 2026-12-20): the bench works a whole call by itself while a voice explains each move.
 *
 * The path is the hint engine's (adviseNext), the same one "What should I test next?" gives, with the same run times
 * the Lab checker proves reach the answer on every call. It is planned on the bench's own engine (run.ts) in
 * tenth-second steps, so playing it back on screen with the same steps shows the same readings the narration talks
 * about. Each step freezes when its time is up, while the voice explains it.
 */
import { type Test } from "@/shared/lib/hvac-lab/evidence";
import { type Fault } from "@/shared/lib/hvac-lab/faults";
import { displayText } from "@/shared/lib/hvac-lab/furnace";
import { type Run, adviceRun, advanceRun, begin, gradeRun, measure, placeTestRun, screenOf, setCallRun } from "@/shared/lib/hvac-lab/run";

/** How long the call has been running when the tech walks up to it. */
export const ARRIVE = 12;
export const TICK = 0.1;
export const RUN_FOR = { test: 12, look: 0.6, watch: 45, restartOff: 2, restartOn: 75 } as const;

/** One moment the meter changed while the furnace ran: what the board was doing and what the meter read. */
export type Seen = { readonly phase: string; readonly value: number | string };

export type WalkStep = {
  readonly kind: "test" | "watch" | "restart";
  readonly test: Test;
  /** Furnace seconds to run after the leads go on (after the call is cycled, for a restart), then freeze. */
  readonly run: number;
  /** What the meter did meanwhile; the last entry is what is on screen when it freezes. */
  readonly seen: readonly Seen[];
  readonly unit: string;
  readonly code: string;
  /** Answers still possible after this step. */
  readonly left: number;
};

export type Walkthrough = { readonly fault: Fault; readonly code: string; readonly steps: readonly WalkStep[]; readonly solved: boolean };

/** Runs the furnace forward exactly the way playback will. */
export function runFor(r: Run, seconds: number) {
  for (let i = Math.round(seconds / TICK); i > 0; i -= 1) advanceRun(r, TICK);
}

/** Runs a set time, noting each change on the meter (to the tenth), so the narration describes what was on screen. */
export function runWatching(r: Run, seconds: number): Seen[] {
  const seen: Seen[] = [];
  const note = () => {
    const v = measure(r).value;
    const value = typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? "");
    const last = seen.at(-1);
    if (!last || last.phase !== r.f.phase || last.value !== value) seen.push({ phase: r.f.phase, value });
  };
  note();
  for (let i = Math.round(seconds / TICK); i > 0; i -= 1) {
    advanceRun(r, TICK);
    note();
  }
  return seen;
}

/** The furnace seconds a step runs for: the same as the checker's. */
export function runTime(kind: WalkStep["kind"], test: Test): number {
  if (test.tool === "look") return RUN_FOR.look;
  return kind === "restart" ? RUN_FOR.restartOn : kind === "watch" ? RUN_FOR.watch : RUN_FOR.test;
}

export function planWalkthrough(fault: Fault): Walkthrough {
  const r = begin(fault, 1);
  runFor(r, ARRIVE);
  const code = displayText(r.f);
  const steps: WalkStep[] = [];
  for (let turn = 0; turn < 20; turn += 1) {
    const advice = adviceRun(r);
    if (advice.kind === "done" || !advice.test) break;
    const test = advice.test;
    placeTestRun(r, test);
    if (advice.kind === "restart") {
      setCallRun(r, false);
      runFor(r, RUN_FOR.restartOff);
      setCallRun(r, true);
    }
    const run = runTime(advice.kind, test);
    const seen = runWatching(r, run);
    steps.push({ kind: advice.kind, test, run, seen, unit: screenOf(r).unit, code: displayText(r.f), left: gradeRun(r).answers.length });
  }
  return { fault, code, steps, solved: gradeRun(r).proven };
}
