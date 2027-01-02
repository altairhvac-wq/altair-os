"use client";

import { ArrowRight, BatteryCharging, ChevronRight, CircuitBoard, ClipboardList, Fan, Flame, Fuel, Gauge, GraduationCap, Lightbulb, Users, Play, Plug, Radio, ShieldCheck, Shuffle, Snowflake, Sparkles, Thermometer, ToggleRight, Wind, Wrench, Zap } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useId, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { AnyKit } from "@/shared/lib/hvac-lab/kit";
import { AC_KIT } from "@/shared/lib/hvac-lab/kits/ac";
import { HP_KIT } from "@/shared/lib/hvac-lab/kits/hp";
import { MS_KIT } from "@/shared/lib/hvac-lab/kits/ms";
import { GP_KIT } from "@/shared/lib/hvac-lab/kits/gp";
import { BO_KIT } from "@/shared/lib/hvac-lab/kits/bo";
import { RT_KIT } from "@/shared/lib/hvac-lab/kits/rt";
import { WI_KIT } from "@/shared/lib/hvac-lab/kits/wi";
import { IP_KIT } from "@/shared/lib/hvac-lab/kits/ip";
import { CH_KIT } from "@/shared/lib/hvac-lab/kits/ch";
import { AH_KIT } from "@/shared/lib/hvac-lab/kits/ah";
import { FURNACE_KIT } from "@/shared/lib/hvac-lab/kits/furnace";

type Section = string;
import { callOfTheDay, careerOf, dayNumber, dueCalls, liveStreak } from "@/shared/lib/hvac-lab/game";
import { type Sheet, type SheetCall, type Work, NO_WORK, callId, passed, readSheet, readWork, saveName, saveTry } from "@/shared/lib/hvac-lab/classSheet";
import { ClassBuilder, ClassView } from "./ClassSheet";
import { firstCallFor } from "@/shared/lib/hvac-lab/first-call";
import { type Level, emptyProgress, levelFor, levelsOf, pickCall, type Progress, readProgress, sectionProgress, setLevel, subscribe } from "@/shared/lib/hvac-lab/progress";
import type { LabShop } from "@/shared/lib/store/lab-tools";
import { TOOL_LAB_PATH } from "@/shared/lib/store/paths";
import type { LabMode } from "./LabBench";
import type { AppBrief } from "./LabAppShell";
import { type FrontStart, openGameFront, useInLabApp } from "./LabAppCover";
import { usePlayer } from "./PlayerBadge";
import { savePlayer } from "@/shared/lib/hvac-lab/player";
import { type Dare, readDare } from "@/shared/lib/hvac-lab/dare";
import { countAction } from "./labActions";
import { cleanRoomKey, isRoomKey, newRoomKey } from "@/shared/lib/hvac-lab/room";
import { inRoom, isHost, openRoom, roomNow, savedRoom, startRoomCall, useRoom } from "./roomClient";

/**
 * The lab's front desk: the service call, how to take it, and which parts of
 * the furnace this learner has proven they understand. The bench itself (the
 * furnace model, the pictures, the meter) loads only when someone starts.
 */

const LabBench = dynamic(() => import("./LabBench").then((m) => m.LabBench), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#0b0d0b] text-[#f2d58a]" role="status">
      Opening the Lab{"…"}
    </div>
  ),
});

/**
 * The installed app's own front and the room to play a call together in: loaded only for someone who is in the app
 * (or came in by a room's link), so the web page never carries them. The app's cover is on screen while they load.
 */
const LabAppShell = dynamic(() => import("./LabAppShell").then((m) => m.LabAppShell), {
  ssr: false,
  // (From the web page there is no cover: this holds the screen for the moment the front takes to load.)
  loading: () => (
    <div className="fixed inset-0 z-[56] grid place-items-center bg-[#0b0d0b] text-[#f2d58a]" role="status">
      Opening the Lab{"\u2026"}
    </div>
  ),
});
const LabRoom = dynamic(() => import("./LabRoom").then((m) => m.LabRoom), { ssr: false });

type Open = { readonly mode: LabMode; readonly fault: string | null; readonly n: number; readonly unit: string; readonly daily?: boolean; readonly sheetCall?: SheetCall };

/**
 * The two ways in (owner 2026-12-22: the old "how do you want to take this call" choice confused people; it should
 * say "Watch troubleshooting", then "Start simulator", so nobody leaves before they try one).
 */
const WATCH_TEXT = "A whole call, start to finish";
const SIM_TEXT = "You take the call with your meter";

/**
 * The units you can work on (owner 2026-12-20: "pick a unit to work on" with pictures). Only the gas furnace has a
 * simulator today; the others show as in the shop until theirs is built.
 */
const UNITS: readonly { readonly id: string; readonly name: string; readonly detail: string; readonly image: string; readonly ready: boolean }[] = [
  { id: "furnace", name: "Gas furnace", detail: "No heat \u00b7 80% single stage", image: "/marketing/hvac-lab/furnace-open.webp", ready: true },
  { id: "ac", name: "Air conditioner", detail: "No cooling \u00b7 3-ton split system", image: "/marketing/hvac-lab/unit-ac.webp", ready: true },
  { id: "hp", name: "Heat pump", detail: "Heat, cool and defrost \u00b7 with aux heat", image: "/marketing/hvac-lab/unit-hp.webp", ready: true },
  { id: "ms", name: "Mini split", detail: "Inverter ductless \u00b7 codes, DC volts, boards", image: "/marketing/hvac-lab/unit-ms.webp", ready: true },
  { id: "gp", name: "Gas pack", detail: "Package unit \u00b7 gas heat and cooling", image: "/marketing/hvac-lab/unit-gp.webp", ready: true },
  { id: "bo", name: "Boiler", detail: "Hot water heat \u00b7 pump, damper, pilot, pressure", image: "/marketing/hvac-lab/unit-bo.webp", ready: true },
  { id: "rt", name: "Rooftop unit", detail: "Commercial 40-ton \u00b7 three-phase, VAV, economizer", image: "/marketing/hvac-lab/unit-rt.webp", ready: true },
  { id: "wi", name: "Walk-in cooler and freezer", detail: "Restaurant walk-in \u00b7 R-404A, defrost, controller codes", image: "/marketing/hvac-lab/unit-wi.webp", ready: true },
  { id: "ch", name: "Chiller plant", detail: "500-ton centrifugal · drive, pumps, tower, oil, alarms", image: "/marketing/hvac-lab/unit-ch.webp", ready: true },
  { id: "ah", name: "Air handler", detail: "School VAV unit \u00b7 drive, actuators, economizer, freezestat", image: "/marketing/hvac-lab/unit-ah.webp", ready: true },
  { id: "ip", name: "Trane IntelliPak controls", detail: "Rooftop controls \u00b7 4-20 mA humidity sensors, TD7, LLIDs", image: "/marketing/hvac-lab/unit-ip.webp", ready: false },
];
/** Units still in testing open only from their private link (/hvac-lab?unit=hp) until they pass for the home. */
const TESTING: readonly string[] = ["ip"];

