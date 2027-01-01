"use client";

/**
 * "Watch me solve it" (owner 2027-01-01: "walks you through the entire steps to solve the problem... a cool designed
 * chat box... the thought process behind each thing he tests... he actually tests things and rules them out using
 * helpful tips and what readings you should be getting at each part. He should reference the entire lab including the
 * schematic too. This would also help me during lives, so I don't get stuck... how a master tech would work through
 * the problem").
 *
 * Ray works the open call one test at a time, at the learner's pace. For each test: what he is checking and why, what
 * a good unit reads there, what he got, whether that matches and what it crosses off. The picture turns to the test,
 * the meter reading sits on it and the same places light on the schematic. The path is the tested one
 * (walkthrough.ts); the good readings come from a good unit put through the same steps, never typed by hand.
 */
import { ArrowRight, Check, Wrench, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { pointsOfTest } from "@/shared/lib/hvac-lab/engine/bench";
import type { BaseFault, BaseTest, NodeId } from "@/shared/lib/hvac-lab/kit";
import { ARRIVE, TICK, type Walkthrough, type WalkStep, planWalkthrough } from "@/shared/lib/hvac-lab/walkthrough";
import { compare, tipFor } from "@/shared/lib/hvac-lab/walkthrough-read";
import { formatValue } from "./formatValue";
import { RayFace } from "./Instructor";
import { useKit } from "./kitContext";
import { type Focus, type WalkActions, enterStep, scriptWords } from "./WatchSolved";
import styles from "./lab.module.css";

/** Tenth-second ticks per real second while a test runs: quick enough that nobody waits on a restart. */
const TICKS_PER_SECOND = 130;
/** The least time a test shows as running, so the reading doesn't just appear. */
const LEAST_MS = 900;
const RUN_FIXED_MS = 4200;

/** What he has to do before this kind of test. */
const BEFORE: Readonly<Partial<Record<WalkStep["kind"], string>>> = {
  dead: "Power off first. This one is read with no voltage on it.",
  restart: "I restart it and watch it try.",
  watch: "I leave the leads on and watch it run.",
  set: "I change a setting first.",
};

/** Why this test, said a different way each time where no words were written for the call. */
function whyFor(step: WalkStep, i: number): string {
  if (step.before > 1) return step.out.length ? `${step.before} things still fit. This test tells them apart.` : `${step.before} things still fit. This one shows me where to look next.`;
  if (step.test.tool === "look") return "Now I look at the part itself, so there\u2019s no doubt.";
  return i === 0 ? "I confirm it with my own reading before I touch anything." : "A second check, so I\u2019m not guessing.";
}

const list = (names: readonly string[]) => {
  const shown = names.slice(0, 3);
  const more = names.length - shown.length;
  return `${shown.join("; ")}${more > 0 ? `; and ${more} more` : ""}`;
};

type Props = {
  readonly fault: BaseFault;
  readonly actions: WalkActions;
  readonly onFocus: (focus: Focus | null) => void;
  readonly onRepair: () => void;
  /** Hand the bench back with his readings on it. */
  readonly onTakeOver: () => void;
  readonly onRedo: () => void;
  readonly onAnother: () => void;
  /** On a phone the schematic is its own tab. */
  readonly onWiring: () => void;
};

export function RayWalkthrough({ fault, actions, onFocus, onRepair, onTakeOver, onRedo, onAnother, onWiring }: Props) {
  const kit = useKit();
  const [plan, setPlan] = useState<Walkthrough | null>(null);
  /** -1 the call, 0..n-1 the tests, n the answer. */
  const [at, setAt] = useState(-1);
  /** The test on screen has finished running. */
  const [read, setRead] = useState(false);
  const [fixed, setFixed] = useState<"no" | "running" | "done">("no");
  const left = useRef(0);
  const started = useRef(0);
  const log = useRef<HTMLDivElement>(null);

  // A fresh start on the same call, then plan it.
  useEffect(() => {
    actions.load(fault, 1);
    actions.pause(true);
    actions.ticks(Math.round((kit.arrive ?? ARRIVE) / TICK));
    const id = window.setTimeout(() => setPlan(planWalkthrough(fault, kit)), 60);
    return () => window.clearTimeout(id);
  }, [actions, fault, kit]);

  const count = plan?.steps.length ?? 0;

  /** The schematic terminals a step touches: its own, or the ones behind a hose, a port or a part looked at. */
  const nodesOf = useCallback(
    (step: WalkStep): NodeId[] => {
      const points = pointsOfTest(kit, step.test as BaseTest & Record<string, unknown>);
      return points.flatMap((p) => (p.spot.kind === "terminal" ? [p.spot.node] : [...kit.nearNodes(p.spot)]));
    },
    [kit],
  );

  /** Sets the bench up for place `to` and lights what is being tested. */
  const go = useCallback(
    (to: number) => {
      if (!plan) return;
      setAt(to);
      setRead(false);
      const step = plan.steps[to];
      if (!step) return onFocus(null);
      left.current = enterStep(plan, to, actions, kit, fault);
      started.current = performance.now();
      onFocus({ points: pointsOfTest(kit, step.test as BaseTest & Record<string, unknown>), nodes: nodesOf(step) });
    },
    [actions, fault, kit, nodesOf, onFocus, plan],
  );

  // The unit runs the planned ticks for this test, then the reading is in.
  useEffect(() => {
    if (!plan || read || at < 0 || at >= count) return;
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    const loop = (now: number) => {
      owed += (Math.min(250, now - last) / 1000) * TICKS_PER_SECOND;
      last = now;
      const n = Math.min(left.current, Math.floor(owed));
      if (n > 0) {
        actions.ticks(n);
        left.current -= n;
        owed -= n;
      }
      if (left.current <= 0 && now - started.current > LEAST_MS) return setRead(true);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [actions, at, count, plan, read]);

  useEffect(() => {
    if (fixed !== "running") return;
    const id = window.setTimeout(() => setFixed("done"), RUN_FIXED_MS);
    return () => window.clearTimeout(id);
  }, [fixed]);

  // The newest test stays in view from its name down (on a phone its reading alone filled the box).
  useEffect(() => {
    const box = log.current;
    const turns = box?.querySelectorAll<HTMLElement>("[data-turn]");
    const last = turns?.[turns.length - 1];
    if (box) box.scrollTo({ top: last ? last.offsetTop - 8 : box.scrollHeight, behavior: "smooth" });
  }, [at, fixed, plan, read]);

  const fix = () => {
    onFocus(null);
    onRepair();
    setFixed("running");
  };

  const answers = plan?.steps.at(-1)?.left ?? 1;
  const intro = plan ? scriptWords(kit, fault, -1, plan) : "";
  const causes = plan?.steps[0]?.before ?? 0;

  return (
    <section className={styles.rayChat} aria-label="Ray solves this call">
      <header>
        <RayFace />
        <p>
          <b>Ray</b>
          <small>{!plan ? "Looking it over\u2026" : at < 0 ? "Here\u2019s how I\u2019d work it" : at < count ? `Test ${at + 1} of ${count}` : "Found it"}</small>
        </p>
        <span className={styles.rayDots} aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <i key={i} data-on={i < at || (i === at && read) ? "" : undefined} />
          ))}
        </span>
        <button type="button" aria-label="Close and work it myself" onClick={onTakeOver} disabled={fixed !== "no"}>
          <X aria-hidden="true" size={17} />
        </button>
      </header>

      <div className={styles.rayLog} ref={log} aria-live="polite">
        <p className={styles.rayCustomer}>{"\u201c"}{kit.complaint(fault)}{"\u201d"}</p>
        {plan ? (
          <p className={styles.raySay}>
            {intro ||
              (causes > 1
                ? `${causes} things could cause that. I don\u2019t guess and I don\u2019t change parts: each reading has to cross something off.`
                : "What the unit shows already points one way. I still prove it: I don\u2019t change a part on a hunch.")}
          </p>
        ) : null}

        {plan?.steps.slice(0, Math.max(0, Math.min(at + 1, count))).map((step, i) => {
          const done = i < at || read;
          const script = scriptWords(kit, fault, i, plan);
          const points = pointsOfTest(kit, step.test as BaseTest & Record<string, unknown>);
          const result = compare(step, (mode, v) => formatValue(mode, v));
          const meaning = kit.meaning(step.test.tool, (step.seen.at(-1)?.value ?? null) as number | string | null, { red: points[0] ?? null, black: points[1] ?? null });
          const tip = tipFor(step.test.tool, plan.steps.slice(0, i).map((s) => s.test.tool));
          return (
            <div key={i} className={styles.rayStep} data-turn="">
              <p className={styles.rayNumber}>
                Test {i + 1}
                {nodesOf(step).length ? (
                  <button type="button" onClick={onWiring}>
                    See it on the wiring
                  </button>
                ) : null}
              </p>
              <p className={styles.raySay}>
                <b>{kit.describeTest(step.test).replace(/\.$/, "")}.</b>
                {BEFORE[step.kind] ? ` ${BEFORE[step.kind]}` : ""}
              </p>
              <p className={styles.raySay}>
                {script || whyFor(step, i)}
              </p>
              {tip ? <p className={styles.rayTip}><b>Tip</b> {tip}</p> : null}
              {done ? (
                <div className={styles.rayReading}>
                  <p className={styles.rayGood} data-long={result.good.length > 40 ? "" : undefined}>
                    <span>Good unit</span>
                    <b>{result.good}</b>
                  </p>
                  <p className={result.same ? styles.raySame : styles.rayDiff} data-long={result.got.length > 40 ? "" : undefined}>
                    <span>I got</span>
                    <b>{result.got}</b>
                  </p>
                  <p>
                    {result.same ? "Same as a good unit." : "Not what a good unit reads. That\u2019s the clue."}
                    {meaning && !result.same ? ` ${meaning}.` : ""}
                  </p>
                  {step.out.length ? (
                    <p className={styles.rayOut}>
                      Crossed off: {list(step.out)}. {step.left === 1 ? "That leaves one." : `${step.left} still fit.`}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className={styles.rayTyping} aria-label="Taking the reading">
                  <i /><i /><i />
                </p>
              )}
            </div>
          );
        })}

        {plan && at >= count ? (
          <div className={styles.rayAnswer} data-turn="">
            <p>{answers === 1 ? "Only one thing fits every reading:" : "Here it is:"}</p>
            <b>{fault.name}</b>
            <p>{fault.why}</p>
          </div>
        ) : null}
        {fixed !== "no" ? <p className={styles.raySay} data-turn="">{fixed === "running" ? "New part in, power back on. Watch it run." : kit.workingWords ?? "It\u2019s running. Now you take one."}</p> : null}
      </div>

      <footer>
        {fixed === "done" ? (
          <>
            <button type="button" className={styles.rayGo} onClick={onAnother} data-cta="hvac-lab-ray-another">
              Take another call <ArrowRight aria-hidden="true" size={17} />
            </button>
            <button type="button" onClick={onRedo} data-cta="hvac-lab-ray-redo">
              Redo this one
            </button>
          </>
        ) : plan && at >= count ? (
          <button type="button" className={styles.rayGo} onClick={fix} disabled={fixed !== "no"}>
            <Wrench aria-hidden="true" size={17} /> Fix it
          </button>
        ) : (
          <>
            <button type="button" className={styles.rayGo} onClick={() => go(at + 1)} disabled={!plan || (at >= 0 && !read)}>
              {at >= 0 && at + 1 >= count ? (
                <><Check aria-hidden="true" size={17} /> So what is it?</>
              ) : (
                <>{at < 0 ? "Show me the first test" : "Next test"} <ArrowRight aria-hidden="true" size={17} /></>
              )}
            </button>
            <button type="button" onClick={onTakeOver} data-cta="hvac-lab-ray-take-over">
              I{"\u2019"}ll take it
            </button>
          </>
        )}
      </footer>
    </section>
  );
}
