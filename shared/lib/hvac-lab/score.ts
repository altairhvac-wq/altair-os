/**
 * The call report: how a finished service call is scored. Pure, no browser.
 *
 * ============ WHAT THE SCORE MEANS ============
 * It is what a lead tech would care about on a real call, in this order:
 * you didn't throw parts at it (each wrong answer is a part replaced for
 * nothing), you proved it with your meter before you said it, you never put
 * an ohmmeter on a live circuit, and you didn't need to be walked through it.
 * Time is shown but not scored: a careful call should never lose to a fast
 * guess. Looking at the answer means there is no score, only the lesson.
 */
import { DIAGNOSES, FAULTS, callNumber, type Diagnosis, type Section } from "@/shared/lib/hvac-lab/faults";

export type CallRecord = {
  /** Wrong answers sent, in order: each is a part a customer would have paid for (any unit's answer ids). */
  readonly wrong: readonly string[];
  /**
   * The unit's own name for an answer. 2026-12-22: the scorer looked every wrong answer up in the furnace's list, so on
   * any other unit a wrong pick ("LEV stuck closed") crashed the score report: See your score did nothing.
   */
  readonly labelOf?: (answer: string) => string | undefined;
  readonly hints: number;
  readonly proven: boolean;
  /** Times an ohmmeter touched a live circuit. */
  readonly unsafe: number;
  /** "Show me the answer" was pressed before the right answer. */
  readonly shown: boolean;
  /** From the call opening to the right answer. */
  readonly seconds: number;
  /** The lockout before the repair (lockout.ts), and what was left out of it. Not there: this repair didn't need one. */
  readonly lockout?: { readonly done: boolean; readonly missed: readonly string[] };
};

export type ScoreLine = { readonly ok: boolean; readonly name: string; readonly text: string; readonly points: number };
export type CallScore = {
  /** 0 to 100, or null when the answer was shown. */
  readonly points: number | null;
  readonly stars: 0 | 1 | 2 | 3;
  readonly verdict: string;
  readonly lines: readonly ScoreLine[];
  readonly time: string;
};

const WRONG = 15;
const HINT = 5;
/** Hints are what help mode is for, so they cost a little and never sink a call. */
const HINT_CAP = 25;
const UNPROVEN = 20;
const UNSAFE = 20;
/** Skipping the lockout, or part of it. Small enough that an otherwise clean call keeps its three stars. */
const NO_LOCKOUT = 10;

export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, "0")}`;

export function scoreCall(r: CallRecord): CallScore {
  const lower = (d: string) => (r.labelOf?.(d) ?? DIAGNOSES[d as Diagnosis]?.label ?? "wrong part").replace(/^./, (c) => c.toLowerCase());
  const parts = [...new Set(r.wrong)];
  const lines: ScoreLine[] = [
    r.wrong.length === 0
      ? { ok: true, name: "Parts", text: "Right the first time. Nothing replaced for nothing.", points: 0 }
      : { ok: false, name: "Parts", text: `${r.wrong.length === 1 ? "One wrong answer" : `${r.wrong.length} wrong answers`} first (the ${parts.slice(0, 3).map(lower).join(", the ")}). On a real call, that's a part or a trip the customer pays for.`, points: -WRONG * r.wrong.length },
    r.proven
      ? { ok: true, name: "Proof", text: "Your readings proved it before you said it.", points: 0 }
      : { ok: false, name: "Proof", text: "Right part, but your readings didn't prove it yet.", points: -UNPROVEN },
    r.unsafe === 0
      ? { ok: true, name: "Safety", text: "You never put an ohmmeter on a live circuit.", points: 0 }
      : { ok: false, name: "Safety", text: "You put an ohmmeter where there was voltage.", points: -UNSAFE },
    ...(!r.lockout
      ? []
      : [
          r.lockout.done
            ? { ok: true, name: "Lockout", text: "Locked, tagged and tested dead before your hands went in.", points: 0 }
            : { ok: false, name: "Lockout", text: `Next time, before your hands go in: ${r.lockout.missed.slice(0, 3).join(", ")}${r.lockout.missed.length > 3 ? ", and the rest" : ""}.`, points: -NO_LOCKOUT },
        ]),
    r.hints === 0
      ? { ok: true, name: "On your own", text: "No hints.", points: 0 }
      : { ok: false, name: "Hints", text: `${r.hints} ${r.hints === 1 ? "hint" : "hints"} used.`, points: -Math.min(HINT_CAP, HINT * r.hints) },
  ];
  const time = clock(r.seconds);
  if (r.shown) return { points: null, stars: 0, verdict: "A learning call. Solve one without the answer for a score.", lines, time };
  const points = Math.max(0, 100 + lines.reduce((sum, l) => sum + l.points, 0));
  const stars = points >= 90 ? 3 : points >= 70 ? 2 : 1;
  const verdict = stars === 3 ? "A clean call." : stars === 2 ? "Fixed, with a little help." : "Fixed, the long way.";
  return { points, stars, verdict, lines, time };
}

/** The School lesson that teaches each part of the furnace, by its address under /school. */
export const SECTION_LESSON: Readonly<Record<Section, { readonly slug: string; readonly title: string }>> = {
  power: { slug: "thermostat-calls-no-heat", title: "Thermostat Calls for Heat, But Nothing Happens" },
  lowVoltage: { slug: "thermostat-calls-no-heat", title: "Thermostat Calls for Heat, But Nothing Happens" },
  call: { slug: "thermostat-calls-no-heat", title: "Thermostat Calls for Heat, But Nothing Happens" },
  safeties: { slug: "furnace-overheating", title: "Furnace Keeps Overheating" },
  draft: { slug: "inducer-runs-no-heat", title: "Furnace Inducer Runs, But No Heat" },
  ignition: { slug: "furnace-sequence", title: "Gas Furnace Order of Operations" },
  gas: { slug: "furnace-sequence", title: "Gas Furnace Order of Operations" },
  flame: { slug: "lights-then-shuts-off", title: "Furnace Lights Then Shuts Off? Check This First" },
  airflow: { slug: "furnace-overheating", title: "Furnace Keeps Overheating" },
};

/**
 * The Lab call a School lesson sends people to (2026-12-17 search audit: the Lab is new and barely linked).
 * Picked by hand so the call shows the lesson's own symptom: the easiest pick by section sent "Inducer
 * runs, but no heat" to an open inducer winding, where the inducer never runs. The lesson shows only the
 * call number, never the cause. null for a lesson with no matching call.
 */
const LESSON_FAULT: Readonly<Record<string, string>> = {
  "thermostat-calls-no-heat": "switch", // nothing runs at all
  "furnace-overheating": "filter", // runs, gets hot, trips the limit
  "inducer-runs-no-heat": "hose", // inducer runs, the pressure switch never closes
  "furnace-sequence": "igniter", // the sequence stops at ignition
  "lights-then-shuts-off": "sensor-dirty", // lights, then drops out
};

export function labCallForLesson(slug: string): number | null {
  const id = LESSON_FAULT[slug];
  return id && FAULTS.some((f) => f.id === id) ? callNumber(id) : null;
}
