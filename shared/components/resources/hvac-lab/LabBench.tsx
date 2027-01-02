"use client";

import { AirVent, ArrowLeft, ArrowRight, Box, Cable, Check, ChevronDown, ChevronRight, CircuitBoard, Cog, Droplets, Fan, Flame, Gauge, House, Laptop, List, Lock, Maximize, MessageCircle, Minimize, Power, RotateCcw, SlidersHorizontal, Smartphone, Snowflake, Thermometer, Undo2, Volume2, VolumeX, Wind, X, Users } from "lucide-react";
import { createElement, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { LAB_RETURN_LABEL, type LabStage, labLabels, labLeftLabel, labAppStepLabel } from "@/shared/lib/hvac-lab/analytics";
import { runningApp } from "@/shared/components/pwa/running-app";
import type { Grade as AnyGrade } from "@/shared/lib/hvac-lab/engine/evidence";
import { SECTIONS } from "@/shared/lib/hvac-lab/faults";
import { type AnyKit, type BaseFault, callControls, type Hand, type NodeId, type Point } from "@/shared/lib/hvac-lab/kit";
import { FURNACE_KIT } from "@/shared/lib/hvac-lab/kits/furnace";
import type { PathStep, Try } from "@/shared/lib/hvac-lab/classSheet";
import { type Rank, careerOf, dayNumber, gameCall, liveStreak } from "@/shared/lib/hvac-lab/game";
import { levelsOf, markBest, markGame, markSolved, markToured, readProgress } from "@/shared/lib/hvac-lab/progress";
import { addLog, readPlayer, savePlayer } from "@/shared/lib/hvac-lab/player";
import { type Dare, dareLine } from "@/shared/lib/hvac-lab/dare";
import { CrewPanel, CrewToast, InviteSheet, useCrew } from "./LabCrew";
import { type CallScore, scoreCall } from "@/shared/lib/hvac-lab/score";
import { TOUR } from "@/shared/lib/hvac-lab/tour";
import { type Focus, WatchSolved } from "./WatchSolved";
import { FieldpieceMeter, isMeterMode } from "./FieldpieceMeter";
import { formatValue } from "./formatValue";
import { Instructor } from "./Instructor";
import { countAction } from "./labActions";
import { RayWalkthrough } from "./RayWalkthrough";
import { type Held, LockAndTag, AwayView, LockPanel, SwitchNow, fetchLockPictures, heldScreen, lockClose } from "./LockPanel";
import { type LabShop, type LabTool, toolsUsed } from "@/shared/lib/store/lab-tools";
import { type LockRecord, type LockState, type Zone, LOCK_START, lockMissed, lockPlan, lockRecord, metalPoint } from "@/shared/lib/hvac-lab/lockout";
import { pointsOfTest } from "@/shared/lib/hvac-lab/engine/bench";
import styles from "./lab.module.css";
import { LeadLayer } from "./LeadLayer";
import { fits, nearest, nodeOf, type Over, pointOf, wireWords } from "./link";
import { makeSound, type Sound } from "./sound";
import { Stage } from "./Stage";
import { hintMode, twoLead } from "@/shared/lib/hvac-lab/engine/bench";
import { type LogEntry, type Screen, type Hint, useBench } from "./useBench";
import { DIAGRAM_SIZE, type Note, WiringDiagram } from "./WiringDiagram";
import { ZoomBox } from "./ZoomBox";
import { AcWiringDiagram, AC_DIAGRAM_SIZE } from "./AcWiringDiagram";
import { KitContext, useKit } from "./kitContext";
import { HP_DIAGRAM_SIZE, HpWiringDiagram } from "./HpWiringDiagram";
import { MS_DIAGRAM_SIZE, MsWiringDiagram } from "./MsWiringDiagram";
import { GP_DIAGRAM_SIZE, GpWiringDiagram } from "./GpWiringDiagram";
import { BO_DIAGRAM_SIZE, BoWiringDiagram } from "./BoWiringDiagram";
import { RT_DIAGRAM_SIZE, RtWiringDiagram } from "./RtWiringDiagram";
import { acStage, ahStage, boStage, chStage, furnaceStage, gpStage, hpStage, ipStage, msStage, rtStage, wiStage } from "./units";
import { IP_DIAGRAM_SIZE, IpWiringDiagram } from "./IpWiringDiagram";
import { WI_DIAGRAM_SIZE, WiWiringDiagram } from "./WiWiringDiagram";
import { CH_DIAGRAM_SIZE, ChWiringDiagram } from "./ChWiringDiagram";
import { Stage3D } from "./Stage3D";
import { AH_DIAGRAM_SIZE, AhWiringDiagram } from "./AhWiringDiagram";

type ViewId = string;
type Fault = BaseFault;
type Diagnosis = string;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any unit's grade
type Grade = AnyGrade<any, any, any, any, any>;
import { CallChat } from "./CallChat";
import { CallReport } from "./CallReport";

export type LabMode = "help" | "solo" | "live" | "tour" | "watch";
/** The last day this browser opened a Lab call (for "came back another day"). */
const LAB_DAY_KEY = "altair_lab_day_v1";

type Sheet = "none" | "answer" | "result" | "arrive" | "again" | "tell" | "report";
type PhoneTab = "picture" | "wiring" | "readings";

const wordsOnly = (tool: string) => tool === "look" || tool === "code";
const entryValue = (e: LogEntry) => (wordsOnly(e.test.tool) ? "" : `${formatValue(e.test.tool, e.value)}${e.value === Infinity ? "" : ` ${e.unit}`}`);

/** Leads left on long enough to see a change show the whole range they saw. */
function entryRange(e: LogEntry): string | null {
  if (!e.span || e.span.to - e.span.from < 6 || wordsOnly(e.test.tool)) return null;
  const low = formatValue(e.test.tool, e.span.min);
  const high = formatValue(e.test.tool, e.span.max);
  const held = `${Math.round(e.span.to - e.span.from)} s`;
  return low === high ? `held ${held}, never changed` : `held ${held}, ${low} to ${high}`;
}

/**
 * What a reading showed while the leads stayed on, for the score report: one number, or the lowest and highest it
 * settled at. An igniter that got 120 volts and then lost them reads "0.0 to 119.7 V AC", not the 0.0 it ended on.
 */
function heldValue(e: LogEntry): string {
  const one = entryValue(e) || String(e.value);
  if (wordsOnly(e.test.tool) || !e.span || !Number.isFinite(e.span.min) || !Number.isFinite(e.span.max)) return one;
  const low = formatValue(e.test.tool, e.span.min);
  const high = formatValue(e.test.tool, e.span.max);
  return low === high ? one : `${low} to ${high} ${e.unit}`;
}

/** A computer or a wide tablet: the unit, the schematic and the meter are all on screen at once. */
const WIDE = "(min-width: 1021px)";
const watchWide = (onChange: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useWide = () => useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => true);

const NOWHERE: readonly Point[] = [];

/** The line icon beside each section in the side menu. A section not named here gets the control board's. */
const SECTION_ICONS: readonly (readonly [RegExp, typeof House])[] = [
  [/^(system|unit|roof|room|plant)$/, House],
  [/^(tstat|wall|thermostat|subbase)$/, Thermometer],
  [/^(power|switch|disconnect|disc|mcc)$/, Power],
  [/^(burner|burners|heat|top)$/, Flame],
  [/^(blower|fan|condenser|condensing)$/, Fan],
  [/^(compressor|compressors|comp)$/, Cog],
  [/^(valves|valve|side|td7)$/, Gauge],
  [/^(drive)$/, SlidersHorizontal],
  [/^(indoor|evaporator|sensor|filters|coils)$/, Snowflake],
  [/^(chwPump|cwPump|piping|oil|evap)$/, Droplets],
  [/^(intake|return|duct|mixing|economizer|inducer|outside)$/, Wind],
  [/^(terminals|terminalsIn)$/, Cable],
  [/^(head|inside|ah)$/, AirVent],
  [/^(remote)$/, Smartphone],
];
const sectionIcon = (id: string) => SECTION_ICONS.find(([re]) => re.test(id))?.[1] ?? CircuitBoard;

/** The equipment a call can be moved to from the bench's top bar. */
type UnitChoice = { readonly id: string; readonly name: string };

/** Readings as they are written on the schematic: the newest of each, where it was taken. */
function notesFrom(kit: AnyKit, log: readonly LogEntry[]): readonly Note[] {
  const seen = new Set<string>();
  const out: Note[] = [];
  for (const e of log) {
    const t = e.test as LogEntry["test"] & { readonly a?: NodeId; readonly b?: NodeId; readonly wire?: string; readonly port?: string };
    if (t.tool === "look" || t.tool === "temperature" || typeof e.value !== "number") continue;
    const k = JSON.stringify(t);
    const two = typeof t.a === "string" && typeof t.b === "string";
    const at =
      two ? (t.a as NodeId) : t.tool === "amps" && t.wire ? kit.wires[t.wire]?.ends[0] : t.tool === "microamps" ? kit.nearNodes({ kind: "flame" })[0] : t.port ? kit.nearNodes({ kind: "port", port: t.port })[0] : undefined;
    if (!at) continue;
    if (seen.has(k) || out.some((n) => n.at === at)) continue;
    seen.add(k);
    const unit = ({ volts: " V", ohms: " \u03a9", amps: " A", microamps: " \u00b5A", microfarads: " \u00b5F", vdc: " V DC", pressure: kit.id === "furnace" ? " in." : " psi" } as Record<string, string>)[t.tool] ?? "";
    out.push({
      id: e.id, at, to: two ? (t.b as NodeId) : null, words: e.value === Infinity ? "OL" : `${formatValue(t.tool, e.value)}${unit}`,
      tone: t.tool !== "volts" ? "plain" : e.value > 60 ? "hot" : e.value > 3 ? "low" : "dead", newest: out.length === 0,
    });
    if (out.length === 10) break;
  }
  return out;
}

const noPick = () => {};

/** The schematic key's line voltage, as each unit is really fed (null: nothing on the drawing is over 24 volts). */
const LINE_VOLTS: Readonly<Record<string, string | null>> = {
  furnace: "120 V", bo: "120 V", ac: "240 / 120 V", hp: "240 / 120 V", ms: "240 / 120 V", gp: "240 / 120 V", rt: "208 / 120 V", wi: "208 / 120 V", ch: "480 / 277 / 120 V", ah: "480 / 277 V", ip: null,
};
/** Can this device draw the 3D view? (Without WebGL the bench opens on the pictures.) */
function drawsWebgl(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** What a unit with a fault isn't doing: "Something else is keeping this boiler from heating." */
const doing = (missing: string) => (missing === "heat" ? "heating" : missing === "air" ? "moving air" : /cool|cold/.test(missing) ? "cooling" : "working right");

export function LabBench(props: { readonly kit?: AnyKit; readonly fault: Fault | null; readonly mode: LabMode; readonly onClose: () => void; readonly onAnother: () => void; readonly onTry?: () => void; /** This is the Call of the Day. */ readonly daily?: boolean; /** A class sheet is waiting for this call's result. */ readonly onFinished?: (t: Try) => void; /** The score a friend dared this player to beat on this call. */ readonly dare?: Dare; /** The call is being worked by a crew in a room: readings are shared. */ readonly crew?: boolean; /** Other equipment the learner can switch to, when a switch makes sense. */ readonly units?: readonly UnitChoice[]; readonly onUnit?: (unit: string) => void; /** Opens a room on this call, as it stands, so someone can be invited into it. */ readonly onInvite?: () => void; /** Amazon links for the report's tools. */ readonly shop?: LabShop }) {
  const kit = props.kit ?? FURNACE_KIT;
  return (
    <KitContext.Provider value={kit}>
      <Bench {...props} kit={kit} />
    </KitContext.Provider>
  );
}

function Bench({ kit, fault, mode, onClose, onAnother, onTry, daily = false, onFinished, dare, crew = false, units, onUnit, onInvite, shop }: { readonly kit: AnyKit; readonly fault: Fault | null; readonly mode: LabMode; readonly onClose: () => void; readonly onAnother: () => void; readonly onTry?: () => void; /** This is the Call of the Day. */ readonly daily?: boolean; /** A class sheet is waiting for this call's result. */ readonly onFinished?: (t: Try) => void; readonly dare?: Dare; readonly crew?: boolean; readonly units?: readonly UnitChoice[]; readonly onUnit?: (unit: string) => void; readonly onInvite?: () => void; readonly shop?: LabShop }) {
  const furnace = kit.id === "furnace";
  const spec = useMemo(
    () => (furnace ? furnaceStage(WiringDiagram, DIAGRAM_SIZE) : kit.id === "hp" ? hpStage(HpWiringDiagram, HP_DIAGRAM_SIZE) : kit.id === "ms" ? msStage(MsWiringDiagram, MS_DIAGRAM_SIZE) : kit.id === "gp" ? gpStage(GpWiringDiagram, GP_DIAGRAM_SIZE) : kit.id === "bo" ? boStage(BoWiringDiagram, BO_DIAGRAM_SIZE) : kit.id === "rt" ? rtStage(RtWiringDiagram, RT_DIAGRAM_SIZE) : kit.id === "wi" ? wiStage(WiWiringDiagram, WI_DIAGRAM_SIZE) : kit.id === "ip" ? ipStage(IpWiringDiagram, IP_DIAGRAM_SIZE) : kit.id === "ch" ? chStage(ChWiringDiagram, CH_DIAGRAM_SIZE) : kit.id === "ah" ? ahStage(AhWiringDiagram, AH_DIAGRAM_SIZE) : acStage(AcWiringDiagram, AC_DIAGRAM_SIZE)),
    [furnace, kit.id],
  );
  const { screen, actions, grade, hint } = useBench(kit, fault, mode === "tour" ? 1 : 4);
  const [view, setView] = useState<ViewId>(mode === "tour" ? TOUR[0].view : (spec.start ?? spec.home));
  // The 3D view, for units with a model (the air handler): it opens in 3D (owner 2027-01-01: "you have to click 3D and
  // that can make people leave right away"), unless the device can't draw it or the link says &3d=0. The 3D tab on
  // the section row switches back to the pictures.
  const [can3d] = useState(() => Boolean(spec.model3d));
  const [in3d, setIn3d] = useState(() => can3d && new URLSearchParams(window.location.search).get("3d") !== "0" && drawsWebgl());
  // The service tool (a laptop on the controller), for units that have one: private for now, from a link with &tool=1.
  const [canTool] = useState(() => Boolean(spec.serviceTool));
  const [toolOpen, setToolOpen] = useState(false);
  // A screen up close (the drive's keypad, the operator display), for units that draw them (owner 2027-01-02).
  const [lookIn, setLookIn] = useState<"display" | "keypad" | null>(null);
  // The customer's phone call first (each kit has its own; a unit in testing has no recorded voices yet).
  const [sheet, setSheet] = useState<Sheet>(fault && mode !== "watch" ? "arrive" : "none");
  // Inviting someone into this call (2027-01-02): the room's key and the ways to send it, over the bench.
  const [inviting, setInviting] = useState(false);
  const [guess, setGuess] = useState("");
  const [told, setTold] = useState("");
  const [pick, setPick] = useState<Diagnosis | null>(null);
  const [result, setResult] = useState<Grade | null>(null);
  const [shown, setShown] = useState(false);
  const [tip, setTip] = useState<Hint | null>(null);
  // The first step Ray offered on his own (Instructor.tsx); it stays lit until the first reading.
  const [offered, setOffered] = useState<Hint | null>(null);
  const [suspects, setSuspects] = useState<{ readonly left: number; readonly cut: number } | null>(null);
  const [showSuspects, setShowSuspects] = useState(mode === "help");
  const [showCodes, setShowCodes] = useState(true);
  const [showPower, setShowPower] = useState(mode === "tour");
  // The schematic's zoom buttons go in its heading on a computer (a phone keeps them in the drawing's empty corner).
  const [paperKeys, setPaperKeys] = useState<HTMLElement | null>(null);
  const wide = useWide();
  // The section tabs and the start-up signs share a row while both fit. A unit with more tabs than the row holds (the
  // heat pump's 13 on a 1536 wide screen) gets them on a row of their own, so no tab hides behind the fade.
  const bar = useRef<HTMLDivElement>(null);
  const [crowded, setCrowded] = useState(false);
  useEffect(() => {
    const row = bar.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const across = (list: Element | undefined) => (list ? [...list.children].reduce((n, c) => n + c.getBoundingClientRect().width + 4, 0) : 0);
    const check = () => setCrowded(across(row.children[0]) + across(row.children[1]) + 16 > row.clientWidth);
    const watch = new ResizeObserver(check);
    watch.observe(row);
    check();
    return () => watch.disconnect();
  }, [kit.id]);
  const [showLog, setShowLog] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  // The sound switch is the player's own setting: it is remembered for the next call.
  const [quiet, setQuietNow] = useState(() => readPlayer().quiet);
  const setQuiet = (on: boolean) => {
    setQuietNow(on);
    savePlayer({ quiet: on });
  };
  const [tab, setTab] = useState<PhoneTab>("picture");
  const [step, setStep] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const f = screen.s;
  const partsNow = useMemo(() => (screen.fixed ? kit.goodParts : fault ? kit.unit.partsFor(fault) : kit.goodParts), [fault, kit, screen.fixed]);
  const stop = mode === "tour" ? TOUR[step] : null;
  // "Watch it solved": the bench is driven by the walkthrough, and what it is testing glows.
  const watch = mode === "watch" && fault ? fault : null;
  const [focus, setFocus] = useState<Focus | null>(null);
  // "Watch me solve it": Ray works this call in front of them, from inside it (RayWalkthrough.tsx).
  const [rayOn, setRayOn] = useState(false);
  const ray = rayOn && fault ? fault : null;
  /** Something else has the leads. */
  const driven = watch ?? ray;
  const showFocus = useCallback((next: Focus | null) => {
    setFocus(next);
    const first = next?.points[0];
    if (first) setView(first.view);
  }, []);

  useEffect(() => {
    root.current?.focus();
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, []);

  useEffect(() => {
    if (!stop) return;
    const id = window.setTimeout(() => {
      actions.goTo(stop.phase, stop.seconds, stop.call);
      actions.placeTest(stop.test);
      setView(stop.view);
    }, 0);
    return () => window.clearTimeout(id);
  }, [actions, stop]);

  // Counting suspects takes a moment, so it waits until the leads have settled.
  const visible = screen.log.filter((e) => !e.quiet);
  const newest = visible[0]?.id ?? 0;
  useEffect(() => {
    if (!showSuspects || mode === "tour" || screen.fixed) return;
    const id = window.setTimeout(() => {
      const g = grade();
      const cut = [...g.steps].reverse().find((s) => s.ruledOut > 0 && (s.reading as LogEntry).id >= newest)?.ruledOut ?? 0;
      setSuspects({ left: g.suspects.length, cut });
    }, newest ? 500 : 2500);
    return () => window.clearTimeout(id);
  }, [grade, mode, newest, screen.fixed, showSuspects, f.phase]);

  // ------------------------------------------------------------------- the call report
  // Kept in refs: nothing on screen changes while they count.
  const [opened] = useState(() => Date.now());
  const labelOf = (d: string) => (kit.diagnoses as Record<string, { label: string } | undefined>)[d]?.label;
  const wrongs = useRef<Diagnosis[]>([]);
  const hintsUsed = useRef(0);
  const hinted = useRef(new Set<string>());
  const peeked = useRef(false);
  const solved = useRef<{ readonly seconds: number; readonly proven: boolean; readonly readings: number } | null>(null);
  const [report, setReport] = useState<{ readonly score: CallScore; readonly best: number | null; readonly readings: number; readonly wrong: number; readonly hints: number; readonly daily?: { readonly streak: number }; readonly rankUp: Rank | null; readonly tools: readonly LabTool[] } | null>(null);
  // The rank when the call came in: the report celebrates a step up made on this call.
  const [rankBefore] = useState(() => careerOf(readProgress().solved).rank.id);
  const path = useRef<readonly PathStep[]>([]);
  /** The tool behind each reading, for the list on the report. */
  const inHand = useRef<readonly string[]>([]);
  // Lockout before the repair (2026-12-24). Watch, the tour and the live mode go straight on.
  const plan = useMemo(() => (fault && (mode === "help" || mode === "solo") ? lockPlan(kit.id, fault) : null), [fault, kit.id, mode]);
  const [safe, setSafe] = useState<Zone | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [lockOn, setLockOn] = useState(false);
  // Standing at a disconnect away from the unit: over this section's picture, until the leads go on or another section is opened.
  const [awayAt, setAwayAt] = useState<string | null>(null);
  const [backOn, setBackOn] = useState(false);
  const lockout = useRef<{ readonly done: boolean; readonly missed: readonly string[]; readonly record: LockRecord } | null>(null);
  const flipSwitch = useRef<(() => void) | null>(null);
  // The power switches that were on when this player began to make it safe: on a crew's shared unit they go back on
  // with the repair, so the rest of the crew isn't left with a dead unit.
  const powerWas = useRef<readonly string[]>([]);
  const scoreNow = () => {
    const s = solved.current ?? { seconds: (Date.now() - opened) / 1000, proven: false, readings: 0 };
    return { s, score: scoreCall({ wrong: wrongs.current, labelOf, hints: hintsUsed.current, proven: s.proven, unsafe: screen.unsafe, shown: peeked.current, seconds: s.seconds, ...(lockout.current ? { lockout: lockout.current } : {}) }) };
  };
  // A class sheet keeps the try the moment it's settled (right, or looked up), once per call: it used to wait for
  // "Make the repair", so a proven call was lost when the student went straight to the next one.
  // The repair sends it once more, with the lockout: the same try (its time) is replaced.
  const handedIn = useRef<number | null>(null);
  const handIn = (repairing = false) => {
    if (!onFinished || (handedIn.current !== null && !repairing) || !fault) return;
    handedIn.current ??= Date.now();
    const { s, score } = scoreNow();
    onFinished({ ...(plan?.kind !== "lock" ? { lockout: null } : lockout.current ? { lockout: lockout.current.record } : {}), at: handedIn.current, points: score.points, proven: s.proven, seconds: Math.round(s.seconds), hints: hintsUsed.current, unsafe: screen.unsafe, wrong: wrongs.current.map((d) => labelOf(d) ?? d), found: fault.name, path: path.current });
  };
  const openReport = () => {
    if (!fault) return;
    if (!report) {
      const { s, score } = scoreNow();
      const best = score.points === null ? null : markBest(fault.id, score.points);
      // The player's own log of finished calls (their card shows the last few, with a way to run one again).
      if (counted && gameCall(fault.id)) addLog({ id: fault.id, unit: kit.id, call: callNo, points: score.points, proven: s.proven, seconds: Math.round(s.seconds), day: dayNumber() });
      const { rank } = careerOf(readProgress().solved);
      const proved = daily && s.proven && !peeked.current ? { streak: liveStreak(readProgress().streak, dayNumber()) } : undefined;
      setReport({ score, best, readings: s.readings, wrong: wrongs.current.length, hints: hintsUsed.current, daily: proved, rankUp: rank.id === rankBefore ? null : rank, tools: toolsUsed(kit.id, inHand.current, lockout.current?.done === true) });
    }
    if (sheet !== "report" && counted) sendLab("report", kit.id, callNo);
    setSheet("report");
  };

  // ------------------------------------------------------------------- measuring
  // What people do inside a call, so we can see where they get stuck (2026-12-17). Labels are fixed
  // slugs from this file: the mode, never anything the visitor typed. One "first reading" per call.
  const firstReading = useRef(false);
  // 2026-12-22 (owner: "track what's keeping people on the system, if they get stuck, if they're solving them"):
  // every step of a call also goes out with its unit and call number (shared/lib/hvac-lab/analytics.ts).
  const callNo = fault ? kit.callNumber(fault.id) : 0;
  const counted = Boolean(fault) && mode !== "tour" && mode !== "watch";
  // A crew in a room works this call together, on one unit: a switch one flips, all see; readings cross between them
  // and count as proof for all (LabCrew.tsx).
  const toolModes = useMemo(() => (kit.tools as readonly { readonly mode: string }[]).map((t) => t.mode), [kit]);
  const mates = useCrew({ on: crew && counted, unit: kit.id, call: callNo, tools: toolModes, log: screen.log, adopt: actions.adopt, bench: actions, noun: kit.noun, switches: kit.toggles });
  const sendLab = useCallback(
    (...args: Parameters<typeof labLabels>) => {
      for (const label of labLabels(...args)) trackEngagement("calculator_used", label, { repeat: true });
      // Inside the installed Lab app, the step is counted once more under the app's own name (lab-app-<step>).
      if (runningApp() === "lab") trackEngagement("calculator_used", labAppStepLabel(args[0]), { repeat: true });
    },
    [],
  );
  useEffect(() => {
    trackEngagement("calculator_used", `lab-start-${mode}`, { repeat: true });
    if (fault && mode !== "tour") sendLab("open", kit.id, callNo, { mode });
    // Came back on a later day: once a day, from a browser that played the Lab before (only the day is kept).
    if (fault && mode !== "tour") {
      try {
        const now = new Date();
        const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
        const last = window.localStorage.getItem(LAB_DAY_KEY);
        if (last && last !== today) trackEngagement("calculator_used", LAB_RETURN_LABEL, { repeat: true });
        if (last !== today) window.localStorage.setItem(LAB_DAY_KEY, today);
      } catch {
        // Storage blocked: nothing to compare with.
      }
    }
  }, [mode, fault, kit.id, callNo, sendLab]);
  // (The player's own first reading: a crew mate's readings in the notebook don't count as this player taking one.)
  const ownReadings = visible.filter((e) => !e.from).length;
  useEffect(() => {
    if (firstReading.current || ownReadings === 0 || mode === "tour") return;
    firstReading.current = true;
    trackEngagement("calculator_used", `lab-first-reading-${mode}`, { repeat: true });
    if (counted) sendLab("read1", kit.id, callNo, { seconds: (Date.now() - opened) / 1000 });
  }, [mode, ownReadings, counted, kit.id, callNo, opened, sendLab]);

  // Where someone was when they closed the page in the middle of a call (once per call).
  const where = useRef<LabStage>("call");
  useEffect(() => {
    where.current = sheet === "report" ? "report" : screen.fixed ? "repaired" : sheet === "answer" || sheet === "result" ? "answer" : sheet === "arrive" || sheet === "again" ? "call" : "reading";
  }, [sheet, screen.fixed]);
  useEffect(() => {
    if (!counted) return;
    let sent = false;
    const leave = () => {
      if (sent) return;
      sent = true;
      trackEngagement("calculator_used", labLeftLabel(where.current, kit.id, callNo), { repeat: true });
    };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [counted, kit.id, callNo]);

  // ------------------------------------------------------------------- sound
  const sound = useRef<Sound | null>(null);
  const rang = useRef(false);
  useEffect(() => {
    if (quiet || typeof AudioContext === "undefined") return;
    const s = makeSound(kit.loops);
    sound.current = s;
    // The phone rings when the call comes in (once, when the bench opens).
    if (!rang.current) {
      rang.current = true;
      s.play("ring");
    }
    const wake = () => s.wake();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      sound.current = null;
      s.close();
    };
  }, [kit.loops, quiet]);
  useEffect(() => sound.current?.update(screen.hold || (sheet !== "none" && sheet !== "tell") ? null : kit.soundMix(f)), [f, kit, screen.hold, sheet]);
  // A meter beep for each new reading (not the ones the bench keeps quietly).
  const heard = useRef(0);
  useEffect(() => {
    if (visible.length > heard.current) sound.current?.play("beep");
    heard.current = visible.length;
  }, [visible.length]);

  useEffect(() => {
    if (sheet === "result" && plan?.kind === "lock") fetchLockPictures(kit, plan.zone);
  }, [kit, plan, sheet]);
  const lockSound = useCallback((cue: "touch" | "beep" | "correct") => (cue === "touch" ? sound.current?.touch() : sound.current?.play(cue)), []);

  // Nothing runs while the technician is reading or writing, except at the very end.
  // In "Watch it solved" the walkthrough moves the furnace itself, until the repair.
  useEffect(() => actions.pause((Boolean(driven) && !screen.fixed) || (sheet !== "none" && sheet !== "tell")), [actions, sheet, driven, screen.fixed]);

  // ------------------------------------------------------------- hands on the unit
  // A second press on the same spot takes its lead off, so a double-click put a lead on and took it straight back off
  // (owner 2027-01-01: "the leads keep falling off when you put them on things"). The same spot and hand again within
  // half a second is the one press.
  const lastPick = useRef<{ id: string; hand: Hand; at: number } | null>(null);
  const pickPoint = useCallback(
    (id: string, hand: Hand) => {
      const now = performance.now();
      const was = lastPick.current;
      lastPick.current = { id, hand, at: now };
      if (was && was.id === id && was.hand === hand && now - was.at < 500) return;
      setHeld(null);
      actions.pick(id, hand);
      sound.current?.touch();
      // Reading a screen the unit can show up close opens it, live, over the bench.
      const p = (kit.points as readonly Point[]).find((q) => q.id === id);
      if (spec.screens && p?.spot.kind === "readout" && (p.spot.item === "display" || p.spot.item === "keypad")) setLookIn(p.spot.item);
    },
    [actions, kit.points, spec.screens],
  );
  const pickNode = useCallback(
    (node: NodeId, hand: Hand) => {
      const p = pointOf(kit, node, view);
      if (!p) return;
      setView(p.view);
      pickPoint(p.id, hand);
    },
    [kit, pickPoint, view],
  );
  const openPart = useCallback((node: NodeId) => { const p = pointOf(kit, node, view); if (p) setView(p.view); }, [kit, view]);
  /** A click on the schematic puts the next lead there, and the furnace turns to show it. */
  const tapPaper = useCallback(
    (x: number, y: number, hand: Hand) => {
      const paper = root.current?.querySelector("[data-paper]");
      const hit = paper ? nearest(paper, "[data-node]", x, y, hand === "finger" ? 30 : 15) : null;
      if (hit?.el.dataset.node) return pickNode(hit.el.dataset.node as NodeId, hand);
      const part = document.elementsFromPoint(x, y).find((el) => el instanceof SVGElement && el.dataset.part) as SVGElement | undefined;
      if (part?.dataset.part) openPart(part.dataset.part as NodeId);
    },
    [openPart, pickNode],
  );
  const tapThrough = useCallback(
    (x: number, y: number, hand: Hand) => {
      const stage = root.current?.querySelector("[data-stage]");
      const hit = stage ? nearest(stage, "[data-spot][data-fits]", x, y, hand === "finger" ? 34 : 24, stage.getBoundingClientRect()) : null;
      if (hit?.el.dataset.spot) pickPoint(hit.el.dataset.spot, hand);
      else tapPaper(x, y, hand);
    },
    [pickPoint, tapPaper],
  );
  const dropLead = useCallback(
    (lead: "red" | "black", id: string | null) => {
      const p = id ? ((kit.points as readonly Point[]).find((q) => q.id === id) ?? null) : null;
      setHeld(null);
      if (p) {
        setView(p.view);
        sound.current?.touch();
      }
      actions.putLead(lead, id);
    },
    [actions, kit.points],
  );

  /** Each new test he points to costs once: asking again, or "you have enough", is free (2026-12-24: being walked
   *  through a two-reading call counted as four hints). Says whether this one was charged. */
  const chargeHint = (next: Hint): boolean => {
    const key = JSON.stringify(next.test);
    if (!next.free && !hinted.current.has(key)) {
      hinted.current.add(key);
      hintsUsed.current += 1;
      return true;
    }
    return false;
  };

  /** Says what to test next, turns to the picture that shows it and lights up the points. `follow`: Ray's next step
   *  after a reading in a walkthrough, which lights the points but leaves the leads, the tool and the picture alone. */
  const askHint = (byInstructor = false, follow = false): Hint => {
    if (counted) sendLab("hint", kit.id, callNo);
    const next = hint();
    chargeHint(next);
    // The instructor says it himself; the banner is for the plain hint button.
    setTip(byInstructor ? null : next);
    // The tool the test uses comes to hand, so its places show and it reads what the hint is about. Never at the cost
    // of leads already on something (owner 2027-01-01: "the leads keep falling off"): a walkthrough switched to the
    // screens after every reading, and a tool change takes both leads off. Between two-lead tools (volts and ohms)
    // the leads stay, so that switch still happens; otherwise "Put my leads there" brings the tool.
    const tool = next.test ? hintMode(kit, next.test, screen.mode) : screen.mode;
    // (Meter leads only: a screen read or a look is done once it's read, so the next tool may come to hand.)
    const leadsOn = twoLead(kit, screen.mode) && Boolean(screen.red || screen.black);
    const keeps = twoLead(kit, tool) && twoLead(kit, screen.mode);
    if (tool !== screen.mode && (!leadsOn || keeps)) actions.setMode(tool);
    const first = next.points[0];
    if (!first) return next;
    if (follow && leadsOn) return next;
    if (!next.points.some((p) => p.view === view)) setView(first.view);
    setTab("picture");
    return next;
  };
  /** Ray speaking up: lights the first step, and leaves the tool and the picture where they are. (He used to bring the
   *  step's tool to hand on his own, 20 seconds in: the tool changed under a player about to tap a terminal, the marks
   *  went away and the tap moved the camera instead. QA 2027-01-01.) "Show me there" brings it. */
  const speakUp = (): Hint => {
    const next = hint();
    setOffered(next);
    countAction("ray-spoke");
    return next;
  };
  /** Taking him up on it is a hint like any other. */
  const takeOffer = (h: Hint) => {
    countAction("ray-placed");
    if (chargeHint(h) && counted) sendLab("hint", kit.id, callNo);
  };
  /** Ray works the whole call while they watch. Seeing it solved proves nothing of their own. */
  const watchRay = () => {
    peeked.current = true;
    countAction("ray-solved");
    setSheet("none");
    setTip(null);
    setOffered(null);
    setSafe(null);
    setToolOpen(false);
    setShowPower(true);
    setView(spec.home);
    setTab("picture");
    setRayOn(true);
  };
  /** Hands the bench back with his readings on it and the unit the way the call left it. */
  const takeOver = () => {
    setRayOn(false);
    setFocus(null);
    if (fault) actions.setControls(callControls(kit, fault));
    actions.setSpeed(4);
    actions.pause(false);
    setTab("picture");
  };
  /** The instructor's "put my leads there": the step's test placed, on its picture. */
  const placeHint = (h: Hint) => {
    if (!h.test) return;
    actions.placeTest(h.test);
    const first = h.points[0];
    if (first && first.view !== view) setView(first.view);
    setTab("picture");
  };
  // The log is newest first (QA 2026-12-24: reading its last entry, the instructor only ever saw the first reading).
  // (The player's own last reading: the instructor talks about what they just measured, not what a crew mate did.)
  const lastRead = visible.find((e) => !e.from) ?? null;
  const latest = useMemo(() => {
    const newest = lastRead;
    if (!newest) return null;
    const pts = pointsOfTest(kit, newest.test as never);
    const leads = { red: pts[0] ?? null, black: pts[1] ?? null };
    const value = newest.value as number | string | null;
    const text = typeof value === "string";
    const words = text ? value.replace(/\.\s*$/, "") : `${formatValue(newest.test.tool, value)}${value === Infinity ? "" : ` ${newest.unit}`} (${newest.label})`;
    return { id: newest.id, words, text, meaning: kit.meaning(newest.test.tool, value, leads) };
  }, [kit, lastRead]);
  const pointing = offered && !ownReadings && !screen.fixed ? offered : null;
  const shownStep = tip ?? pointing;
  const marked = useMemo(() => new Set(stop ? [] : shownStep?.points.filter((p) => p.id !== screen.red?.id && p.id !== screen.black?.id).map((p) => p.id)), [screen.black?.id, screen.red?.id, stop, shownStep]);
  /** The places on the whole-unit picture that lead to the step being pointed at. */
  const places = useMemo(() => new Set<string>(stop ? [] : shownStep?.points.map((p) => p.view)), [stop, shownStep]);
  const hintNodes = tip?.points.flatMap((p) => (p.spot.kind === "terminal" ? [p.spot.node] : []));

  const close = () => setSheet("none");
  const openAnswer = () => {
    actions.pause(true);
    setSheet("answer");
  };
  const backToWork = () => {
    actions.pause(false);
    close();
  };
  const submit = () => {
    const g = grade();
    setResult(g);
    setShown(false);
    mates.announce(pick === fault?.answer, g.proven);
    // Looking at the answer and then naming it proves nothing: no progress, no rank, and it comes back for another try.
    const proved = pick === fault?.answer && g.proven && !peeked.current;
    if (fault && pick === fault.answer) markSolved(fault.id, proved);
    // A call not proven comes back in 2 days; the Call of the Day's streak counts proofs only (2026-12-21). Only calls on
    // the public Lab play the game.
    if (fault && mode !== "tour" && mode !== "watch" && gameCall(fault.id)) markGame(fault.id, proved, dayNumber(), daily);
    inHand.current = g.steps.filter((x) => !(x.reading as LogEntry).quiet).map((x) => (x.reading as LogEntry).test.tool);
    path.current = g.steps
      .filter((x) => !(x.reading as LogEntry).quiet)
      .map((x) => {
        const e = x.reading as LogEntry;
        return { label: e.label, value: heldValue(e), out: x.out.map((o) => (o as Fault).name), showed: kit.evidence.isAbnormal(x.reading as never) };
      });
    if (fault && pick && pick !== fault.answer) wrongs.current = [...wrongs.current, pick];
    if (fault && pick === fault.answer) solved.current = { seconds: (Date.now() - opened) / 1000, proven: g.proven, readings: g.steps.filter((x) => !(x.reading as LogEntry).quiet).length };
    if (fault && pick === fault.answer) handIn();
    if (fault) trackEngagement("calculator_used", pick === fault.answer ? (g.proven ? "lab-right-proven" : "lab-right-unproven") : "lab-wrong", { repeat: true });
    if (counted && pick === fault?.answer) sendLab("solved", kit.id, callNo, { proven: g.proven, seconds: (Date.now() - opened) / 1000, readings: solved.current?.readings ?? 0 });
    else if (counted && pick) sendLab("wrong", kit.id, callNo, { answer: pick });
    if (fault) sound.current?.play(pick === fault.answer ? "correct" : "wrong");
    setSheet("result");
  };

  /** Hands go in: the lockout is kept, the part is changed, and the unit runs. */
  const repair = (zone: Zone | null, s: LockState) => {
    if (zone) {
      const missed = lockMissed(zone, s);
      lockout.current = { done: missed.length === 0, missed, record: lockRecord(zone, s) };
      if (missed.length === 0) trackEngagement("calculator_used", "lab-lockout-done", { repeat: true });
      handIn(true);
    }
    setBackOn(lockOn);
    setSafe(null);
    setHeld(null);
    setLockOn(false);
    if (mates.live) {
      // This player's lock comes off first; the power goes back on unless a mate's lock is still on it.
      actions.setLock([]);
      for (const id of powerWas.current) actions.setToggle(id, true);
    }
    actions.repair();
    // Straight to the heat: the customer is waiting.
    actions.setSpeed(12);
    setTab("picture");
    setShowLog(false);
    actions.pause(false);
    setTip(null);
    setView(spec.home);
    close();
  };
  const makeSafe = (zone: Zone) => {
    powerWas.current = (kit.toggles as readonly { id: string; on: (c: unknown) => boolean }[]).filter((t) => t.id !== "call" && t.on(screen.controls)).map((t) => t.id);
    actions.clearLeads();
    actions.setLift(false);
    actions.setHold(false);
    actions.setMode("volts");
    actions.pause(false);
    setTip(null);
    setTab("picture");
    setShowLog(false);
    const first = zone.lock?.view ?? zone.pairs.map((p) => pointOf(kit, p.a, view)?.view).find(Boolean) ?? view;
    setView(first);
    setAwayAt(zone.away ? first : null);
    setSafe(zone);
    close();
  };
  // A crew mate's lock on this call's disconnect (it is one unit): on the picture, on the tray, and in this player's own
  // lockout, where it keeps the switch off until every lock is off.
  const crewZone = plan?.kind === "lock" ? plan.zone : null;
  const mateHolders = crewZone ? [...new Set(crewZone.off.flatMap((id) => screen.locked[id] ?? []))].filter((h) => h !== "me") : [];
  const mateLock = mates.lockWords(mateHolders);
  // While it is being made safe, the meter and the leads show what the panel put them on.
  const bench = safe ? heldScreen(kit, screen, partsNow, held) : screen;
  const redNode = nodeOf(bench.red);
  const blackNode = nodeOf(bench.black);
  const done = screen.fixed && kit.working(f);
  // Owner 2026-12-20: "people may get stuck without knowing how to reset the unit". A locked-out board waits
  // for the power or the call to be cycled; say so on the picture, with one button that does it.
  // A tripped breaker is for the tech to find at the panel: no "reset the power" banner over the picture for it.
  const breakerTripped = Boolean((f as { tripped?: boolean }).tripped || (f as { ahTripped?: boolean }).ahTripped);
  const locked = kit.unit.lockedOut(f) && !breakerTripped && kit.powered(screen.controls) && !screen.hold;
  const [resetting, setResetting] = useState(false);
  const resetFurnace = () => {
    if (resetting) return;
    setResetting(true);
    trackEngagement("calculator_used", "lab-reset", { repeat: true });
    // Every power switch off and back on (the furnace's switch; the AC's breaker and disconnect, which also clears a trip).
    // Only switches that are normally on: a heat pump's Em heat and TEST jumper are off and stay off.
    const power = (kit.toggles as readonly { id: string; on: (c: unknown) => boolean }[]).filter((t) => t.id !== "call" && t.on(kit.controls));
    for (const t of power) actions.setToggle(t.id, false);
    window.setTimeout(() => {
      for (const t of power) actions.setToggle(t.id, true);
      setResetting(false);
    }, 1800);
  };
  useEffect(() => {
    if (!done) return;
    trackEngagement("calculator_used", "lab-repaired", { repeat: true });
    if (counted) sendLab("repaired", kit.id, callNo);
    sound.current?.play("solved");
  }, [done, counted, kit.id, callNo, sendLab]);
  const two = twoLead(kit, screen.mode);
  // Where a black lead usually goes: DC boards have a common, not a neutral.
  const usual = screen.mode === "vdc" || screen.mode === "dcVolts" ? "Common or GND" : "C or neutral";
  const notes = useMemo(() => (stop ? [] : notesFrom(kit, screen.log)), [kit, screen.log, stop]);
  const toolViews = useMemo(() => new Set((kit.points as readonly Point[]).filter((p) => fits(kit, p, screen.mode)).map((p) => p.view)), [kit, screen.mode]);
  const side = mode === "live" || mode === "tour" || showLog || Boolean(ray);
  const finding = (screen.mode === "look" || screen.mode === "code") && screen.red && typeof screen.value === "string" ? { point: screen.red, words: screen.value } : null;
  // A repaired chiller or air handler takes minutes to prove itself: if it isn't there after a few seconds, the wait
  // runs faster (33 seconds of nothing to do on the chiller, 2026-12-24), then back to a watchable speed.
  useEffect(() => {
    if (!screen.fixed || driven) return;
    if (done) return actions.setSpeed(4);
    const id = window.setTimeout(() => actions.setSpeed(60), 4000);
    return () => window.clearTimeout(id);
  }, [screen.fixed, done, driven, actions]);
  // The heat is back on: the customer wants to know what it was.
  const asked = useRef(false);
  useEffect(() => {
    if (!done || asked.current || driven) return;
    const id = window.setTimeout(() => {
      asked.current = true;
      setSheet("tell");
    }, 900);
    return () => window.clearTimeout(id);
  }, [done, driven]);

  // Keys for people who keep one hand on the keyboard.
  useEffect(() => {
    if (sheet !== "none" || ray) return;
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") actions.clearLeads();
      const tool = kit.tools[Number(e.key) - 1] as { readonly mode: string } | undefined;
      if (tool) actions.setMode(tool.mode);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [actions, kit.tools, sheet, ray]);

  /** One line, only until the first reading: what your hands do next. */
  const nudge =
    stop || driven || safe || screen.fixed || screen.log.length || tip
      ? null
      : !toolViews.has(view)
        ? `Open a section of the ${kit.noun} to put your meter on it.`
        : two && !screen.red && !screen.black
          ? "leads"
          : two && !(screen.red && screen.black)
            ? screen.red ? "black" : "red"
            : two
              ? null
              : "Click one of the marks to use it there.";

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label="HVAC Lab bench" tabIndex={-1} className={`${styles.bench} ${premiumHeading.variable} ${premiumUi.variable} ${mode === "live" ? styles.live : ""} ${watch ? styles.cinema : ""} ${ray ? styles.raying : ""} ${styles[`tab_${tab}`]} ${safe ? styles.making : ""}`}>
      <header className={styles.top} inert={sheet !== "none"}>
        <button type="button" className={styles.leave} onClick={onClose} aria-label="Leave the lab">
          <X aria-hidden="true" size={19} />
        </button>
        <p className={styles.brand}>
          <AltairLogo variant="white" size="sm" showWordmark={false} />
          Altair <i>HVAC Lab</i>
        </p>
        {units && onUnit && mode !== "tour" && !driven && !safe ? (
          <label className={styles.unitPick}>
            <span className={styles.srOnly}>Equipment</span>
            <select
              value={kit.id}
              data-cta="hvac-lab-switch-unit"
              onChange={(e) => {
                const next = units.find((u) => u.id === e.target.value);
                if (!next) return;
                if (ownReadings && !done && !window.confirm(`Switch to the ${next.name.toLowerCase()}? This call will be left unfinished.`)) return;
                onUnit(next.id);
              }}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" size={14} />
          </label>
        ) : null}
        {fault ? (
          <button type="button" className={styles.callKey} onClick={() => setSheet(screen.fixed && done ? "tell" : "again")}>
            <MessageCircle aria-hidden="true" size={16} />
            <span>
              <b>Call {kit.callNumber(fault.id)}</b> <span className={styles.long}>&middot; Level {fault.level}</span> {screen.fixed ? (done ? kit.workingWords : "Repaired. Watch it run.") : kit.complaint(fault)}
            </span>
          </button>
        ) : (
          <p className={styles.call}>
            <b>See how it works.</b> A healthy furnace, one step at a time.
          </p>
        )}
        {screen.fixed && done && !driven ? (
          <div className={styles.acts}>
            {told ? (
              <button type="button" className={styles.plain} onClick={openReport}>
                Your score
              </button>
            ) : (
              <button type="button" className={styles.plain} onClick={() => setSheet("tell")}>
                Tell the customer
              </button>
            )}
            <button type="button" className={styles.gold} onClick={onAnother}>
              <span className={styles.long}>Take another call</span>
              <span className={styles.short}>Next call</span>
            </button>
          </div>
        ) : null}
        {mode !== "tour" && !driven && !safe && !screen.fixed ? (
          <div className={styles.acts}>
            {/* "1 possible cause" before a single reading tells them nothing and reads like it's already solved. */}
            {showSuspects && suspects && (suspects.left > 1 || ownReadings) ? (
              <p className={styles.chip} aria-live="polite">
                <b>{suspects.left}</b> <span>{suspects.left === 1 ? "possible cause" : "possible causes"}</span>
                <small>{suspects.left === 1 ? "cause" : "causes"}</small>
                {suspects.cut > 0 ? <em>{suspects.cut} ruled out</em> : null}
              </p>
            ) : null}
            {mode === "help" ? <Instructor ask={(follow) => askHint(true, follow)} place={placeHint} latest={latest} lost={counted && sheet === "none" && !ownReadings && !tip && !toolOpen && !mates.live && !screen.red && !screen.black} speakUp={speakUp} onTaken={takeOffer} level={fault?.level ?? 1} onWatch={fault && !onFinished && !mates.live ? watchRay : undefined} /> : null}
            {onInvite && counted ? (
              <button type="button" className={styles.plain} data-cta="hvac-lab-invite" aria-label="Invite someone into this call" onClick={() => { onInvite(); setInviting(true); countAction("room-invite"); }}>
                <Users aria-hidden="true" size={16} /> <span className={styles.long}>Invite</span>
              </button>
            ) : null}
            {mode !== "live" ? (
              <button type="button" className={`${styles.plain} ${styles.logKey}`} aria-pressed={showLog} onClick={() => setShowLog(!showLog)}>
                <List aria-hidden="true" size={16} /> <span>{mates.live ? "Crew" : "Readings"}{visible.length ? ` ${visible.length}` : ""}</span>
              </button>
            ) : null}
            <button type="button" className={styles.gold} onClick={openAnswer}>
              I found it
            </button>
          </div>
        ) : null}
        <FullScreenKey />
      </header>

      <nav className={styles.phoneTabs} aria-label="Lab panels" inert={sheet !== "none"}>
        {(["picture", "wiring", "readings"] as const).map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === "picture" ? (furnace ? "Furnace" : "Unit") : t === "wiring" ? "Wiring" : ray ? "Ray" : mode === "tour" ? "Lesson" : mates.live ? "Crew" : "Readings"}
          </button>
        ))}
        <button type="button" className={styles.phoneSound} aria-pressed={!quiet} aria-label={quiet ? "Turn the sound on" : "Turn the sound off"} onClick={() => setQuiet(!quiet)}>
          {quiet ? <VolumeX aria-hidden="true" size={18} /> : <Volume2 aria-hidden="true" size={18} />}
        </button>
      </nav>

      <div className={`${styles.columns} ${side ? styles.withSide : ""}`} inert={sheet !== "none"}>
        <section className={styles.work} aria-label={`The ${kit.noun}`}>
          <div ref={bar} className={styles.bar1} data-stack={crowded ? "" : undefined}>
            <div className={`${styles.views} ${kit.views.length > 6 ? styles.manyViews : ""}`} role="group" aria-label="Choose a section">
              {canTool ? (
                <button type="button" data-view="tool" aria-pressed={toolOpen} className={styles.view3d} onClick={() => setToolOpen(true)}>
                  <Laptop aria-hidden="true" size={17} className={styles.viewIcon} />
                  <span className={styles.long}>{spec.toolName?.long ?? "Laptop"}</span>
                  <span className={styles.short}>{spec.toolName?.short ?? "PC"}</span>
                </button>
              ) : null}
              {can3d ? (
                <button type="button" data-view="3d" aria-pressed={in3d} className={styles.view3d} onClick={() => setIn3d((x) => !x)}>
                  <Box aria-hidden="true" size={17} className={styles.viewIcon} />
                  <span className={styles.long}>3D</span>
                  <span className={styles.short}>3D</span>
                </button>
              ) : null}
              {(kit.views as readonly { id: string; label: string; short: string }[]).map((v) => (
                <button key={v.id} type="button" data-view={v.id} aria-pressed={view === v.id} className={`${toolViews.has(v.id) ? styles.useful : ""} ${view !== v.id && shownStep?.points.some((p) => p.view === v.id && marked.has(p.id)) ? styles.marked : ""}`} onClick={() => setView(v.id)}>
                  <SectionIcon id={v.id} />
                  <span className={styles.long}>{v.label}</span>
                  <span className={styles.short}>{v.short}</span>
                </button>
              ))}
            </div>
            <div className={styles.status}>
              <p className={styles.statusHead} aria-hidden="true">
                What you see <i />
              </p>
              <ol className={styles.sequence} aria-label="What you can see and hear, in the order it should happen">
                {(kit.signs(f, showCodes) as readonly { name: string; value: string; on: boolean; spin?: number; mono?: boolean }[]).map((sg) => (
                  <Sign key={sg.name} name={sg.name} on={sg.on} value={sg.value} spin={sg.spin} mono={sg.mono} />
                ))}
              </ol>
            </div>
          </div>
          <div className={styles.stageWrap}>
            {in3d && spec.model3d && !safe ? (
              <Stage3D
                model={spec.model3d} view={view} mode={screen.mode} red={screen.red} black={screen.black} glow={focus?.points.find((p) => p.view === view)?.id ?? null}
                marked={marked} over={over} onOver={setOver} onPick={driven ? noPick : pickPoint} onView={setView}
                dirt={Math.max(0, Math.min(1, (1 - ((partsNow as { filters?: number }).filters ?? 1)) / 0.75))}
                onTool={canTool ? () => setToolOpen(true) : undefined}
              />
            ) : (
            <Stage
              view={view} s={f} parts={partsNow} fixed={screen.fixed} spec={spec} mode={bench.mode} red={bench.red} black={bench.black} showCodes={showCodes} glow={stop ? (screen.red?.view === view ? screen.red.id : null) : (focus?.points.find((p) => p.view === view)?.id ?? null)}
              marked={marked} places={places} aim={tip && !stop ? tip.points : NOWHERE} over={over} powerOn={kit.powered(screen.controls)} finding={finding} onOver={setOver} onPick={driven ? noPick : pickPoint} onView={setView} onTool={canTool ? () => setToolOpen(true) : undefined} onSwitch={() => (driven ? null : safe ? flipSwitch.current?.() : actions.setPower(!screen.controls.serviceSwitch))}
              close={safe ? lockClose(safe, held, view) : null}
              under={<SwitchNow kit={kit} view={view} controls={screen.controls} />}
              extra={
                safe || mateLock ? (
                  <>
                    {safe && lockOn && safe.lock?.view === view ? <LockAndTag at={safe.lock} faint={(bench.red ?? bench.black)?.view === view} /> : null}
                    {mateLock && crewZone?.lock?.view === view ? <LockAndTag at={crewZone.lock} faint={(bench.red ?? bench.black)?.view === view} whose={mateLock} beside={Boolean(safe && lockOn)} /> : null}
                    {safe && metalPoint(safe)?.view === view ? <i className={styles.metalSpot} data-spot="lock-metal" style={{ left: `${(safe.metal?.x ?? 0) * 100}%`, top: `${(safe.metal?.y ?? 0) * 100}%` }} /> : null}
                  </>
                ) : null
              }
            />
            )}
            {safe?.away && awayAt === view && held?.on !== "pair" ? <AwayView away={safe.away} off={safe.off.every((id) => !(screen.controls as Record<string, unknown>)[id])} locked={lockOn} onBack={() => setAwayAt(null)} /> : null}
            {ray && screen.red && !(typeof screen.value === "string" && screen.value.length > 90) ? (
              <div className={styles.filmMeter} inert>
                <Meter screen={screen} actions={actions} plain />
              </div>
            ) : null}
            {watch ? (
              <>
                {/* "Watch troubleshooting" plays like a video: the meter on the picture, captions, a chapter bar. */}
                {screen.red ? (
                  <div className={styles.filmMeter} inert>
                    <Meter screen={screen} actions={actions} plain />
                  </div>
                ) : null}
                <WatchSolved
                  fault={watch}
                  actions={actions}
                  quiet={quiet}
                  onFocus={showFocus}
                  onRepair={() => {
                    actions.repair();
                    actions.setSpeed(12);
                    actions.pause(false);
                    setView(spec.home);
                  }}
                  onTry={onTry ?? onAnother}
                  onAnother={onAnother}
                  onQuiet={() => setQuiet(!quiet)}
                />
              </>
            ) : null}
            {tip && !screen.fixed ? (
              <p className={styles.banner} role="status">
                {tip.text}
                <button type="button" aria-label="Close" onClick={() => setTip(null)}>
                  <X aria-hidden="true" size={15} />
                </button>
              </p>
            ) : null}
            {(locked || resetting) && mode !== "tour" && !driven && !safe ? (
              <div className={styles.resetBar} role="status">
                <span>
                  {resetting
                    ? "Power off... and back on."
                    : !furnace
                      ? (
                          <>
                            It shut itself off on a safety.
                            <span className={styles.resetMore}> Some reset when you cycle the power; an overload needs time to cool.</span>
                          </>
                        )
                      : screen.fixed
                        ? "Repaired? The board is still locked out. Reset it and watch it run."
                        : "The board has locked out. It won't try again until it's reset."}
                </span>
                <button type="button" onClick={resetFurnace} disabled={resetting} data-cta="hvac-lab-reset">
                  <RotateCcw aria-hidden="true" size={16} /> {resetting ? "Resetting" : furnace ? "Reset the furnace" : "Reset the power"}
                </button>
              </div>
            ) : null}
            {backOn && screen.fixed && !done ? (
              <p className={styles.nudge} role="status">Tools out, panels on, everyone clear. Your lock comes off and the power goes back on.</p>
            ) : null}
            {nudge ? (
              <p className={styles.nudge}>
                {nudge === "leads" ? (
                  <>
                    <span className={styles.withMouse}>Left click a terminal for the red lead, right click for the black.</span>
                    <span className={styles.withTouch}>Tap a terminal for the red lead, then one for the black.</span>
                  </>
                ) : nudge === "black" ? (
                  <>
                    <span className={styles.withMouse}>Now right click for the black lead. {usual} is the usual spot.</span>
                    <span className={styles.withTouch}>Now tap a spot for the black lead. {usual} is the usual one.</span>
                  </>
                ) : nudge === "red" ? (
                  <>
                    <span className={styles.withMouse}>Now left click for the red lead.</span>
                    <span className={styles.withTouch}>Now tap a spot for the red lead.</span>
                  </>
                ) : (
                  nudge
                )}
              </p>
            ) : null}
          </div>
          {mode !== "tour" && !driven ? (
            <CallSteps at={safe || screen.fixed || sheet === "result" || sheet === "report" || sheet === "tell" ? 3 : sheet === "answer" ? 2 : ownReadings || screen.red ? 1 : 0} onDiagnose={!safe && !screen.fixed ? openAnswer : undefined} />
          ) : null}
          <div className={`${styles.tray} ${safe ? styles.lockTray : ""}`} hidden={Boolean(driven)}>
            {driven ? null : <Meter screen={bench} actions={actions} plain={mode === "help" || mode === "tour"} fieldpiece={Boolean(spec.fieldpiece) && !(safe && window.matchMedia("(max-width: 1020px)").matches)} />}
            {safe ? (
              <LockPanel
                kit={kit} zone={safe} screen={screen} parts={partsNow} guided={mode === "help"} held={held} onHeld={setHeld} onSwitch={actions.setToggle} onSpeed={actions.setSpeed} onView={setView}
                onAway={() => setAwayAt(view)} onLocked={() => { setLockOn(true); actions.setLock(safe.off); }} onSound={lockSound}
                mateLock={mateLock ? `${mateLock} ${mateHolders.length > 1 ? "are" : "is"} on it too. It stays off until every lock is off.` : null} onRepair={(s) => repair(safe, s)} flipRef={flipSwitch}
              />
            ) : null}
            <div hidden={Boolean(safe)} className={`${styles.controls} ${kit.toggles.length > 3 ? styles.manyToggles : ""}`}>
              {(kit.toggles as readonly { id: string; short: string; label: (c: unknown) => string; on: (c: unknown) => boolean }[]).map((t) => (
                <Toggle key={t.id} small on={t.on(screen.controls)} onClick={() => actions.setToggle(t.id, !t.on(screen.controls))} label={t.label(screen.controls)} short={t.short} lock={mates.lockWords(screen.locked[t.id])} />
              ))}
              <Toggle small on={screen.hold} onClick={() => actions.setHold(!screen.hold)} label={`Pause the ${kit.noun}`} short="Pause" />
              <div className={styles.speed} role="group" aria-label="Speed">
                {[1, 4, 12].map((s) => (
                  <button key={s} type="button" aria-pressed={screen.speed === s} onClick={() => actions.setSpeed(s)}>
                    {s === 1 ? "1x" : `${s}x`}
                  </button>
                ))}
                <button type="button" aria-pressed={!quiet} aria-label={quiet ? "Turn the sound on" : "Turn the sound off"} onClick={() => setQuiet(!quiet)}>
                  {quiet ? <VolumeX aria-hidden="true" size={16} /> : <Volume2 aria-hidden="true" size={16} />}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.paper} aria-label="Wiring diagram" data-paper>
          <h2>
            <span className={styles.overWords}>
              {over ? (
                <>
                  <b>{over.name}</b>
                  {over.exact && over.nodes.length === 1 ? wireWords(kit, over.nodes[0]) : over.from === "paper" ? `Click to open it on the ${kit.noun}` : "Move onto a terminal to follow its wire"}
                </>
              ) : (
                <>
                  <b>Schematic</b>
                  Point at one picture and the other follows.
                </>
              )}
            </span>
            <span ref={setPaperKeys} className={styles.paperKeys} />
            <Toggle small on={showPower} onClick={() => setShowPower(!showPower)} label="Show live wires" />
          </h2>
          <ZoomBox width={spec.schematicSize.width} height={spec.schematicSize.height} label="Wiring diagram" max={4} onTap={tapPaper} keysIn={wide ? paperKeys : null}>
            <spec.Schematic
              red={redNode} black={blackNode} volts={showPower ? screen.volts : null} circuit={f.circuit ?? f} over={over} onOver={setOver} notes={notes}
              glow={stop && (stop.test.tool === "volts" || stop.test.tool === "ohms") ? [stop.test.a, stop.test.b] : (focus?.nodes ?? hintNodes)}
            />
          </ZoomBox>
          {showPower ? (
            <p className={styles.key}>
              {LINE_VOLTS[kit.id] === null ? null : <><i className={styles.keyHot} /> {LINE_VOLTS[kit.id] ?? "240 / 120 V"}</>} <i className={styles.keyLow} /> 24 V <i className={styles.keyWeak} /> partial <i className={styles.keyDead} /> none
            </p>
          ) : null}
          <Finder over={over} view={view} />
        </section>

        <aside className={styles.side}>
          {ray ? (
            <RayWalkthrough
              fault={ray}
              actions={actions}
              onFocus={showFocus}
              onRepair={() => {
                actions.repair();
                actions.setSpeed(12);
                actions.pause(false);
                setView(spec.home);
              }}
              onTakeOver={takeOver}
              onRedo={onTry ?? onAnother}
              onAnother={onAnother}
              onWiring={() => setTab("wiring")}
            />
          ) : null}
          {mode === "live" && !ray ? <div className={styles.camera}>Your camera goes here</div> : null}
          {ray ? null : stop ? (
            <Lesson
              step={step}
              onStep={(n) => {
                setStep(n);
                if (n === TOUR.length - 1) markToured();
              }}
              onClose={onAnother}
            />
          ) : (
            <>
              {mates.live ? <CrewPanel /> : null}
              <div className={styles.log}>
                <h2>
                  {mates.live ? "The crew\u2019s readings" : "Your readings"} <span>{visible.length || ""}</span>
                </h2>
                {visible.length ? null : <p>Every reading is kept here. Leave the leads on while the {kit.noun} runs and the lab keeps the low and the high, like MIN/MAX on your meter.</p>}
                <ol>
                  {visible.slice(0, 60).map((e) => (
                    <li key={e.id}>
                      <span>
                        {e.label}
                        {e.from ? (
                          <em className="not-italic" style={{ color: mates.tagOf(e.from)?.color }}>
                            {" \u00b7 "}
                            {mates.tagOf(e.from)?.name}
                          </em>
                        ) : null}
                      </span>
                      <b>{entryValue(e)}</b>
                      <small>{e.test.tool === "look" ? String(e.value) : `${e.when}${entryRange(e) ? `, ${entryRange(e)}` : ""}${e.controls.lifted.length ? ", wires lifted" : ""}`}</small>
                    </li>
                  ))}
                </ol>
              </div>
              {screen.fixed ? null : (
                <div className={styles.options}>
                  <Toggle small on={showSuspects} onClick={() => setShowSuspects(!showSuspects)} label="Count suspects" />
                  <Toggle small on={showCodes} onClick={() => setShowCodes(!showCodes)} label="Fault codes" />
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {sheet === "none" && !driven ? <LeadLayer bench={root} mode={bench.mode} red={bench.red} black={bench.black} view={view} onOver={setOver} onDrop={dropLead} onView={setView} onTap={tapThrough} /> : null}

      {sheet === "answer" ? (
        <AnswerSheet pick={pick} onPick={setPick} onSubmit={submit} onBack={backToWork} readings={visible.length} />
      ) : null}
      {sheet === "result" && result && pick && fault ? (
        <ResultSheet
          fault={fault}
          pick={pick}
          grade={result}
          shown={shown}
          unsafe={screen.unsafe}
          onShow={() => {
            if (!peeked.current && counted) sendLab("giveup", kit.id, callNo);
            peeked.current = true;
            handIn();
            setShown(true);
          }}
          onBack={backToWork}
          plan={plan}
          onSafe={() => (plan?.kind === "lock" ? makeSafe(plan.zone) : null)}
          onRepair={() => repair(plan?.kind === "lock" ? plan.zone : null, LOCK_START)}
          onAnother={onAnother}
          guess={guess}
          daily={daily}
        />
      ) : null}
      {fault && (sheet === "arrive" || sheet === "again" || sheet === "tell") ? (
        <CallChat key={sheet} fault={fault as never} part={sheet} guess={guess} told={told} repaired={kit.customer.repaired(f)} onGuess={setGuess} onTold={(words) => { setTold(words); if (counted) sendLab("told", kit.id, callNo); }} onClose={close} onAnother={onAnother} onReport={mode === "tour" ? undefined : openReport} quiet={quiet} dare={dare && counted ? dareLine(dare) : undefined} />
      ) : null}
      {sheet === "report" && fault && report ? (
        <CallReport onSheet={onFinished !== undefined} fault={fault as never} call={kit.callNumber(fault.id)} score={report.score} best={report.best} readings={report.readings} wrong={report.wrong} hints={report.hints} daily={report.daily} rankUp={report.rankUp} path={path.current} tools={report.tools} shop={shop} dare={dare} onAnother={() => { if (counted) sendLab("next", kit.id, callNo); onAnother(); }} onBack={close} />
      ) : null}
      {lookIn && spec.screens ? <spec.screens s={screen.s} item={lookIn} onClose={() => setLookIn(null)} /> : null}
      {toolOpen && spec.serviceTool ? <spec.serviceTool s={screen.s} controls={screen.controls} setControls={actions.setControls} onClose={() => setToolOpen(false)} /> : null}
      {mates.live ? <CrewToast /> : null}
      {inviting ? <InviteSheet onClose={() => setInviting(false)} /> : null}
    </div>
  );
}

/** The schematic points somewhere that isn't on the open picture: here is a look at it. */
function Finder({ over, view }: { readonly over: Over | null; readonly view: ViewId }) {
  const kit = useKit();
  if (!over || over.from !== "paper" || !over.point || over.point.view === view) return null;
  const { x, y } = over.point;
  const w = 1500;
  const h = (w * 1600) / 1760;
  return (
    <figure className={styles.finder} aria-hidden="true">
      <i style={{ backgroundImage: `url(${(kit.views as readonly { id: string; picture?: string }[]).find((v) => v.id === over.point?.view)?.picture ?? `${kit.pictures}/${over.point.view}`}.webp)`, backgroundSize: `${w}px ${h}px`, backgroundPosition: `${115 - x * w}px ${75 - y * h}px` }} />
      <b />
      <figcaption>
        {(kit.views as readonly { id: string; label: string }[]).find((v) => v.id === over.point?.view)?.label} <ChevronRight size={13} /> {over.name}
      </figcaption>
    </figure>
  );
}

function Sign({ name, value, on, spin = 0, mono = false }: { readonly name: string; readonly value: string; readonly on: boolean; readonly spin?: number; readonly mono?: boolean }) {
  return (
    <li className={on ? styles.on : undefined}>
      <span>{name}</span>
      <b className={mono ? styles.mono : undefined}>
        {value}
        {spin > 0.05 ? <Fan aria-hidden="true" size={14} className={styles.spin} style={{ animationDuration: `${(0.55 / Math.max(0.2, spin)).toFixed(2)}s` }} /> : null}
      </b>
    </li>
  );
}

function Toggle({ on, onClick, label, short, small = false, lock = null }: { readonly on: boolean; readonly onClick: () => void; readonly label: string; readonly short?: string; readonly small?: boolean; /** A lock on this switch, on a crew's shared unit: "Sam’s lock". */ readonly lock?: string | null }) {
  return (
    <button type="button" className={`${styles.toggle} ${small ? styles.small : ""} ${lock ? styles.lockedOut : ""}`} aria-pressed={on} aria-label={lock ? `${label}. ${lock} on it.` : short ? label : undefined} onClick={onClick}>
      <i aria-hidden="true" />
      {short ? (
        <>
          <span className={styles.long}>{label}</span>
          <span className={styles.short}>{short}</span>
        </>
      ) : (
        label
      )}
      {lock ? (
        <span className={styles.lockedBy} data-locked-by={lock}>
          <Lock aria-hidden="true" size={12} strokeWidth={2.6} />
          <span className={styles.long}>{lock}</span>
        </span>
      ) : null}
    </button>
  );
}

function Meter({ screen, actions, plain, fieldpiece = false }: { readonly plain: boolean; readonly fieldpiece?: boolean; readonly screen: Screen; readonly actions: ReturnType<typeof useBench>["actions"] }) {
  const kit = useKit();
  const tools = kit.tools as readonly { readonly mode: string; readonly mark: string; readonly name: string; readonly title: string; readonly twoLead: boolean; readonly deadOnly: boolean }[];
  const tool = tools.find((t) => t.mode === screen.mode);
  const twoLead = Boolean(tool?.twoLead);
  // Anything longer than a code is words: a controller's screen read out ran off the bench in meter digits.
  const words = typeof screen.value === "string" && (screen.mode === "look" || screen.value.length > 8);
  const name = tool?.name ?? "";
  const lifted = screen.controls.lifted;
  const under =
    screen.note ||
    (screen.value === Infinity ? "Open. No path through it." : lifted.length ? `${lifted.length} wire${lifted.length === 1 ? "" : "s"} lifted: the part by itself` : tool?.deadOnly && screen.mode === "ohms" ? "Still wired in. Other paths can change this." : plain ? kit.meaning(screen.mode, screen.value, { red: screen.red, black: screen.black }) : "");
  return (
    <section className={styles.meter} aria-label={`Meter, ${name}`}>
      <div className={styles.holsters} aria-hidden="true">
        <span>
          <i data-holster="red" />
          <em className={styles.withMouse}>Left</em>
        </span>
        <span>
          <i data-holster="black" />
          <em className={styles.withMouse}>Right</em>
        </span>
      </div>
      {fieldpiece ? (
        <FieldpieceBench screen={screen} actions={actions} tools={tools} tool={tool} under={under} twoLead={twoLead} words={words} name={name} />
      ) : (
      <div className={styles.case} data-meter-case>
        <div className={`${styles.lcd} ${screen.danger ? styles.danger : ""}`}>
          <p>
            <span>
              {tool?.title ?? ""}
              {screen.hold ? ", paused" : ""}
            </span>
            {/* Where the leads really are, so a reading is never taken for a different one. */}
            <span className={styles.between}>
              {screen.red ? <b className={styles.onRed}>{screen.red.label}</b> : null}
              {twoLead && screen.black ? <b className={styles.onBlack}>{screen.black.label}</b> : null}
            </span>
          </p>
          <output aria-live={words ? "polite" : "off"} className={words ? styles.words : undefined}>
            {screen.danger ? "STOP" : formatValue(screen.mode, screen.value)}
            {screen.value !== null && screen.value !== Infinity && !words ? <small>{screen.unit}</small> : null}
          </output>
          <p className={styles.under} aria-live="polite">{under}</p>
        </div>
        <div className={styles.tools}>
          {tools.map((t) => (
            <button key={t.mode} type="button" aria-label={t.name} aria-pressed={screen.mode === t.mode} onClick={() => actions.setMode(t.mode)}>
              <b>{t.mark}</b>
              <span>{t.name}</span>
            </button>
          ))}
          <button type="button" aria-label="Clear the leads" onClick={() => actions.clearLeads()}>
            <b>
              <Undo2 aria-hidden="true" size={15} />
            </b>
            <span>Clear</span>
          </button>
        </div>
        <div className={styles.jacks} aria-hidden="true">
          {twoLead ? <i data-jack="black" className={styles.jackBlack} /> : null}
          <i data-jack="red" className={styles.jackRed} />
        </div>
        {tool?.deadOnly ? (
          <Toggle small on={screen.liftWires} onClick={() => actions.setLift(!screen.liftWires)} label={lifted.length ? `Lifted: ${lifted.map((w: string) => kit.wires[w]?.colour ?? w).join(", ")}` : "Lift the wires off this part"} />
        ) : null}
      </div>
      )}
    </section>
  );
}

type BenchTool = { readonly mode: string; readonly mark: string; readonly name: string; readonly title: string; readonly twoLead: boolean; readonly deadOnly: boolean };
/**
 * The bench with real tools: the Fieldpiece clamp meter in hand for everything its dial measures, and the other tools
 * (the manometer, the screens, a closer look) on tiles beside it until each has its own real tool.
 */
function FieldpieceBench({ screen, actions, tools, tool, under, twoLead, words, name }: {
  readonly screen: Screen; readonly actions: ReturnType<typeof useBench>["actions"]; readonly tools: readonly BenchTool[]; readonly tool: BenchTool | undefined;
  readonly under: string; readonly twoLead: boolean; readonly words: boolean; readonly name: string;
}) {
  const kit = useKit();
  const meterOn = isMeterMode(screen.mode);
  const [lastMeter, setLastMeter] = useState(meterOn ? screen.mode : "volts");
  if (meterOn && screen.mode !== lastMeter) setLastMeter(screen.mode);
  const others = tools.filter((t) => !isMeterMode(t.mode));
  // The meter's dial on a position this unit can't read (microamps, capacitance on an air handler): no caption for a
  // reading it isn't taking.
  const [idle, setIdle] = useState(false);
  const [idleMode, setIdleMode] = useState(screen.mode);
  if (screen.mode !== idleMode) {
    // the bench moved the meter to a reading (a hint, the instructor): the dial is on a real position again
    setIdleMode(screen.mode);
    if (idle) setIdle(false);
  }
  const lifted = screen.controls.lifted;
  return (
    <div className={styles.fpBench}>
      {meterOn ? (
        <FieldpieceMeter mode={screen.mode} value={screen.value} danger={screen.danger} tools={tools} setMode={actions.setMode} onIdle={setIdle} />
      ) : (
        <div className={styles.case} data-meter-case style={{ flex: "0 1 320px", gridTemplateColumns: "minmax(0, 1fr)", paddingLeft: 36 }}>
          <div className={`${styles.lcd} ${screen.danger ? styles.danger : ""}`} style={{ minWidth: 0 }}>
            <p>
              <span>{tool?.title ?? ""}</span>
            </p>
            <output aria-live={words || typeof screen.value === "string" ? "polite" : "off"} className={words || typeof screen.value === "string" ? styles.words : undefined}>
              {screen.danger ? "STOP" : formatValue(screen.mode, screen.value)}
              {screen.value !== null && screen.value !== Infinity && !words && typeof screen.value !== "string" ? <small>{screen.unit}</small> : null}
            </output>
          </div>
          <div className={styles.jacks} aria-hidden="true">
            <i data-jack="red" className={styles.jackRed} />
          </div>
        </div>
      )}
      <div className={styles.fpSide} aria-label={`Tools, ${name}`}>
        <div className={styles.tools}>
          <button type="button" className={styles.toolTile} aria-label="Clamp meter" aria-pressed={meterOn} onClick={() => actions.setMode(lastMeter)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marketing/hvac-lab/tools/sc680/face.webp" alt="" />
            <span>Clamp meter</span>
          </button>
          {others.map((t) => (
            <button key={t.mode} type="button" aria-label={t.name} aria-pressed={screen.mode === t.mode} onClick={() => actions.setMode(t.mode)}>
              <b>{t.mark}</b>
              <span>{t.name}</span>
            </button>
          ))}
          <button type="button" aria-label="Clear the leads" onClick={() => actions.clearLeads()}>
            <b>
              <Undo2 aria-hidden="true" size={15} />
            </b>
            <span>Clear</span>
          </button>
        </div>
        <p className={styles.fpRead} aria-live="polite">
          {screen.red ? <b className={styles.onRed}>{screen.red.label}</b> : null}
          {twoLead && screen.black ? <> {"\u00b7"} <b className={styles.onBlack}>{screen.black.label}</b></> : null}
          {screen.red && under ? <br /> : null}
          {meterOn && idle ? "The dial is on a setting this unit has nothing to read at." : under || (screen.red ? "" : "Leads not placed")}
        </p>
        {tool?.deadOnly ? (
          <Toggle small on={screen.liftWires} onClick={() => actions.setLift(!screen.liftWires)} label={lifted.length ? `Lifted: ${lifted.map((w: string) => kit.wires[w]?.colour ?? w).join(", ")}` : "Lift the wires off this part"} />
        ) : null}
      </div>
    </div>
  );
}

function Lesson({ step, onStep, onClose }: { readonly step: number; readonly onStep: (n: number) => void; readonly onClose: () => void }) {
  const stop = TOUR[step];
  const last = step === TOUR.length - 1;
  return (
    <section className={styles.lesson} aria-live="polite">
      <p>
        Step {step + 1} of {TOUR.length}, {SECTIONS.find((s) => s.id === stop.section)?.title.toLowerCase()}
      </p>
      <h2>{stop.title}</h2>
      <p>{stop.what}</p>
      <p className={styles.rule}>
        <b>Remember:</b> {stop.rule}
      </p>
      <div className={styles.steps}>
        <button type="button" className={styles.plain} disabled={step === 0} onClick={() => onStep(step - 1)}>
          <ArrowLeft aria-hidden="true" size={16} /> Back
        </button>
        {last ? (
          <button type="button" className={styles.gold} onClick={onClose}>
            Take a service call
          </button>
        ) : (
          <button type="button" className={styles.gold} onClick={() => onStep(step + 1)}>
            Next <ArrowRight aria-hidden="true" size={16} />
          </button>
        )}
      </div>
      <div className={styles.bar} aria-hidden="true">
        <i style={{ width: `${((step + 1) / TOUR.length) * 100}%` }} />
      </div>
    </section>
  );
}


function AnswerSheet({ pick, onPick, onSubmit, onBack, readings }: { readonly pick: Diagnosis | null; readonly onPick: (d: Diagnosis) => void; readonly onSubmit: () => void; readonly onBack: () => void; readonly readings: number }) {
  const kit = useKit();
  const DIAGNOSES = kit.diagnoses as Readonly<Record<string, { readonly label: string; readonly group: string }>>;
  const GROUPS = [...new Set(Object.values(DIAGNOSES).map((d) => d.group))];
  return (
    <div className={styles.sheet} role="group" aria-label="Name the problem">
      <div className={styles.inner}>
        <h1>What{"’"}s wrong with it?</h1>
        <p className={styles.lede}>
          {readings ? `You have ${readings} reading${readings === 1 ? "" : "s"}. The lab will check which problems they rule out.` : "You haven’t taken any readings yet, so you can name it but you can’t prove it."}
        </p>
        <div className={styles.answers}>
          {GROUPS.map((g) => (
            <fieldset key={g}>
              <legend>{g}</legend>
              {Object.keys(DIAGNOSES)
                .filter((d) => DIAGNOSES[d].group === g)
                .map((d) => (
                  <button key={d} type="button" aria-pressed={pick === d} onClick={() => onPick(d)}>
                    {DIAGNOSES[d].label}
                  </button>
                ))}
            </fieldset>
          ))}
        </div>
        <div className={styles.foot}>
          <button type="button" className={styles.gold} disabled={!pick} onClick={onSubmit}>
            Check my answer
          </button>
          <button type="button" className={styles.plain} onClick={onBack}>
            Keep testing
          </button>
        </div>
      </div>
    </div>
  );
}

/** Where this proof leaves them on the unit's levels. Nothing when it didn't count (the answer was looked at). */
function LevelLine({ fault, faults, noun }: { readonly fault: Fault; readonly faults: readonly Fault[]; readonly noun: string }) {
  const now = readProgress();
  const here = levelsOf(now, faults).find((l) => l.level === fault.level);
  if (!here || now.solved[fault.id] !== true) return null;
  const cleared = here.proven === here.total;
  return (
    <p className={styles.daily}>
      <Flame aria-hidden="true" size={18} />
      {cleared ? `Level ${here.level} cleared on the ${noun}. All ${here.total} proven.${here.level < 3 ? ` Level ${here.level + 1} is next.` : ""}` : `Level ${here.level}: ${here.proven} of ${here.total} proven on the ${noun}.`}
    </p>
  );
}

function ResultSheet({
  fault, pick, grade, shown, unsafe, guess, onShow, onBack, onRepair, onAnother, daily, plan, onSafe,
}: {
  readonly daily: boolean;
  readonly guess: string;
  readonly fault: Fault;
  readonly pick: Diagnosis;
  readonly grade: Grade;
  readonly shown: boolean;
  readonly unsafe: number;
  readonly onShow: () => void;
  readonly onBack: () => void;
  readonly onRepair: () => void;
  readonly onAnother: () => void;
  readonly plan: ReturnType<typeof lockPlan>;
  readonly onSafe: () => void;
}) {
  const kit = useKit();
  const DIAGNOSES = kit.diagnoses as Readonly<Record<string, { readonly label: string; readonly group: string }>>;
  const FAULTS = kit.faults as readonly Fault[];
  const right = pick === fault.answer;
  const fuse = fault.answer === "cableShort" && pick === "fuse";
  const reveal = right || shown;
  const useful = grade.steps.filter((s) => s.ruledOut > 0);
  const visible = grade.steps.filter((s) => !(s.reading as LogEntry).quiet);
  const others = [...new Set((grade.suspects as readonly Fault[]).filter((x) => x.answer !== fault.answer).map((x) => DIAGNOSES[x.answer].label.toLowerCase()))];
  const lower = DIAGNOSES[pick].label.replace(/^./, (c) => c.toLowerCase());
  // A label that names a condition ("Freezestat failed", "Filters loaded") reads wrong after "It's not the" (QA
  // 2026-12-24): those say "Not it: Freezestat failed."
  const condition = /\b(failed|broken|loaded|tripped|off|blown|plugged|slipped|leaking|alarm|left|sending|stuck|open|shorted|low|high)\b/i.test(DIAGNOSES[pick].label);
  const title = shown && !right ? "Here’s what it was." : fuse ? "The fuse is blown. What blew it?" : !right ? (condition ? `Not it: ${DIAGNOSES[pick].label}.` : `It’s not the ${lower}.`) : grade.proven ? "You found it, and you proved it." : "Right. Now prove it.";
  return (
    <div className={styles.sheet} role="group" aria-label="Your result" aria-live="polite">
      <div className={styles.inner}>
        <h1>{title}</h1>
        {daily && right && !shown && grade.proven ? (
          <p className={styles.daily}>
            <Flame aria-hidden="true" size={18} /> Call of the Day proven.{liveStreak(readProgress().streak, dayNumber()) > 1 ? ` ${liveStreak(readProgress().streak, dayNumber())} days in a row.` : " There\u2019s a new one tomorrow."}
          </p>
        ) : null}
        {right && !shown && grade.proven ? <LevelLine fault={fault} faults={FAULTS} noun={kit.noun} /> : null}
        {reveal ? (
          <p className={styles.lede}>
            <b>{fault.name}.</b> {fault.why}
          </p>
        ) : (
          <p className={styles.lede}>{fuse ? "A new fuse would blow the moment you turned it on. Something in the 24 volt wiring is shorted. Find it." : `Something else is keeping this ${kit.noun} from ${doing(kit.missing)}. Find the last thing that worked, then measure what should have happened next.`}</p>
        )}
        <div className={styles.results}>
          <section>
            <h2>What your testing ruled out</h2>
            <ul>
              <li className={styles.mark}>
                <b>{FAULTS.length - grade.afterSymptoms} of {FAULTS.length}</b> problems were ruled out just by watching where it stopped.
              </li>
              {useful.map((s) => {
                const e = s.reading as LogEntry;
                return (
                  <li key={e.id} className={styles.mark}>
                    <b>{e.label}</b> {heldValue(e)}
                    <em>
                      ruled out {s.ruledOut} more
                    </em>
                  </li>
                );
              })}
              {reveal && others.length ? (
                <li className={styles.miss}>
                  Your readings would also fit: <b>{others.slice(0, 4).join(", ")}</b>. Keep testing to settle it.
                </li>
              ) : null}
              {right && !grade.measured ? <li className={styles.miss}>Nothing you measured narrowed it down. Measure the part that failed.</li> : null}
              {!reveal ? (
                <li>
                  <b>{grade.suspects.length}</b> {grade.suspects.length === 1 ? "problem still fits" : "problems still fit"} everything you found.
                </li>
              ) : null}
            </ul>
          </section>
          <section>
            <h2>How you worked</h2>
            <ul>
              {guess ? (
                <li>
                  <b>Your first guess:</b> {guess}
                </li>
              ) : null}
              <li className={unsafe ? styles.miss : styles.mark}>
                {unsafe ? (
                  <>
                    <b>Watch this.</b> You put an ohmmeter where there was voltage. On a real {kit.noun} that can ruin the meter or hurt you.
                  </>
                ) : (
                  <>
                    <b>Safe.</b> You never put an ohmmeter on a live circuit.
                  </>
                )}
              </li>
              <li className={styles.mark}>
                <b>{visible.length}</b> reading{visible.length === 1 ? "" : "s"} taken, and <b>{useful.length}</b> narrowed it down.
              </li>
              {reveal ? (
                <li>
                  <b>The repair:</b> {fault.fix}
                </li>
              ) : null}
              {reveal && plan ? (
                <li>
                  <b>Before you touch it:</b> {plan.kind === "lock" ? "lock it out, tag it, and test that it\u2019s dead." : plan.why}
                </li>
              ) : null}
            </ul>
          </section>
        </div>
        <div className={styles.foot}>
          {reveal && plan?.kind === "lock" ? (
            <>
              <button type="button" className={styles.gold} onClick={onSafe} data-cta="hvac-lab-lockout">
                <Lock aria-hidden="true" size={17} /> Make it safe, then fix it
              </button>
              <button type="button" className={styles.plain} onClick={onRepair}>
                Skip the lockout
              </button>
            </>
          ) : reveal ? (
            <button type="button" className={styles.gold} onClick={onRepair}>
              <Check aria-hidden="true" size={17} /> Make the repair and run it
            </button>
          ) : null}
          {reveal && right && grade.proven ? null : (
            <button type="button" className={reveal ? styles.plain : styles.gold} onClick={onBack}>
              Keep testing
            </button>
          )}
          {reveal ? null : (
            <button type="button" className={styles.plain} onClick={onShow}>
              Show me the answer
            </button>
          )}
          <button type="button" className={styles.plain} onClick={onAnother}>
            Take another call
          </button>
        </div>
      </div>
    </div>
  );
}

function SectionIcon({ id }: { readonly id: string }) {
  return createElement(sectionIcon(id), { "aria-hidden": true, size: 17, className: styles.viewIcon });
}

/** Where this call stands. Only "Diagnose" is a button: it is the same as "I found it". */
function CallSteps({ at, onDiagnose }: { readonly at: number; readonly onDiagnose?: () => void }) {
  return (
    <ol className={styles.callSteps} aria-label="Where this call stands">
      {["Inspect", "Test", "Diagnose", "Repair"].map((name, i) => (
        <li key={name} data-state={i === at ? "now" : i < at ? "done" : "next"} aria-current={i === at ? "step" : undefined}>
          {i === 2 && onDiagnose ? (
            <button type="button" onClick={onDiagnose}>
              <b>{i + 1}</b> {name}
            </button>
          ) : (
            <span>
              <b>{i + 1}</b> {name}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

const canFull = () => typeof document !== "undefined" && document.fullscreenEnabled === true;
const watchFull = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
};

/** Full screen, where the browser has it (an iPhone does not, so the button is not drawn there). */
function FullScreenKey() {
  const can = useSyncExternalStore(watchFull, canFull, () => false);
  const full = useSyncExternalStore(watchFull, () => Boolean(document.fullscreenElement), () => false);
  if (!can) return null;
  return (
    <button type="button" className={styles.fullKey} aria-pressed={full} aria-label={full ? "Leave full screen" : "Full screen"} onClick={() => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>
      {full ? <Minimize aria-hidden="true" size={17} /> : <Maximize aria-hidden="true" size={17} />}
    </button>
  );
}