/** One picture per kind of troubleshooting, for the phone's tiles (2026-12-20). */
const SECTION_ICON: Readonly<Record<string, Readonly<Record<string, typeof Wrench>>>> = {
  furnace: { power: Plug, lowVoltage: Zap, call: Thermometer, safeties: ShieldCheck, draft: Wind, ignition: Sparkles, gas: Fuel, flame: Flame, airflow: Fan },
  ac: { power: Plug, call: Thermometer, safeties: ShieldCheck, contactor: ToggleRight, capacitor: BatteryCharging, compressor: CircuitBoard, fan: Fan, refrigerant: Gauge, airflow: Wind },
  hp: { power: Plug, call: Thermometer, valve: ToggleRight, defrost: Snowflake, aux: Flame, outdoor: CircuitBoard, refrigerant: Gauge, airflow: Wind },
  ms: { power: Plug, comm: Radio, boards: CircuitBoard, sensors: Thermometer, motors: Fan, refrigerant: Gauge, heat: Snowflake, air: Wind },
  gp: { power: Plug, thermostat: Thermometer, draft: Wind, ignition: Flame, safeties: ShieldCheck, cooling: ToggleRight, compressor: Gauge, air: Fan },
  bo: { power: Plug, water: Gauge, circulation: Fan, venting: Wind, safeties: ShieldCheck, ignition: Sparkles, gas: Fuel },
  rt: { power: Plug, fan: Fan, economizer: Wind, compressors: CircuitBoard, refrigerant: Gauge, air: Wind, safeties: ShieldCheck },
  wi: { power: Plug, defrost: Snowflake, box: Wind, refrigerant: Gauge },
  ch: { power: Plug, water: Fan, refrigerant: Gauge, controls: CircuitBoard },
  ip: { wiring: Zap, sensor: Thermometer, supply: CircuitBoard },
  ah: { power: Plug, fan: Fan, water: Gauge, controls: Thermometer },
};
/** The call each unit opens with: what it is, and what the customer said. */
const UNIT_BRIEF: Readonly<Record<string, AppBrief>> = {
  furnace: { title: "Service call: no heat.", text: "62\u00b0F inside, thermostat set to 70\u00b0F. 80% gas furnace, 80,000 BTU, single stage.", quote: "\u201cIt worked fine yesterday.\u201d" },
  ac: { title: "Service call: no cooling.", text: "Summer calls, 84 to 100\u00b0F outside. 3-ton R-410A split system.", quote: "\u201cIt was fine last week.\u201d" },
  hp: { title: "Service call: heat pump.", text: "Winter and summer calls. 3-ton R-410A heat pump, electric air handler with 10 kW of heat strips.", quote: "\u201cIt\u2019s blowing, but something\u2019s not right.\u201d" },
  ms: { title: "Service call: mini split.", text: "Summer and winter calls. 12,000 BTU inverter heat pump, one wall head.", quote: "\u201cThere\u2019s a little light blinking on it.\u201d" },
  gp: { title: "Service call: package unit.", text: "Winter and summer calls. 3-ton gas pack: 60,000 BTU gas heat, cooling and the blower in one box.", quote: "\u201cIt starts up, clicks a few times, and gives up.\u201d" },
  bo: { title: "Service call: boiler.", text: "Winter calls. Cast-iron gas boiler, spark-lit pilot, hot water to radiators.", quote: "\u201cThe boiler\u2019s hot, but the radiators are cold.\u201d" },
  rt: { title: "Service call: commercial rooftop unit.", text: "Cooling days at a library or office building. 40-ton VAV rooftop: three-phase, three compressors, a drive on the supply fan, an economizer.", quote: "\u201cThe building\u2019s at 79 and climbing.\u201d" },
  wi: { title: "Service call: restaurant walk-in.", text: "A walk-in freezer or cooler that won\u2019t hold temperature. Packaged top-mount unit on the box\u2019s roof, R-404A, electric defrost, a controller with alarm codes.", quote: "\u201cOur walk-in freezer is reading 12 degrees.\u201d" },
  ch: { title: "Service call: chiller plant.", text: "The chilled water plant of a hospital, a school or an office tower. A 500-ton centrifugal chiller on R-134a with a variable speed drive, its pumps and a cooling tower.", quote: "\u201cThe chiller tripped on an alarm and won\u2019t start back up.\u201d" },
  ah: { title: "Service call: school air handler.", text: "A classroom wing\u2019s VAV air handler: a drive on the supply fan, 2-10 V valve and damper actuators, an economizer, a freezestat, chilled water from the plant.", quote: "\u201cThe classrooms are getting hot.\u201d" },
  ip: { title: "Service call: Trane IntelliPak controls.", text: "An IntelliPak 1 rooftop with Symbio 800 controls and a comparative enthalpy economizer. Two 4-20 mA humidity sensors, the TD7 touchscreen, the LLIDs.", quote: "\u201cThe alarm on the rooftop unit\u2019s touchscreen is back.\u201d" },
};
const KITS: Readonly<Record<string, AnyKit>> = { furnace: FURNACE_KIT, ac: AC_KIT, hp: HP_KIT, ms: MS_KIT, gp: GP_KIT, bo: BO_KIT, rt: RT_KIT, wi: WI_KIT, ch: CH_KIT, ip: IP_KIT, ah: AH_KIT };
/** Watch troubleshooting is spoken only where the walkthrough is recorded (the furnace); elsewhere it plays in words. */
const watchText = (unit: string) => (unit === "furnace" ? "A tech talks you through a whole call" : WATCH_TEXT);

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2d58a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0e0a]";

