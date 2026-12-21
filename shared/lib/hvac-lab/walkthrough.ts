/**
 * "Watch it solved" (owner 2026-12-20): the bench works a whole call by itself while a voice (or, for a unit still in
 * testing, the words on screen) explains each move. Works for any unit's kit.
 *
 * The path is the hint engine's (adviseNext), the same one "What should I test next?" gives, with the same run times
 * the checkers prove reach the answer on every call. It is planned on the bench's own engine (engine/bench.ts) in
 * tenth-second steps, so playing it back on screen with the same steps shows the same readings the narration talks
 * about. Each step freezes when its time is up, while the voice explains it.
 */
import { type BenchRun, TICK, adviceBench, advanceBench, beginBench, gradeBench, measureBench, placeTestBench, screenOfBench, setControlsBench } from "@/shared/lib/hvac-lab/engine/bench";
import type { AnyKit, BaseFault, BaseTest } from "@/shared/lib/hvac-lab/kit";
import { FURNACE_KIT } from "@/shared/lib/hvac-lab/kits/furnace";

export { TICK };

/** How long the call has been running when the tech walks up to it. */
export const ARRIVE = 12;
export const RUN_FOR = { test: 12, look: 0.6, watch: 45, restartOff: 2, restartOn: 75, dead: 3, restore: 2 } as const;

/** One moment the meter changed while the unit ran: what it was doing and what the meter read. */
export type Seen = { readonly phase: string; readonly value: number | string };

export type WalkStep = {
  readonly kind: "test" | "watch" | "restart" | "dead";
  readonly test: BaseTest;
  /** Seconds to run after the leads go on (after the call is cycled, for a restart), then freeze. */
  readonly run: number;
  /** What the meter did meanwhile; the last entry is what is on screen when it freezes. */
  readonly seen: readonly Seen[];
  readonly unit: string;
  readonly code: string;
  /** Answers still possible after this step. */
  readonly left: number;
  /** A dead test's controls (power off, wires lifted), and the switch a restart cycles. */
  readonly controls?: unknown;
  readonly toggle?: string;
};

export type Walkthrough = { readonly fault: BaseFault; readonly code: string; readonly steps: readonly WalkStep[]; readonly solved: boolean };

/** Runs the unit forward exactly the way playback will. */
export function runFor(r: BenchRun, seconds: number) {
  for (let i = Math.round(seconds / TICK); i > 0; i -= 1) advanceBench(r, TICK);
}

/** What the unit is doing, the way the walkthrough's notes record it (the furnace's board phase; else the kit's words). */
const phaseOf = (r: BenchRun): string => (typeof r.s.phase === "string" ? r.s.phase : r.kit.phaseWords(r.s, r.controls));
/** The status the unit shows, for the plan's record (the furnace's display; else the status row). */
const codeOf = (r: BenchRun): string =>
  r.kit.id === "furnace" ? (r.kit.signs(r.s, true)[0]?.value === "Dark" ? "" : String(r.kit.signs(r.s, true)[0]?.value ?? "")) : r.kit.phaseWords(r.s, r.controls);

/** Runs a set time, noting each change on the meter (to the tenth), so the narration describes what was on screen. */
export function runWatching(r: BenchRun, seconds: number): Seen[] {
  const seen: Seen[] = [];
  const note = () => {
    const v = measureBench(r).value;
    const value = typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? "");
    const last = seen.at(-1);
    const phase = phaseOf(r);
    if (!last || last.phase !== phase || last.value !== value) seen.push({ phase, value });
  };
  note();
  for (let i = Math.round(seconds / TICK); i > 0; i -= 1) {
    advanceBench(r, TICK);
    note();
  }
  return seen;
}

/** The seconds a step runs for: the same as the checker's. */
export function runTime(kind: WalkStep["kind"], test: BaseTest): number {
  if (test.tool === "look") return RUN_FOR.look;
  if (kind === "dead") return RUN_FOR.dead;
  return kind === "restart" ? RUN_FOR.restartOn : kind === "watch" ? RUN_FOR.watch : RUN_FOR.test;
}

export function planWalkthrough(fault: BaseFault, kit: AnyKit = FURNACE_KIT): Walkthrough {
  const r = beginBench(kit, fault, 1);
  runFor(r, kit.arrive ?? ARRIVE);
  const code = codeOf(r);
  const steps: WalkStep[] = [];
  let wasDead = false;
  for (let turn = 0; turn < 20; turn += 1) {
    // After a power-off test the power comes back on and settles a moment (the player does the same).
    if (wasDead) {
      setControlsBench(r, kit.controls);
      runFor(r, RUN_FOR.restore);
    }
    const advice = adviceBench(r);
    if (advice.kind === "done" || !advice.test) break;
    const test = advice.test as BaseTest;
    if (advice.kind === "dead") setControlsBench(r, advice.controls);
    placeTestBench(r, test);
    const toggle = advice.kind === "restart" ? kit.restartToggle(r.s) : null;
    if (toggle) {
      setControlsBench(r, toggle.set(r.controls, false));
      runFor(r, RUN_FOR.restartOff);
      setControlsBench(r, toggle.set(r.controls, true));
    }
    wasDead = advice.kind === "dead";
    const run = runTime(advice.kind, test);
    const seen = runWatching(r, run);
    steps.push({
      kind: advice.kind, test, run, seen, unit: screenOfBench(r).unit, code: codeOf(r), left: gradeBench(r).answers.length,
      ...(advice.kind === "dead" ? { controls: advice.controls } : {}), ...(toggle ? { toggle: toggle.id } : {}),
    });
  }
  return { fault, code, steps, solved: gradeBench(r).proven };
}
