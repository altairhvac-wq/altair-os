/**
 * "Watch it solved" (owner 2026-12-20): the bench works a whole call by itself while a voice (or, for a unit still in
 * testing, the words on screen) explains each move. Works for any unit's kit.
 *
 * The path is the hint engine's (adviseNext), the same one "What should I test next?" gives, with the same run times
 * the checkers prove reach the answer on every call. It is planned on the bench's own engine (engine/bench.ts) in
 * tenth-second steps, so playing it back on screen with the same steps shows the same readings the narration talks
 * about. Each step freezes when its time is up, while the voice explains it.
 */
import { type BenchRun, TICK, adviceBench, advanceBench, beginBench, gradeBench, measureBench, placeTestBench, sceneOfBench, screenOfBench, setControlsBench } from "@/shared/lib/hvac-lab/engine/bench";
import { type AnyKit, type BaseFault, type BaseTest, callControls } from "@/shared/lib/hvac-lab/kit";
import { FURNACE_KIT } from "@/shared/lib/hvac-lab/kits/furnace";

export { TICK };

/** How long the call has been running when the tech walks up to it. */
export const ARRIVE = 12;
export const RUN_FOR = { test: 12, look: 0.6, watch: 45, restartOff: 2, restartOn: 75, dead: 3, restore: 2 } as const;

/** One moment the meter changed while the unit ran: what it was doing and what the meter read. */
export type Seen = { readonly phase: string; readonly value: number | string };

