"use client";

import { ArrowLeft, ArrowRight, Pause, Play, Volume2, VolumeX, Wrench } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pointsOfTest } from "@/shared/lib/hvac-lab/engine/bench";
import { type AnyKit, type BaseFault, type BaseTest, callControls, type NodeId, type Point } from "@/shared/lib/hvac-lab/kit";
import { ARRIVE, RUN_FOR, TICK, type Walkthrough, planWalkthrough, restoreBefore } from "@/shared/lib/hvac-lab/walkthrough";
import { WALK_WORDS, closeWords, fillWords, voiceId } from "@/shared/lib/hvac-lab/walkthrough-words";
import { AC_WALK_WORDS } from "@/shared/lib/hvac-lab/ac/walkthrough-words";
import { HP_WALK_WORDS } from "@/shared/lib/hvac-lab/hp/walkthrough-words";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";

type Fault = BaseFault;
/** Each unit's walkthrough script. Only the furnace's is recorded in the owner's voice so far; a unit still in testing
 * plays its words on screen (owner 2026-12-21: no voice until a unit is approved). */
const SCRIPTS: Readonly<Record<string, Readonly<Record<string, { readonly intro: string; readonly steps: readonly string[]; readonly live?: boolean }>>>> = { furnace: WALK_WORDS, ac: AC_WALK_WORDS, hp: HP_WALK_WORDS };
const VOICED = new Set(["furnace"]);

/**
 * "Watch it solved" (owner 2026-12-20): the bench works the call by itself, step by step, while the owner's voice says
 * what we test, why there, and what the reading means. Each step runs the furnace forward the exact tenth-second ticks
 * the plan ran, so the meter shows what the words describe, then holds still until the voice is done.
 */

/** Tenth-second ticks per real second on screen: the furnace runs at 4x while a step plays. */
const TICKS_PER_SECOND = 40;
const VOICE = "/marketing/hvac-lab/walk/";

type Actions = {
  readonly load: (fault: Fault | null, speed?: number) => void;
  readonly pause: (on: boolean) => void;
  readonly ticks: (n: number) => void;
  readonly placeTest: (test: Walkthrough["steps"][number]["test"]) => void;
  readonly setCall: (on: boolean) => void;
  readonly setToggle: (id: string, on: boolean) => void;
  readonly setControls: (controls: unknown) => void;
};

export type Focus = { readonly points: readonly Point[]; readonly nodes: readonly NodeId[] };

/** What the voice says at each place in the call: -1 the arrival, 0..n-1 the steps, n the answer. */
function wordsAt(kit: AnyKit, fault: Fault, at: number, count: number, plan?: Walkthrough | null): string {
  const w = SCRIPTS[kit.id]?.[fault.id];
  if (at >= count) return closeWords(fault.name, fault.why);
  if (w) {
    const text = at < 0 ? w.intro : (w.steps[at] ?? "");
    return w.live && plan && kit.wordTokens ? fillWords(text, kit.wordTokens(plan.steps, at, fault as never)) : text;
  }
  // No script yet (a unit still in testing): plain words from the plan itself.
  if (at < 0) return `The customer says: "${kit.complaint(fault)}" Let's work it from the start.`;
  const step = plan?.steps[at];
  return step ? `${kit.describeTest(step.test)}. Watch the meter while it runs.` : "";
}

