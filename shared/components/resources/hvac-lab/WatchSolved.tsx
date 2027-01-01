"use client";

import { Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX, Wrench } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pointsOfTest } from "@/shared/lib/hvac-lab/engine/bench";
import { type AnyKit, type BaseFault, type BaseTest, callControls, type NodeId, type Point } from "@/shared/lib/hvac-lab/kit";
import { ARRIVE, RUN_FOR, TICK, type Walkthrough, planWalkthrough, restoreBefore } from "@/shared/lib/hvac-lab/walkthrough";
import { WALK_WORDS, closeWords, fillWords, voiceId } from "@/shared/lib/hvac-lab/walkthrough-words";
import { AC_WALK_WORDS } from "@/shared/lib/hvac-lab/ac/walkthrough-words";
import { HP_WALK_WORDS } from "@/shared/lib/hvac-lab/hp/walkthrough-words";
import { IP_WALK_WORDS } from "@/shared/lib/hvac-lab/ip/walkthrough-words";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";

type Fault = BaseFault;
/** Each unit's walkthrough script. Only the furnace's is recorded in the owner's voice so far; a unit still in testing
 * plays its words on screen (owner 2026-12-21: no voice until a unit is approved). */
const SCRIPTS: Readonly<Record<string, Readonly<Record<string, { readonly intro: string; readonly steps: readonly string[]; readonly live?: boolean }>>>> = { furnace: WALK_WORDS, ac: AC_WALK_WORDS, hp: HP_WALK_WORDS, ip: IP_WALK_WORDS };
const VOICED = new Set(["furnace"]);

/**
 * "Watch troubleshooting" (owner 2026-12-20, made to play like a video 2026-12-22: "it needs to jump into it better...
 * more like that video we made for our YouTube Shorts... it needs to just almost run through like a video").
 *
 * It opens on a title card and starts by itself. The picture glides to each test, the meter reading sits on the
 * picture, the words run along the bottom like captions, and a bar at the bottom shows every step like chapters on a
 * video. At the answer it fixes the unit, lets it run, and ends on "Start simulator". Each step runs the unit forward
 * the exact tenth-second ticks the plan ran, so the meter shows what the words describe.
 */

/** Tenth-second ticks per real second on screen: the unit runs at 4x while a step plays, faster once the words end. */
const TICKS_PER_SECOND = 40;
const CATCH_UP = 3;
/** The title card's least time on screen, a breath between steps, and how long the repaired unit runs before the end. */
const TITLE_MS = 2600;
const BREATH_MS = 300;
const RUN_FIXED_MS = 5200;
const WORDS_PER_SECOND = 2.9;
const VOICE = "/marketing/hvac-lab/walk/";

export type WalkActions = {
  readonly load: (fault: Fault | null, speed?: number) => void;
  readonly pause: (on: boolean) => void;
  readonly ticks: (n: number) => void;
  readonly placeTest: (test: Walkthrough["steps"][number]["test"]) => void;
  readonly setCall: (on: boolean) => void;
  readonly setToggle: (id: string, on: boolean) => void;
  readonly setControls: (controls: unknown) => void;
};

export type Focus = { readonly points: readonly Point[]; readonly nodes: readonly NodeId[] };

/** The written words for place `at` (-1 the arrival), with the plan's numbers filled in. "" where none are written. */
export function scriptWords(kit: AnyKit, fault: Fault, at: number, plan: Walkthrough | null): string {
  const w = SCRIPTS[kit.id]?.[fault.id];
  if (!w) return "";
  const text = at < 0 ? w.intro : (w.steps[at] ?? "");
  return w.live && plan && kit.wordTokens ? fillWords(text, kit.wordTokens(plan.steps, at, fault as never)) : text;
}

/** Puts the bench where place `to` begins: the leads on, the call cycled for a restart. Returns the ticks it runs. */
export function enterStep(plan: Walkthrough, to: number, actions: WalkActions, kit: AnyKit, fault: Fault): number {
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
}