export function LabHome({ shop }: { /** Amazon links for the tools a finished call can name. */ readonly shop?: LabShop }) {
  const progress = useSyncExternalStore(subscribe, readProgress, emptyProgress);
  // The simulator gives hints when you ask, unless you'd rather work it on your own.
  // (The switch is the player's own setting, remembered on their device.)
  const { hints } = usePlayer();
  const setHints = (on: boolean) => void savePlayer({ hints: on });
  const sim: LabMode = hints ? "help" : "solo";
  const [section, setSection] = useState<Section | null>(null);
  // Units in testing open only from their private link until approved for the Lab home.
  const [unitId, setUnitId] = useState<string>("furnace");
  const [testing, setTesting] = useState<string | null>(null);
  const kit = KITS[unitId] ?? FURNACE_KIT;
  const brief = UNIT_BRIEF[kit.id] ?? UNIT_BRIEF.furnace;
  // The installed app has its own front (title screen, unit board); a browser tab shows the page as it always has.
  const inApp = useInLabApp();
  const SECTIONS = kit.sections as readonly { readonly id: string; readonly title: string; readonly text: string }[];
  const [open, setOpen] = useState<Open | null>(null);
  // A friend's dare, when this visit came from their link: the call it is for, and the score to beat.
  const [dare, setDare] = useState<{ readonly id: string; readonly dare: Dare } | null>(null);

  const start = useCallback(
    (next: LabMode, avoid: string | null = null, assigned: string | null = null, inSection?: Section | null, unit: string = kit.id, daily = false, sheetCall?: SheetCall) => {
      const k = KITS[unit] ?? FURNACE_KIT;
      // The tour is the furnace's; every other mode takes a call from the chosen unit.
      const part = inSection === undefined ? section : inSection;
      // A brand new player's first simulator call is a fixed, plain one (first-call.ts).
      const now = readProgress();
      const level = levelFor(now, unit, k.faults);
      const first = (next === "help" || next === "solo") && !avoid && !part && !now.level[unit] ? firstCallFor(now, unit) : null;
      const fault = next === "tour" ? null : (assigned ?? first ?? pickCall(now, part, avoid, Math.random, k.faults, level));
      if (next !== "tour") savePlayer({ last: unit });
      setOpen((was) => {
        if (!was) window.history.pushState({ lab: true }, "");
        return { mode: next, fault, n: (was?.n ?? 0) + 1, unit: next === "tour" ? "furnace" : unit, daily, sheetCall };
      });
    },
    [kit.id, section],
  );

  // The browser's Back button leaves the bench, not the page.
  useEffect(() => {
    const back = () => setOpen(null);
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  // /hvac-lab?start=live opens straight onto the bench (the live stream
  // shortcut), and /hvac-lab?call=12 opens the call an instructor assigned.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const asked_unit = query.get("unit") ?? "";
    const unit = KITS[asked_unit] ? asked_unit : "furnace";
    const call = (KITS[unit] ?? FURNACE_KIT).faultForCall(Number(query.get("call")));
    const asked = query.get("start") ?? (call ? "help" : null);
    const id = window.setTimeout(() => {
      if (unit !== "furnace") {
        if ((TESTING as readonly string[]).includes(unit)) setTesting(unit);
        setUnitId(unit);
      }
      const dared = call ? readDare(query) : null;
      if (call && dared) {
        setDare({ id: call.id, dare: dared });
        countAction("dare-opened", false);
      }
      if (asked === "live" || asked === "help" || asked === "solo" || asked === "tour" || asked === "watch") start(asked, null, call?.id ?? null, undefined, unit);
    }, 0);
    return () => window.clearTimeout(id);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A class sheet, from its link; or the instructor's builder (?class=new).
  const [sheet, setSheet] = useState<Sheet | "new" | null>(null);
  const [work, setWork] = useState<Work>(NO_WORK);
  useEffect(() => {
    const id = window.setTimeout(() => {
      const query = new URLSearchParams(window.location.search);
      const s = query.get("class") === "new" ? "new" : readSheet(query, (u, n) => KITS[u] !== undefined && KITS[u].faultForCall(n) !== undefined);
      if (!s) return;
      setSheet(s);
      if (s !== "new") setWork(readWork(s));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const startSheetCall = (s: Sheet, c: SheetCall) => {
    const f = KITS[c.unit]?.faultForCall(c.call);
    if (f) start(s.hints ? "help" : "solo", null, f.id, undefined, c.unit, false, c);
  };
  const leaveSheet = () => {
    // (Keeps what this step of the history already knows: in the app it says which screen this is.)
    window.history.replaceState(window.history.state, "", window.location.pathname);
    setSheet(null);
  };

  // A room (LabRoom.tsx): the host's call opens for the whole crew, here.
  const room = useRoom();
  const startCrewCall = (unit: string, avoid: string | null = null, picked = 0) => {
    const k = KITS[unit];
    if (!k) return;
    // The host's own pick when it is a call this unit has; otherwise one drawn the way calls come in.
    const call = picked && k.faultForCall(picked) ? picked : (k.callNumber(pickCall(readProgress(), null, avoid, Math.random, k.faults)) as number);
    startRoomCall({ unit, call, hints });
  };
  // (Through a dropped connection too: a call must not start over when the line comes back.)
  const crewCall = inRoom(room) ? (room.call?.n ?? 0) : 0;
  // The call this player was already working when they opened a room on it (Invite, on the bench): it carries on.
  const carried = useRef(0);
  useEffect(() => {
    if (!crewCall || carried.current === crewCall) {
      if (!crewCall) carried.current = 0;
      return;
    }
    const c = roomNow().call;
    const f = crewCall && c ? KITS[c.unit]?.faultForCall(c.call) : undefined;
    if (!c || !f) return;
    const id = window.setTimeout(() => {
      setUnitId(c.unit);
      setSection(null);
      start(c.hints ? "help" : "solo", null, f.id, undefined, c.unit);
      if (roomNow().crew.length > 1) countAction("room-call");
    }, 0);
    return () => window.clearTimeout(id);
    // Once for each call the host starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crewCall]);

  // Invite, on the bench: a room is made on the call being worked, as it stands, and whoever joins lands on it.
  const inviteIntoCall = () => {
    const call = open?.fault ? (KITS[open.unit]?.callNumber(open.fault) as number | undefined) : undefined;
    if (!open || !call || roomNow().key) return; // (already in a room: the sheet shows its key)
    carried.current = 1;
    countAction("room-made");
    void openRoom(newRoomKey(), "make", { unit: open.unit, call, hints: open.mode === "help", n: 1 });
  };
  // A room this tab was in before a reload (or before a phone put the page away): back into it, in the same seat.
  useEffect(() => {
    const kept = savedRoom();
    const linked = cleanRoomKey(new URLSearchParams(window.location.search).get("join") ?? "");
    if (!kept || (isRoomKey(linked) && linked !== kept.key)) return;
    const id = window.setTimeout(() => {
      void openRoom(kept.key, kept.made ? "make" : "join");
      // (With a call on, the bench opens on it; with none, the room's own screen is where to wait.)
      if (!kept.call) openGameFront("room");
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const proven = Object.values(progress.solved).filter(Boolean).length;
  // Tapping a unit's picture starts a call on it (2027-01-01: tapping only selected it, and nothing seemed to happen).
  // "Pick a part" on the picture selects it instead and brings its parts list into view.
  const startUnit = (u: string) => {
    setUnitId(u);
    setSection(null);
    start(sim, null, null, null, u);
  };
  const pickParts = (u: string) => {
    setUnitId(u);
    setSection(null);
    window.setTimeout(() => {
      const shown = ["lab-parts-phone", "lab-progress"].map((id) => document.getElementById(id)).find((el) => el && el.offsetParent !== null);
      shown?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };
  // From the web page, the player's card and playing a call together open in the game's front (LabAppShell), in this tab.
  const front = (to: FrontStart) => {
    countAction("front-web");
    openGameFront(to);
  };
  const game = <GameStrip progress={progress} onStart={(unit, id, daily) => { setUnitId(unit); setSection(null); start(sim, null, id, undefined, unit, daily); }} onCard={inApp ? undefined : () => front("player")} />;
  // Side by side on a phone (owner 2026-12-20: side by side, not stacked).
  const forClass = (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => front("room")} data-cta="hvac-lab-together" className={`inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl border border-[#d4af58] bg-[#d4af58]/15 px-2 text-[15px] font-semibold text-[#f7f3ea] active:bg-[#d4af58]/25 ${ring}`}>
        <Users aria-hidden="true" className="h-5 w-5 shrink-0 text-[#e2c27e]" /> Play together
      </button>
      <button type="button" onClick={() => { setSheet("new"); window.scrollTo({ top: 0 }); }} data-cta="hvac-lab-class" aria-label="Teachers: make a class sheet" className={`inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.24)] px-2 text-[15px] font-semibold text-[#f7f3ea] hover:border-[#d4af58] ${ring}`}>
        <ClipboardList aria-hidden="true" className="h-5 w-5 shrink-0 text-[#d4af58]" /> Class sheet
      </button>
    </div>
  );
  const classBuilder = <ClassBuilder kits={KITS} units={UNITS.filter((u) => u.ready)} onClose={leaveSheet} />;
  const classView = (s: Sheet) => <ClassView sheet={s} work={work} kits={KITS} units={UNITS} onName={(n) => setWork(saveName(s, n))} onStart={(c) => startSheetCall(s, c)} onLeave={leaveSheet} />;
  return (
    <>
      {inApp ? (
        <LabAppShell
          units={UNITS.map((u) => ({ ...u, tile: TILE_PICTURES[u.id] }))}
          kits={KITS}
          testing={testing}
          progress={progress}
          kit={kit}
          brief={brief}
          icons={SECTION_ICON[kit.id] ?? {}}
          game={game}
          ways={
            <div className="grid gap-2">
              <Levels unit={kit.id} name={kit.name} progress={progress} faults={kit.faults} />
              <Ways unit={kit.id} hints={hints} onHints={setHints} onWatch={() => { setSection(null); start("watch", null, null, null); }} onSim={() => { setSection(null); start(sim, null, null, null); }} wide="sm" />
            </div>
          }
          sheet={sheet === "new" ? classBuilder : sheet ? classView(sheet) : null}
          onUnit={(u) => { setUnitId(u); setSection(null); }}
          onPart={(id) => { setSection(id); start(sim, null, null, id); }}
          onRandom={() => { setSection(null); start(sim, null, null, null); }}
          onTour={() => start("tour")}
          onClass={() => setSheet("new")}
          onReplay={(u, id) => { setUnitId(u); setSection(null); start(sim, null, id, undefined, u); }}
          room={(onCard) => <LabRoom units={UNITS} kits={KITS} hints={hints} onHints={setHints} onStart={(u, n) => startCrewCall(u, null, n)} onCard={onCard} />}
        />
      ) : <>
      {sheet === "new" ? classBuilder : null}
      {sheet && sheet !== "new" ? classView(sheet) : null}
      {sheet ? null : <>
      {/* PHONES (owner 2026-12-20): every kind of troubleshooting is on the first screen, and a tap starts that call. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:hidden">
        {game}
        <Units unit={unitId} testing={testing} onStart={startUnit} onParts={pickParts} />
        <Levels unit={kit.id} name={kit.name} progress={progress} faults={kit.faults} />
        <Ways unit={kit.id} hints={hints} onHints={setHints} onWatch={() => { setSection(null); start("watch", null, null, null); }} onSim={() => { setSection(null); start(sim, null, null, null); }} />
        {/* The tools link shares this heading's line, so nothing moves down the screen. */}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
          <h2 id="lab-parts-phone" className="text-[17px] font-semibold text-[#f7f3ea]">Or practice one part</h2>
          <Link href={TOOL_LAB_PATH} data-cta="hvac-lab-tools" className={`-my-1.5 inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-sm text-[13.5px] font-semibold text-[#e2c27e] ${ring}`}>
            <Wrench aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> Tools in these calls
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-2">
          <li className="col-span-2">
            <button
              type="button"
              data-cta="hvac-lab-tile-any"
              onClick={() => { setSection(null); start(sim, null, null, null); }}
              className={`flex min-h-[3.5rem] w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] px-4 text-left font-semibold text-[#14120e] ${ring}`}
            >
              <span className="flex items-center gap-2.5">
                <Shuffle aria-hidden="true" className="h-5 w-5" /> Simulator: a random call
              </span>
              <ArrowRight aria-hidden="true" className="h-5 w-5" />
            </button>
          </li>
          {SECTIONS.map((sec) => {
            const done = sectionProgress(progress, sec.id, kit.faults);
            const Icon = SECTION_ICON[kit.id]?.[sec.id] ?? Wrench;
            return (
              <li key={sec.id}>
                <button
                  type="button"
                  data-cta={`hvac-lab-tile-${sec.id}`}
                  onClick={() => { setSection(sec.id); start(sim, null, null, sec.id); }}
                  className={`flex min-h-[4.75rem] w-full flex-col justify-between gap-1.5 rounded-xl border border-[rgba(230,227,220,0.16)] bg-[rgba(255,255,255,0.03)] p-3 text-left active:border-[#d4af58] ${ring}`}
                >
                  <span className="flex items-center justify-between">
                    <Icon aria-hidden="true" className="h-5 w-5 text-[#d4af58]" />
                    <span className={`text-[12.5px] tabular-nums ${done.proven === done.total ? "text-[#8fd3b0]" : "text-[#a89c88]"}`}>
                      {done.proven}/{done.total}
                    </span>
                  </span>
                  <span className="text-[15px] font-semibold leading-tight text-[#f7f3ea]">{sec.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => start("tour")}
          data-cta="hvac-lab-tour"
          className={`inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.24)] text-[15px] font-semibold text-[#f7f3ea] ${ring}`}
        >
          <GraduationCap aria-hidden="true" className="h-5 w-5 text-[#d4af58]" /> New to this? See how it works first
        </button>
        {forClass}
      </div>

      <div className="grid gap-4 max-sm:hidden sm:gap-4">
        {/* One line of buttons, then the equipment (owner: items start right under the menu). */}
        <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          {game}
          <Ways row unit={kit.id} hints={hints} onHints={setHints} onWatch={() => start("watch")} onSim={() => start(sim)} />
        </div>
        <Units unit={unitId} testing={testing} onStart={startUnit} onParts={pickParts} />
        <div className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)]">
          <p className="text-[14px] font-semibold text-[#f7f3ea]">{kit.name} level</p>
          <Levels unit={kit.id} name={kit.name} progress={progress} faults={kit.faults} />
        </div>
        <div className="rounded-xl bg-[#f8f3e8] px-5 py-3 text-[14.5px] text-[#3b3527]">
          <h2 className="inline font-semibold text-[#14120e]">{brief.title}</h2> {brief.text} <span className="text-[#14120e]">{brief.quote}</span>
        </div>

        <p className="-mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-[#c9bfae]">
          <HintsSwitch hints={hints} onHints={setHints} />
          <Link href={TOOL_LAB_PATH} data-cta="hvac-lab-tools" className={`inline-flex items-center gap-1.5 font-semibold text-[#e2c27e] underline-offset-4 hover:text-[#f7f3ea] hover:underline ${ring}`}>
            <Wrench aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> Tools used in these calls
          </Link>
          <button type="button" onClick={() => front("room")} data-cta="hvac-lab-together" className={`inline-flex items-center gap-1.5 font-semibold text-[#e2c27e] underline-offset-4 hover:text-[#f7f3ea] hover:underline ${ring}`}>
            <Users aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> Play a call with a friend
          </button>
          <button type="button" onClick={() => start("tour")} data-cta="hvac-lab-tour" className={`inline-flex items-center gap-1.5 underline-offset-4 hover:text-[#f7f3ea] hover:underline ${ring}`}>
            <GraduationCap aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> New to this? See how it works first
          </button>
          <button type="button" onClick={() => start("live")} data-cta="hvac-lab-live" className={`inline-flex items-center gap-1.5 underline-offset-4 hover:text-[#f7f3ea] hover:underline max-lg:hidden ${ring}`}>
            <Radio aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> Live stream view
          </button>
          <button type="button" onClick={() => { setSheet("new"); window.scrollTo({ top: 0 }); }} data-cta="hvac-lab-class" className={`inline-flex items-center gap-1.5 underline-offset-4 hover:text-[#f7f3ea] hover:underline ${ring}`}>
            <ClipboardList aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> Teachers: make a class sheet
          </button>
        </p>
      </div>

      <section aria-labelledby="lab-progress" className="mt-10 max-sm:hidden lg:col-span-2 lg:mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="lab-progress" className="text-xl font-semibold text-[#f7f3ea]">
            The whole {kit.noun}, in {["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][kit.sections.length] ?? kit.sections.length} parts
          </h2>
          <p className="text-sm text-[#c9bfae]">
            {proven ? `${proven} of ${kit.faults.length} problems proven on this device` : `${kit.faults.length} different problems. Pick a part to practice, or get one at random.`}
          </p>
        </div>
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
          <li>
            <button
              type="button"
              aria-pressed={section === null}
              onClick={() => setSection(null)}
              className={`flex h-full w-full flex-col rounded-xl border px-4 py-3 text-left ${ring} ${section === null ? "border-[#d4af58] bg-[#d4af58]/15" : "border-[rgba(230,227,220,0.14)] hover:border-[#d4af58]/60"}`}
            >
              <span className="flex items-center gap-2 font-semibold text-[#f7f3ea]">
                <Shuffle aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> Anything
              </span>
              <span className="mt-1 text-[13.5px] leading-snug text-[#c9bfae]">A random problem, the way real calls come in.</span>
            </button>
          </li>
          {SECTIONS.map((s) => {
            const done = sectionProgress(progress, s.id, kit.faults);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={section === s.id}
                  onClick={() => setSection(s.id)}
                  className={`flex h-full w-full flex-col rounded-xl border px-4 py-3 text-left ${ring} ${section === s.id ? "border-[#d4af58] bg-[#d4af58]/15" : "border-[rgba(230,227,220,0.14)] hover:border-[#d4af58]/60"}`}
                >
                  <span className="flex items-center justify-between gap-2 font-semibold text-[#f7f3ea]">
                    {s.title}
                    <span className={`text-[13px] tabular-nums ${done.proven === done.total ? "text-[#8fd3b0]" : "text-[#a89c88]"}`}>
                      {done.proven}/{done.total}
                    </span>
                  </span>
                  <span className="mt-1 text-[13.5px] leading-snug text-[#c9bfae]">{s.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      </>}
      </>}

      {open ? createPortal(
        <LabBench
          key={open.n}
          shop={shop}
          mode={open.mode}
          kit={KITS[open.unit] ?? FURNACE_KIT}
          fault={open.fault ? ((KITS[open.unit] ?? FURNACE_KIT).faultById(open.fault) ?? null) : null}
          daily={open.daily === true}
          dare={dare && dare.id === open.fault ? dare.dare : undefined}
          crew={inRoom(room)}
          // Another piece of equipment from the bench's own top bar: a new call on it. Not in a crew room (the host
          // picks) or on a class sheet (the instructor did).
          units={inRoom(room) || open.sheetCall ? undefined : UNITS.filter((u) => u.ready || u.id === open.unit)}
          onUnit={(unit) => {
            setUnitId(unit);
            setSection(null);
            start(open.mode, null, null, null, unit);
          }}
          onInvite={open.fault && !open.sheetCall && open.mode !== "tour" && open.mode !== "watch" ? inviteIntoCall : undefined}
          onFinished={open.sheetCall && sheet && sheet !== "new" ? (t) => setWork(saveTry(sheet, open.sheetCall as SheetCall, t)) : undefined}
          onClose={() => window.history.back()}
          onAnother={() => {
            // In a room the host picks the next call for everyone; the rest of the crew goes back to the room to wait.
            if (inRoom(room)) {
              if (isHost(room)) startCrewCall(open.unit, open.fault);
              else window.history.back();
              return;
            }
            // On a class sheet: the next call not passed yet, or back to the sheet when that was the last.
            if (open.sheetCall && sheet && sheet !== "new") {
              const now = open.sheetCall;
              const at = sheet.calls.findIndex((c) => callId(c) === callId(now));
              const order = [...sheet.calls.slice(at + 1), ...sheet.calls.slice(0, at)];
              const next = order.find((c) => !passed(sheet, readWork(sheet), c));
              if (next) startSheetCall(sheet, next);
              else window.history.back();
              return;
            }
            start(open.mode === "tour" ? "help" : open.mode, open.fault, null, undefined, open.unit);
          }}
          onTry={() => start("help", open.fault, null, open.fault ? ((KITS[open.unit] ?? FURNACE_KIT).faultById(open.fault)?.section ?? null) : null, open.unit)}
        />,
        document.body,
      ) : null}
    </>
  );
}

/** The two ways in, side by side (owner 2026-12-20: phone buttons side by side, not stacked), and the hints switch. */
function Ways({ unit, hints, onHints, onWatch, onSim, wide = false, row = false }: { readonly unit: string; readonly hints: boolean; readonly onHints: (on: boolean) => void; readonly onWatch: () => void; readonly onSim: () => void; /** "sm": compact on a phone, wide from a tablet up (the app's unit screen is one layout for both). */ readonly wide?: boolean | "sm"; /** The web page's one line: the two buttons alone, beside the rank and the day's call. */ readonly row?: boolean }) {
  if (row)
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <button type="button" onClick={onWatch} data-cta="hvac-lab-watch" title={watchText(unit)} className={`flex min-h-[4.25rem] items-center justify-center gap-2 rounded-xl border border-[#d4af58] px-3 text-center font-semibold leading-tight text-[#f2d58a] hover:bg-[#d4af58]/15 ${ring}`}>
          <Play aria-hidden="true" className="h-5 w-5 shrink-0" /> Watch troubleshooting
        </button>
        <button type="button" onClick={onSim} data-cta="hvac-lab-start" title={SIM_TEXT} className={`flex min-h-[4.25rem] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f2d58a] to-[#c39a45] px-3 text-center text-[17px] font-semibold leading-tight text-[#14120e] shadow-[0_8px_24px_rgba(212,175,88,0.25)] hover:brightness-110 ${ring}`}>
          <Wrench aria-hidden="true" className="h-5 w-5 shrink-0" /> Start simulator
        </button>
      </div>
    );
  const big = wide === "sm" ? "min-h-[4.25rem] px-3 text-[15.5px] sm:min-h-[4.6rem] sm:px-5 sm:text-[17px]" : wide ? "min-h-[4.6rem] px-5 text-[17px]" : "min-h-[4.25rem] px-3 text-[15.5px]";
  const sub = wide === true ? "" : "max-sm:hidden";
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2.5">
        <button type="button" onClick={onWatch} data-cta="hvac-lab-watch" className={`flex flex-col items-start justify-center gap-0.5 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] text-left font-semibold text-[#14120e] hover:brightness-110 ${big} ${ring}`}>
          <span className="flex items-center gap-2 leading-tight"><Play aria-hidden="true" className="h-5 w-5 shrink-0" /> Watch troubleshooting</span>
          <span className={`text-[12.5px] font-medium leading-snug text-[#3b2f17] ${sub}`}>{watchText(unit)}</span>
        </button>
        <button type="button" onClick={onSim} data-cta="hvac-lab-start" className={`flex flex-col items-start justify-center gap-0.5 rounded-xl bg-[#f8f3e8] text-left font-semibold text-[#14120e] hover:bg-white ${big} ${ring}`}>
          <span className="flex items-center gap-2 leading-tight"><Wrench aria-hidden="true" className="h-5 w-5 shrink-0" /> Start simulator</span>
          <span className={`text-[12.5px] font-medium leading-snug text-[#5a5141] ${sub}`}>{SIM_TEXT}</span>
        </button>
      </div>
      <HintsSwitch hints={hints} onHints={onHints} />
    </div>
  );
}

function HintsSwitch({ hints, onHints }: { readonly hints: boolean; readonly onHints: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={hints} onClick={() => onHints(!hints)} className={`ml-auto inline-flex min-h-[2.25rem] items-center gap-2 rounded-lg px-1 text-[13.5px] text-[#c9bfae] ${ring}`}>
      <Lightbulb aria-hidden="true" className="h-4 w-4 text-[#d4af58]" /> Hints in the simulator
      <span className={`relative h-5 w-9 rounded-full transition-colors ${hints ? "bg-[#d4af58]" : "bg-[rgba(230,227,220,0.22)]"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-[#14120e] transition-[left] ${hints ? "left-[18px]" : "left-0.5"}`} />
      </span>
      <span className="w-6 text-left font-semibold text-[#f7f3ea]">{hints ? "On" : "Off"}</span>
    </button>
  );
}

/**
 * The three levels on the chosen unit, with what's proven on each (2027-01-01: "people can have different levels and
 * get their way to solving problems"). Nothing is locked; the next call comes from the level picked.
 */
function Levels({ unit, name, progress, faults }: { readonly unit: string; readonly name: string; readonly progress: Progress; readonly faults: Parameters<typeof levelsOf>[1] }) {
  const current = levelFor(progress, unit, faults);
  const pick = (level: Level) => {
    setLevel(unit, level);
    countAction("level-picked");
  };
  return (
    <div role="group" aria-label={`${name}: pick a level`} className="grid grid-cols-3 gap-2">
      {levelsOf(progress, faults).map((l) => (
        <button key={l.level} type="button" aria-pressed={current === l.level} onClick={() => pick(l.level)} data-cta={`hvac-lab-level-${l.level}`} className={`grid min-h-[3.25rem] content-center justify-items-center gap-1 rounded-xl border px-2 py-1.5 leading-tight ${current === l.level ? "border-[#d4af58] bg-[#d4af58]/15 text-[#f7f3ea]" : "border-[rgba(230,227,220,0.18)] text-[#c9bfae] hover:border-[#d4af58]/60"} ${ring}`}>
          <span className="text-[13.5px] font-semibold">
            Level {l.level} <span className="max-sm:hidden">&middot; {l.name}</span>
          </span>
          <span className="text-[12px]">{l.proven === l.total ? "All proven" : `${l.proven} of ${l.total} proven`}</span>
          <span className="h-1 w-full max-w-[9rem] overflow-hidden rounded-full bg-[rgba(230,227,220,0.14)]" aria-hidden="true">
            <span className="block h-full rounded-full bg-[#d4af58]" style={{ width: `${l.total ? Math.round((l.proven / l.total) * 100) : 0}%` }} />
          </span>
        </button>
      ))}
    </div>
  );
}

/** The units, a row of pictures you can swipe on a phone. Tapping one starts a call on it. */
function Units({ unit, testing, onStart, onParts }: { readonly unit: string; readonly testing: string | null; readonly onStart: (unit: string) => void; readonly onParts: (unit: string) => void }) {
  // Drawn twice (a phone layout and a computer layout), so the heading needs its own id each time.
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-baseline justify-between sm:sr-only">
        <h2 id={headingId} className="text-[17px] font-semibold text-[#f7f3ea] sm:text-lg">
          Tap a unit to start a call
        </h2>
        <span className="text-[12.5px] text-[#a89c88] sm:hidden">swipe {"\u2192"}</span>
      </div>
      <ul className="-mx-4 mt-2.5 sm:mt-0 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-6">
        {UNITS.map((u) => {
          const playable = u.ready || u.id === testing;
          const chosen = playable && unit === u.id;
          const tag = u.ready ? `${(KITS[u.id] ?? FURNACE_KIT).faults.length} calls` : playable ? "In testing" : "In the shop";
          return (
            <li key={u.id} className="group relative w-[68%] shrink-0 snap-start sm:w-auto">
              <button
                type="button"
                disabled={!playable}
                onClick={() => onStart(u.id)}
                data-cta={`hvac-lab-unit-${u.id}`}
                className={`relative h-full w-full overflow-hidden rounded-2xl border text-left sm:flex sm:flex-col sm:rounded-xl ${ring} ${chosen ? "border-[#d4af58] shadow-[0_0_0_1px_#d4af58,0_0_22px_rgba(212,175,88,0.28)]" : "border-[rgba(212,175,88,0.24)] enabled:hover:border-[#d4af58]/70"} bg-[#14150f] disabled:cursor-default`}
              >
                <span className={`absolute left-2.5 top-2.5 z-[1] rounded-full border border-[rgba(212,175,88,0.55)] px-2 py-0.5 text-[11.5px] font-bold ${u.ready ? "bg-[rgba(10,11,9,0.82)] text-[#f2d58a]" : "bg-[#f2d58a] text-[#14120e]"}`}>
                  {tag}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element -- small fixed cards; the furnace picture is already a sized webp */}
                <picture className="contents">
                  {TILE_PICTURES[u.id]?.close ? <source media="(min-width: 640px)" srcSet={TILE_PICTURES[u.id]?.close?.src} /> : null}
                  <img src={TILE_PICTURES[u.id]?.src ?? u.image} alt="" loading={u.id === UNITS[0].id ? "eager" : "lazy"} fetchPriority={u.id === UNITS[0].id ? "high" : "auto"} style={cardCrop(TILE_PICTURES[u.id])} className={`h-32 w-full shrink-0 bg-black object-cover object-(--at) sm:object-(--at-close) ${playable ? "" : "opacity-60 grayscale-[40%]"}`} />
                </picture>
                <span className="block px-3 py-2.5 sm:py-2">
                  <span className="block font-semibold text-[#f7f3ea]">{u.name}</span>
                  <span className="block text-[12.5px] text-[#a89c88]">{playable ? u.detail : `${u.detail}. Coming soon.`}</span>
                </span>
                {playable ? (
                  <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-16 z-[1] flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-[#f2d58a] to-[#c39a45] px-3.5 py-1.5 text-[13px] font-bold text-[#14120e] opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 max-sm:hidden">
                    <Play className="h-3.5 w-3.5 fill-current" /> Start a call
                  </span>
                ) : null}
              </button>
              {playable ? (
                <button type="button" aria-pressed={chosen} aria-label={`Pick a part of the ${u.name.toLowerCase()} to practice`} onClick={() => onParts(u.id)} data-cta={`hvac-lab-parts-${u.id}`} className={`absolute right-2 top-2 z-[2] min-h-[2rem] rounded-full border border-[rgba(230,227,220,0.35)] bg-[rgba(10,11,9,0.82)] px-2.5 text-[11.5px] font-semibold text-[#f7f3ea] hover:border-[#d4af58] ${ring}`}>
                  Pick a part
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The wide pictures on the tiles (2026-12-28, Phase 6): each training unit photographed in the Altair HVAC Lab bay with
 * the Altair door on it, framed so a tile can crop it. The furnace and the chiller use the home page's showcase
 * renders. A unit with no entry (the Trane IntelliPak, which keeps its maker's name) shows its own picture.
 */
const TILE_PICTURES: Readonly<Record<string, { readonly src: string; readonly at: string; /** A closer picture for the narrower cards from tablet size up. */ readonly close?: { readonly src: string; readonly at: string }; /** The full picture, for the unit screen on a computer. */ readonly wide?: { readonly src: string; readonly at: string } }>> = {
  // A phone card is wide enough for the whole scene, sign and all; from tablet size up, the furnace alone.
  furnace: { src: "/marketing/hero/lab-furnace-card.webp", at: "75% 50%", close: { src: "/marketing/hero/lab-furnace-close.webp", at: "60% 80%" }, wide: { src: "/marketing/hero/lab-furnace.webp", at: "16% 50%" } },
  ch: { src: "/marketing/hero/lab-chiller-card.webp", at: "20% 50%", wide: { src: "/marketing/hero/lab-chiller.webp", at: "12% 50%" } },
  ...Object.fromEntries(["ac", "hp", "ms", "gp", "bo", "rt", "wi", "ah"].map((id) => [id, { src: `/marketing/hvac-lab/tile-${id}.webp`, at: "50% 60%" }])),
};

/** Where a card crops its picture from, at each width of card. */
function cardCrop(tile: (typeof TILE_PICTURES)[string] | undefined): CSSProperties {
  const at = tile?.at ?? "50% 30%";
  return { "--at": at, "--at-close": tile?.close?.at ?? at } as CSSProperties;
}

const UNIT_NAMES: Readonly<Record<string, string>> = Object.fromEntries(UNITS.map((u) => [u.id, u.name]));

/**
 * The game strip (2026-12-21): your rank, today's Call of the Day with your streak, and the calls back for another try.
 * Three compact buttons side by side on a phone (owner 2026-12-20: side by side, not stacked).
 */
function GameStrip({ progress, onStart, onCard }: { readonly progress: ReturnType<typeof readProgress>; readonly onStart: (unit: string, id: string, daily: boolean) => void; /** On the web page: the rank opens the player's own card. */ readonly onCard?: () => void }) {
  // The day is read on the client only (server and browser can disagree near midnight).
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setDay(dayNumber()), 0);
    return () => window.clearTimeout(id);
  }, []);
  if (day === null) return <div className="h-[86px] sm:h-[4.25rem]" aria-hidden="true" />;
  const career = careerOf(progress.solved);
  const today = callOfTheDay(day);
  const doneToday = progress.streak.last === day;
  const streak = liveStreak(progress.streak, day);
  const due = dueCalls(progress.review, day);
  const waiting = Object.keys(progress.review).length;
  const next = career.next;
  // What the next rank still needs, in the order a player can do something about it.
  const need = !next ? "" : career.proven < next.proven ? `${next.proven - career.proven} more to ${next.title}` : career.units < next.units ? `Try another unit for ${next.title}` : `${next.hard - career.hard} harder calls to ${next.title}`;
  const cell = `flex min-h-[86px] sm:min-h-[4.25rem] min-w-0 flex-col justify-center overflow-hidden rounded-xl border px-2.5 py-2 text-left sm:px-3.5 ${ring}`;
  const head = "text-[12px] font-semibold leading-tight sm:text-[13px]";
  const big = "text-[14.5px] font-semibold leading-tight text-[#f7f3ea] sm:text-base";
  const small = "mt-1 text-[12px] leading-tight text-[#c9bfae] sm:text-[13px]";
  return (
    <section aria-label="Your game" className="grid grid-cols-3 gap-2 sm:gap-3">
      {onCard ? (
        <button type="button" onClick={onCard} data-cta="hvac-lab-card" aria-label={`Your rank: ${career.rank.title}. Open your player card.`} className={`${cell} border-[rgba(230,227,220,0.14)] hover:border-[#d4af58]/60`}>
        <span className={`${head} flex items-center justify-between gap-1 text-[#a89c88]`}>
          Your rank
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-[#d4af58]" />
        </span>
        <span className={big}>{career.rank.title}</span>
        {next ? (
          <>
            <span className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[rgba(230,227,220,0.12)] sm:hidden" aria-hidden="true">
              <span className="block h-full rounded-full bg-[#d4af58]" style={{ width: `${Math.round(career.toNext * 100)}%` }} />
            </span>
            <span className={small}>{need}</span>
          </>
        ) : (
          <span className={`${small} text-[#8fd3b0]`}>Every rank earned</span>
        )}
        </button>
      ) : (
        <div className={`${cell} border-[rgba(230,227,220,0.14)]`}>
        <span className={`${head} flex items-center justify-between gap-1 text-[#a89c88]`}>
          Your rank
        </span>
        <span className={big}>{career.rank.title}</span>
        {next ? (
          <>
            <span className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[rgba(230,227,220,0.12)] sm:hidden" aria-hidden="true">
              <span className="block h-full rounded-full bg-[#d4af58]" style={{ width: `${Math.round(career.toNext * 100)}%` }} />
            </span>
            <span className={small}>{need}</span>
          </>
        ) : (
          <span className={`${small} text-[#8fd3b0]`}>Every rank earned</span>
        )}
        </div>
      )}
      <button type="button" onClick={() => onStart(today.unit, today.id, true)} data-cta="hvac-lab-daily" className={`${cell} border-[#d4af58] bg-[#d4af58]/15 hover:bg-[#d4af58]/25`}>
        <span className={`${head} text-[#e2c27e]`}>Call of the Day</span>
        <span className={big}>{UNIT_NAMES[today.unit] ?? today.unit}</span>
        <span className={small}>
          {doneToday ? "Proven today" : ["", "Easier", "Medium", "Harder"][today.level] ?? "Harder"}
          {streak > 1 ? ` \u00b7 ${streak} days` : ""}
        </span>
      </button>
      <button type="button" disabled={due.length === 0} onClick={() => due[0] && onStart(due[0].unit, due[0].id, false)} data-cta="hvac-lab-missed" className={`${cell} border-[rgba(230,227,220,0.14)] enabled:hover:border-[#d4af58]/60`}>
        <span className={`${head} text-[#a89c88]`}>Missed calls</span>
        <span className={big}>{due.length ? `${due.length} ready` : waiting ? `${waiting} waiting` : "None"}</span>
        <span className={small}>{due.length ? UNIT_NAMES[due[0].unit] : waiting ? "Back in a few days" : "Miss one, it comes back"}</span>
      </button>
    </section>
  );
}