export function WatchSolved({
  fault, actions, quiet, onFocus, onRepair, onTry, onQuiet,
}: {
  readonly fault: Fault;
  readonly actions: Actions;
  readonly quiet: boolean;
  readonly onFocus: (focus: Focus | null) => void;
  readonly onRepair: () => void;
  readonly onTry: () => void;
  readonly onQuiet: () => void;
}) {
  const kit = useKit();
  const [plan, setPlan] = useState<Walkthrough | null>(null);
  const [at, setAt] = useState(-1);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [repaired, setRepaired] = useState(false);
  const left = useRef(0);
  const voiceDone = useRef(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef(0);

  // Planning runs the whole call once on the bench's own engine: a moment's work, done off the first paint.
  useEffect(() => {
    actions.pause(true);
    const id = window.setTimeout(() => setPlan(planWalkthrough(fault, kit)), 30);
    return () => window.clearTimeout(id);
  }, [actions, fault, kit]);

  const count = plan?.steps.length ?? 0;
  const section = (kit.sections as readonly { id: string; title: string }[]).find((x) => x.id === fault.section)?.title ?? "";
  const words = wordsAt(kit, fault, at, count, plan);
  const step = plan && at >= 0 && at < count ? plan.steps[at] : null;

  /** Puts the bench where place `to` begins: the leads on, the call cycled for a restart. Returns the ticks it runs. */
  const enter = useCallback(
    (to: number): number => {
      if (!plan) return 0;
      if (to < 0) return Math.round((kit.arrive ?? ARRIVE) / TICK);
      const s = plan.steps[to];
      if (!s) return 0;
      // Exactly the planner's order (walkthrough.ts): power back on after a dead test, then this step's controls.
      if (restoreBefore(plan.steps, to)) {
        actions.setControls(callControls(kit, fault));
        actions.ticks(Math.round(RUN_FOR.restore / TICK));
      }
      if (s.kind === "dead" || s.kind === "set") actions.setControls(s.controls);
      actions.placeTest(s.test);
      if (s.kind === "restart") {
        const id = s.toggle ?? "call";
        actions.setToggle(id, false);
        actions.ticks(Math.round(RUN_FOR.restartOff / TICK));
        actions.setToggle(id, true);
      }
      return Math.round(s.run / TICK);
    },
    [actions, fault, kit, plan],
  );

  const showFocus = useCallback(
    (to: number) => {
      const s = plan?.steps[to];
      if (!s) return onFocus(null);
      const t = s.test;
      const ab = t as BaseTest & { a?: NodeId; b?: NodeId };
      onFocus({ points: pointsOfTest(kit, t as BaseTest & Record<string, unknown>), nodes: ab.a && ab.b ? [ab.a, ab.b] : [] });
    },
    [kit, onFocus, plan],
  );

  const stopVoice = () => {
    audio.current?.pause();
    audio.current = null;
    window.clearTimeout(timer.current);
  };

  /** Plays place `to` from its start. */
  const play = useCallback(
    (to: number) => {
      stopVoice();
      setAt(to);
      left.current = enter(to);
      showFocus(to);
      voiceDone.current = false;
      const text = wordsAt(kit, fault, to, count, plan);
      const fallback = () => {
        timer.current = window.setTimeout(() => { voiceDone.current = true; }, (text.split(" ").length / 2.9) * 1000);
      };
      if (quiet || !VOICED.has(kit.id)) fallback();
      else {
        const a = new Audio(VOICE + voiceId(text) + ".mp3");
        a.onended = () => { voiceDone.current = true; };
        a.onerror = fallback;
        audio.current = a;
        a.play().catch(fallback);
      }
      setPlaying(true);
    },
    [count, enter, fault, kit, plan, quiet, showFocus],
  );

  /** Starts over and runs the bench, without waiting, to where place `to` begins. */
  const jump = useCallback(
    (to: number) => {
      actions.load(fault, 1);
      actions.pause(true);
      if (to >= 0) {
        actions.ticks(Math.round(ARRIVE / TICK));
        for (let i = 0; i < Math.min(to, count); i += 1) actions.ticks(enter(i));
      }
      play(to);
    },
    [actions, count, enter, fault, play],
  );

  // The furnace runs while a place plays; when its time is up and the voice is done, the next place starts.
  useEffect(() => {
    if (!playing || !started) return;
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let rest = 0;
    const loop = (now: number) => {
      owed += ((now - last) / 1000) * TICKS_PER_SECOND;
      last = now;
      const n = Math.min(left.current, Math.floor(owed));
      if (n > 0) {
        actions.ticks(n);
        left.current -= n;
        owed -= n;
      }
      if (left.current <= 0 && voiceDone.current && at < count) {
        rest = rest || now;
        if (now - rest > 700) return play(at + 1);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [actions, at, count, play, playing, started]);

  useEffect(() => () => stopVoice(), []);

  const toggle = () => {
    if (!started) {
      setStarted(true);
      jump(-1);
      return;
    }
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
    } else {
      void audio.current?.play().catch(() => { voiceDone.current = true; });
      setPlaying(true);
    }
  };

  const dots = useMemo(() => Array.from({ length: count + 2 }, (_, i) => i - 1), [count]);
  const title = !started
    ? "Watch this call get solved"
    : at < 0
      ? "The call"
      : step
        ? kit.describeTest(step.test)
        : `Found it: ${fault.name.charAt(0).toLowerCase()}${fault.name.slice(1)}`;

  return (
    <section className={styles.watch} aria-live="polite" aria-label="Watch it solved">
      <p className={styles.watchTop}>
        <span>Watch it solved {"·"} {section}</span>
        {started && step ? <span>Step {at + 1} of {count}</span> : null}
      </p>
      <h2>{title}</h2>
      <p className={styles.watchWords}>
        {started
          ? words
          : VOICED.has(kit.id)
            ? "A tech's voice walks you through every test: where we check, why there, and what the reading means. Turn your sound on."
            : "Every test, step by step: where we check, why there, and what the reading means."}
      </p>
      <div className={styles.watchBar}>
        {started ? (
          <button type="button" aria-label="Back one step" disabled={at < 0} onClick={() => jump(at - 1)}>
            <ArrowLeft aria-hidden="true" size={18} />
          </button>
        ) : null}
        <button type="button" className={styles.watchPlay} onClick={toggle} disabled={!plan} data-cta={started ? undefined : "hvac-lab-watch-start"}>
          {!started ? (
            <>
              <Play aria-hidden="true" size={17} /> {plan ? "Start" : "Getting the call ready"}
            </>
          ) : playing ? (
            <>
              <Pause aria-hidden="true" size={17} /> Pause
            </>
          ) : (
            <>
              <Play aria-hidden="true" size={17} /> Play
            </>
          )}
        </button>
        {started && at < count ? (
          <button type="button" aria-label="Next step" onClick={() => jump(at + 1)}>
            <ArrowRight aria-hidden="true" size={18} />
          </button>
        ) : null}
        {started && at >= count ? (
          repaired ? (
            <button type="button" className={styles.watchGold} onClick={onTry} data-cta="hvac-lab-watch-try">
              <Wrench aria-hidden="true" size={16} /> Now you try one
            </button>
          ) : (
            <button
              type="button"
              className={styles.watchGold}
              onClick={() => {
                stopVoice();
                setPlaying(false);
                setRepaired(true);
                onFocus(null);
                onRepair();
              }}
            >
              Fix it and watch it run
            </button>
          )
        ) : null}
        <button type="button" aria-pressed={!quiet} aria-label={quiet ? "Turn the sound on" : "Turn the sound off"} onClick={onQuiet}>
          {quiet ? <VolumeX aria-hidden="true" size={17} /> : <Volume2 aria-hidden="true" size={17} />}
        </button>
      </div>
      {started ? (
        <ol className={styles.watchDots} aria-hidden="true">
          {dots.map((d) => (
            <li key={d} className={d <= at ? styles.on : ""} />
          ))}
        </ol>
      ) : null}
    </section>
  );
}