/** What the voice says at each place in the call: -1 the arrival, 0..n-1 the steps, n the answer. */
function wordsAt(kit: AnyKit, fault: Fault, at: number, count: number, plan?: Walkthrough | null): string {
  if (at >= count) return closeWords(fault.name, fault.why);
  if (SCRIPTS[kit.id]?.[fault.id]) return scriptWords(kit, fault, at, plan ?? null);
  // No script yet (a unit still in testing): plain words from the plan itself.
  if (at < 0) return `The customer says: "${kit.complaint(fault)}" Let's work it from the start.`;
  const step = plan?.steps[at];
  return step ? `${kit.describeTest(step.test)}. Watch the meter while it runs.` : "";
}

/** The words cut into captions: whole sentences, long ones split at a comma, each with its share of the time. */
function captionsOf(text: string): { readonly line: string; readonly from: number }[] {
  const parts = (text.match(/[^.!?]+[.!?]+["\u201d]?|[^.!?]+$/g) ?? [text]).flatMap((s) => {
    const t = s.trim();
    if (t.split(" ").length <= 22) return [t];
    const cut = t.indexOf(", ", Math.floor(t.length / 2) - 20);
    return cut > 0 ? [t.slice(0, cut + 1), t.slice(cut + 2)] : [t];
  }).filter(Boolean);
  const total = parts.reduce((a, p) => a + p.split(" ").length, 0) || 1;
  let run = 0;
  return parts.map((line) => {
    const from = run / total;
    run += line.split(" ").length;
    return { line, from };
  });
}

type Stage = "title" | "play" | "fixed" | "end";

export function WatchSolved({
  fault, actions, quiet, onFocus, onRepair, onTry, onAnother, onQuiet,
}: {
  readonly fault: Fault;
  readonly actions: WalkActions;
  readonly quiet: boolean;
  readonly onFocus: (focus: Focus | null) => void;
  readonly onRepair: () => void;
  readonly onTry: () => void;
  readonly onAnother: () => void;
  readonly onQuiet: () => void;
}) {
  const kit = useKit();
  const [plan, setPlan] = useState<Walkthrough | null>(null);
  const [stage, setStage] = useState<Stage>("title");
  const [at, setAt] = useState(-1);
  const [playing, setPlaying] = useState(true);
  /** How far through the current place's words, 0 to 1 (drives the captions and the chapter bar). */
  const [through, setThrough] = useState(0);
  const [muted, setMuted] = useState(false);
  const left = useRef(0);
  const voiceDone = useRef(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  /** The words' own clock when there is no recording (or it is paused): ms spoken so far, and how long they take. */
  const clock = useRef({ spent: 0, length: 1 });
  /** When the current place finished (its run and its words), for the breath before the next one. */
  const doneAt = useRef(0);
  const opened = useRef(0);

  // Planning runs the whole call once on the bench's own engine, behind the title card.
  useEffect(() => {
    actions.pause(true);
    opened.current = performance.now();
    const id = window.setTimeout(() => setPlan(planWalkthrough(fault, kit)), 30);
    return () => window.clearTimeout(id);
  }, [actions, fault, kit]);

  const count = plan?.steps.length ?? 0;
  const section = (kit.sections as readonly { id: string; title: string }[]).find((x) => x.id === fault.section)?.title ?? "";
  const words = wordsAt(kit, fault, at, count, plan);
  const step = plan && at >= 0 && at < count ? plan.steps[at] : null;
  const voiced = VOICED.has(kit.id) && !quiet;

  const enter = useCallback((to: number): number => (plan ? enterStep(plan, to, actions, kit, fault) : 0), [actions, fault, kit, plan]);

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
  };

  /** Plays place `to` from its start: its words out loud (or on their own clock), the unit running. */
  const play = useCallback(
    (to: number) => {
      stopVoice();
      setAt(to);
      setThrough(0);
      left.current = enter(to);
      showFocus(to);
      voiceDone.current = false;
      const text = wordsAt(kit, fault, to, count, plan);
      clock.current = { spent: 0, length: (text.split(" ").length / WORDS_PER_SECOND) * 1000 };
      doneAt.current = 0;
      if (voiced) {
        const a = new Audio(VOICE + voiceId(text) + ".mp3");
        a.onended = () => { voiceDone.current = true; };
        a.onerror = () => { audio.current = null; };
        audio.current = a;
        // A phone may refuse sound that a tap didn't start: the captions carry on, and a tap on the sound key turns it on.
        a.play().then(() => setMuted(false)).catch(() => { audio.current = null; setMuted(true); });
      }
      setPlaying(true);
    },
    [count, enter, fault, kit, plan, showFocus, voiced],
  );

  /** Starts over and runs the bench, without waiting, to where place `to` begins. */
  const jump = useCallback(
    (to: number) => {
      actions.load(fault, 1);
      actions.pause(true);
      if (to >= 0) {
        actions.ticks(Math.round((kit.arrive ?? ARRIVE) / TICK));
        for (let i = 0; i < Math.min(to, count); i += 1) actions.ticks(enter(i));
      }
      setStage("play");
      play(to);
    },
    [actions, count, enter, fault, kit.arrive, play],
  );

  // The title card, then straight in: no button to find.
  useEffect(() => {
    if (!plan || stage !== "title") return;
    const id = window.setTimeout(() => jump(-1), Math.max(0, TITLE_MS - (performance.now() - opened.current)));
    return () => window.clearTimeout(id);
  }, [jump, plan, stage]);

  const fix = useCallback(() => {
    stopVoice();
    onFocus(null);
    onRepair();
    setStage("fixed");
    setPlaying(true);
  }, [onFocus, onRepair]);

  // The unit runs while a place plays; when its time is up and the words are done, the next place starts. The loop
  // reads the latest callbacks from a ref, so the bench redrawing doesn't restart its timing.
  const next = useRef<() => void>(() => {});
  useEffect(() => {
    next.current = () => (at < count ? play(at + 1) : fix());
  }, [at, count, fix, play]);
  useEffect(() => {
    if (!playing || stage !== "play") return;
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let shown = -1;
    const loop = (now: number) => {
      const dt = Math.min(250, now - last);
      last = now;
      // The words: the recording's own position, else their clock.
      const a = audio.current;
      let f: number;
      if (a && Number.isFinite(a.duration) && a.duration > 0) f = a.ended ? 1 : a.currentTime / a.duration;
      else if (a) f = 0;
      else {
        clock.current.spent += dt;
        f = clock.current.spent / clock.current.length;
      }
      if (f >= 1) voiceDone.current = true;
      const tenth = Math.min(1, Math.floor(f * 50) / 50);
      if (tenth !== shown) {
        shown = tenth;
        setThrough(tenth);
      }
      // The unit: real time at 4x, and quicker once the words are done so nobody waits on it.
      owed += (dt / 1000) * TICKS_PER_SECOND * (voiceDone.current ? CATCH_UP : 1);
      const n = Math.min(left.current, Math.floor(owed));
      if (n > 0) {
        actions.ticks(n);
        left.current -= n;
        owed -= n;
      }
      if (left.current <= 0 && voiceDone.current) {
        doneAt.current = doneAt.current || now;
        if (now - doneAt.current > BREATH_MS) return next.current();
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [actions, at, playing, stage]);

  // Fixed: the unit runs (the bench speeds it up), then the end card.
  useEffect(() => {
    if (stage !== "fixed") return;
    const id = window.setTimeout(() => setStage("end"), RUN_FIXED_MS);
    return () => window.clearTimeout(id);
  }, [stage]);

  useEffect(() => () => stopVoice(), []);

  const toggle = useCallback(() => {
    if (stage !== "play") return;
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
    } else {
      if (audio.current) void audio.current.play().catch(() => { audio.current = null; });
      setPlaying(true);
    }
  }, [playing, stage]);

  // Space pauses, like a video; the arrow keys skip a step.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("button, input, textarea")) return;
      if (e.key === " ") { e.preventDefault(); toggle(); }
      if (e.key === "ArrowRight" && stage === "play" && at < count) jump(at + 1);
      if (e.key === "ArrowLeft" && stage === "play" && at > -1) jump(at - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [at, count, jump, stage, toggle]);

  const caps = useMemo(() => captionsOf(words), [words]);
  const cap = [...caps].reverse().find((c) => c.from <= through) ?? caps[0];
  const sound = () => {
    if (quiet) return onQuiet();
    if (muted && stage === "play") {
      setMuted(false);
      // This tap may start sound: the current words again, from the top.
      const a = new Audio(VOICE + voiceId(words) + ".mp3");
      a.onended = () => { voiceDone.current = true; };
      audio.current = a;
      voiceDone.current = false;
      void a.play().catch(() => { audio.current = null; voiceDone.current = true; setMuted(true); });
      return;
    }
    onQuiet();
  };

  const places = count + 2; // the arrival, each step, the answer
  const label = step ? kit.describeTest(step.test) : at < 0 ? "Walking up to it" : "The answer";
  const solvedIn = count;

  return (
    <section className={styles.film} aria-label="Watch troubleshooting">
      {stage === "title" ? (
        <div className={styles.filmTitle} role="status">
          <p className={styles.filmKicker}>
            <Play aria-hidden="true" size={14} /> Watch troubleshooting {"\u00b7"} Call {kit.callNumber(fault.id)}
          </p>
          <h2>{"\u201c"}{kit.complaint(fault)}{"\u201d"}</h2>
          <p className={styles.filmSub}>{section ? `${section}. ` : ""}Watch a tech find it, one test at a time.</p>
          <i className={styles.filmLoad} aria-hidden="true" />
        </div>
      ) : null}

      {stage === "play" ? (
        <>
          <p className={`${styles.filmChip} ${at >= count ? styles.filmFound : ""}`} aria-live="polite">
            <span>{at < 0 ? "The call" : at < count ? `Step ${at + 1} of ${count}` : "Found it"}</span>
            <b>{at < count ? label : `${fault.name}`}</b>
          </p>
          <p className={styles.filmCaption} key={`${at}-${cap?.from ?? 0}`} aria-live="polite">
            {cap?.line ?? ""}
          </p>
        </>
      ) : null}

      {stage === "fixed" ? (
        <p className={`${styles.filmChip} ${styles.filmFound}`} role="status">
          <span>Fixed</span>
          <b>{kit.workingWords ?? "Repaired. Watch it run."}</b>
        </p>
      ) : null}

      {stage === "end" ? (
        <div className={styles.filmEnd} role="status">
          <p className={styles.filmKicker}>Solved in {solvedIn} {solvedIn === 1 ? "test" : "tests"}</p>
          <h2>{fault.name}</h2>
          <p className={styles.filmSub}>Now take one yourself. Same simulator, your meter, your call.</p>
          <div className={styles.filmActs}>
            <button type="button" className={styles.filmGo} onClick={onTry} data-cta="hvac-lab-watch-try">
              <Wrench aria-hidden="true" size={18} /> Start simulator
            </button>
            <button type="button" onClick={onAnother} data-cta="hvac-lab-watch-another">
              <Play aria-hidden="true" size={17} /> Watch another
            </button>
            <button type="button" onClick={() => jump(-1)} aria-label="Watch this one again">
              <RotateCcw aria-hidden="true" size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {stage === "play" || stage === "fixed" ? (
        <div className={styles.filmBar}>
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} disabled={stage !== "play"}>
            {playing ? <Pause aria-hidden="true" size={18} /> : <Play aria-hidden="true" size={18} />}
          </button>
          <ol className={styles.filmTrack} aria-label="Steps">
            {Array.from({ length: places }, (_, i) => i - 1).map((p) => {
              const fill = stage === "fixed" || p < at ? 1 : p === at ? through : 0;
              return (
                <li key={p}>
                  <button type="button" aria-label={p < 0 ? "The call" : p < count ? `Step ${p + 1}` : "The answer"} onClick={() => jump(p)} disabled={stage !== "play"}>
                    <i style={{ width: `${Math.round(fill * 100)}%` }} />
                  </button>
                </li>
              );
            })}
          </ol>
          {stage === "play" && at < count ? (
            <button type="button" onClick={() => jump(at + 1)} aria-label="Skip to the next step">
              <SkipForward aria-hidden="true" size={17} />
            </button>
          ) : null}
          <button type="button" onClick={sound} aria-pressed={!quiet && !muted} aria-label={quiet || muted ? "Turn the sound on" : "Turn the sound off"} className={muted && !quiet && VOICED.has(kit.id) ? styles.filmMuted : undefined}>
            {quiet || muted ? <VolumeX aria-hidden="true" size={17} /> : <Volume2 aria-hidden="true" size={17} />}
            {muted && !quiet && VOICED.has(kit.id) ? <span>Tap for sound</span> : null}
          </button>
        </div>
      ) : null}
    </section>
  );
}