export type WalkStep = {
  /** dead: a power-off test; set: a test with a control changed (the thermostat off). Both put the controls back after. */
  readonly kind: "test" | "watch" | "restart" | "dead" | "set";
  readonly test: BaseTest;
  /** Seconds to run after the leads go on (after the call is cycled, for a restart), then freeze. */
  readonly run: number;
  /** What the meter did meanwhile; the last entry is what is on screen when it freezes. */
  readonly seen: readonly Seen[];
  readonly unit: string;
  readonly code: string;
  /** Problems still possible before and after this step, and the ones it ruled out (their names). */
  readonly before: number;
  readonly left: number;
  readonly out: readonly string[];
  /** What the meter reads on a good unit put through the same steps, and the highest each meter showed meanwhile. */
  readonly good: number | string;
  readonly peak: number | null;
  readonly goodPeak: number | null;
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
/**
 * A short fingerprint of a plan: each step's kind, test and where its reading ended. Text-only walkthrough words keep
 * the one they were written against, so a change to the unit or the planner flags the words to be looked at again.
 */
export function walkthroughSig(w: Walkthrough, values = true): string {
  const text = w.steps.map((s) => {
    const v = s.seen.at(-1)?.value;
    return `${s.kind}|${JSON.stringify(s.test)}${values ? `|${typeof v === "number" ? Math.round(v) : v}` : ""}`;
  }).join(";");
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Whether the player puts the controls back before step `to` (it held other controls for the step before). */
export function restoreBefore(steps: readonly WalkStep[], to: number): boolean {
  const before = steps[to - 1];
  if (!before || (before.kind !== "dead" && before.kind !== "set")) return false;
  const now = steps[to];
  // Only routine steps in a row keep them (the planner can't know a later hint's controls before it puts them back).
  const keeps = now && before.kind === "set" && now.kind === "set" && JSON.stringify(now.controls) === JSON.stringify(before.controls);
  return !keeps;
}

/** A reading as the planner records it (numbers to a tenth). */
const roundValue = (v: unknown) => (typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? ""));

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

/** The highest number the meter showed, if it showed any. */
function peakOf(seen: readonly Seen[]): number | null {
  const numbers = seen.map((x) => x.value).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  return numbers.length ? Math.max(...numbers) : null;
}

/** The seconds a step runs for: the same as the checker's. */
export function runTime(kind: WalkStep["kind"], test: BaseTest): number {
  if (test.tool === "look") return RUN_FOR.look;
  if (kind === "dead") return RUN_FOR.dead;
  if (kind === "set") return test.tool === "ohms" || test.tool === "microfarads" ? RUN_FOR.dead : RUN_FOR.test;
  return kind === "restart" ? RUN_FOR.restartOn : kind === "watch" ? RUN_FOR.watch : RUN_FOR.test;
}

export function planWalkthrough(fault: BaseFault, kit: AnyKit = FURNACE_KIT): Walkthrough {
  const r = beginBench(kit, fault, 1);
  runFor(r, kit.arrive ?? ARRIVE);
  // A good unit on the same day, put through the same moves, so each reading can be held up against it.
  const twin = beginBench(kit, null, 1, callControls(kit, fault));
  runFor(twin, kit.arrive ?? ARRIVE);
  const both = (f: (b: BenchRun) => void) => { f(r); f(twin); };
  const names = () => gradeBench(r).suspects.map((x) => (x as { name: string }).name);
  const code = codeOf(r);
  const steps: WalkStep[] = [];
  let held: unknown = null;
  let heldBySet = false;
  let shown = false;
  const routine = [...(kit.routine?.(fault as never) ?? [])];
  for (let turn = 0; turn < 20; turn += 1) {
    const first = routine[0];
    const base = callControls(kit, fault);
    const next = first?.controls ? first.controls(base) : null;
    // After a power-off (or thermostat-off) test the controls go back and it settles a moment, unless the next step
    // keeps them the same (the player does the same: restoreBefore).
    if (held && !(heldBySet && next && JSON.stringify(held) === JSON.stringify(next))) {
      both((b) => { setControlsBench(b, base); runFor(b, RUN_FOR.restore); });
    }
    routine.shift();
    let advice: { kind: WalkStep["kind"] | "done"; test?: unknown; controls?: unknown } = first
      ? next ? { kind: "set", test: first.test, controls: next } : { kind: "test", test: first.test }
      : adviceBench(r);
    // Once proven, one last step that shows the part failing (only one).
    if (advice.kind === "done" && kit.showFailing && !shown) {
      const show = kit.evidence.showFailing(gradeBench(r), sceneOfBench(r), r.controls, kit.hintTests);
      if (show) advice = { kind: "test", test: show };
      shown = true;
    } else if (shown && advice.kind !== "done") break;
    if (advice.kind === "done" || !advice.test) break;
    const test = advice.test as BaseTest;
    // A unit that ends on a shown failure never takes the same reading twice in a row of hints: it has been read.
    // (Unless the unit has changed since and now reads differently: a board's light that started flashing.)
    if (kit.showFailing && advice.kind === "test" && !first) {
      const before = [...steps].reverse().find((x) => x.kind === "test" && JSON.stringify(x.test) === JSON.stringify(test));
      if (before && before.seen.at(-1)?.value === roundValue(kit.read(r.s, r.parts, test as never))) break;
    }
    const suspects = names();
    const { controls } = advice;
    if (advice.kind === "dead" || advice.kind === "set") both((b) => setControlsBench(b, controls));
    both((b) => placeTestBench(b, test));
    const toggle = advice.kind === "restart" ? kit.restartToggle(r.s) : null;
    if (toggle) {
      both((b) => {
        setControlsBench(b, toggle.set(b.controls, false));
        runFor(b, RUN_FOR.restartOff);
        setControlsBench(b, toggle.set(b.controls, true));
      });
    }
    held = advice.kind === "dead" || advice.kind === "set" ? advice.controls : null;
    heldBySet = advice.kind === "set";
    const run = runTime(advice.kind, test);
    const seen = runWatching(r, run);
    const well = runWatching(twin, run);
    const after = names();
    steps.push({
      kind: advice.kind, test, run, seen, unit: screenOfBench(r).unit, code: codeOf(r), left: gradeBench(r).answers.length,
      before: suspects.length, out: suspects.filter((x) => !after.includes(x)), good: well.at(-1)?.value ?? "", peak: peakOf(seen), goodPeak: peakOf(well),
      ...(advice.kind === "dead" || advice.kind === "set" ? { controls: advice.controls } : {}), ...(toggle ? { toggle: toggle.id } : {}),
    });
  }
  return { fault, code, steps, solved: gradeBench(r).proven };
}
