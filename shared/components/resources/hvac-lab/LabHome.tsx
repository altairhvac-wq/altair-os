"use client";

import { ArrowRight, BatteryCharging, CircuitBoard, Fan, Flame, Fuel, Gauge, GraduationCap, Headphones, Play, Plug, Radio, ShieldCheck, Shuffle, Snowflake, Sparkles, Thermometer, ToggleRight, Wind, Wrench, Zap } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { AnyKit } from "@/shared/lib/hvac-lab/kit";
import { AC_KIT } from "@/shared/lib/hvac-lab/kits/ac";
import { HP_KIT } from "@/shared/lib/hvac-lab/kits/hp";
import { MS_KIT } from "@/shared/lib/hvac-lab/kits/ms";
import { GP_KIT } from "@/shared/lib/hvac-lab/kits/gp";
import { BO_KIT } from "@/shared/lib/hvac-lab/kits/bo";
import { RT_KIT } from "@/shared/lib/hvac-lab/kits/rt";
import { FURNACE_KIT } from "@/shared/lib/hvac-lab/kits/furnace";

type Section = string;
import { callOfTheDay, careerOf, dayNumber, dueCalls, liveStreak } from "@/shared/lib/hvac-lab/game";
import { emptyProgress, pickCall, readProgress, sectionProgress, subscribe } from "@/shared/lib/hvac-lab/progress";
import type { LabMode } from "./LabBench";

/**
 * The lab's front desk: the service call, how to take it, and which parts of
 * the furnace this learner has proven they understand. The bench itself (the
 * furnace model, the pictures, the meter) loads only when someone starts.
 */

const LabBench = dynamic(() => import("./LabBench").then((m) => m.LabBench), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#080907] text-[#e8d9ac]" role="status">
      Opening the furnace{"…"}
    </div>
  ),
});

type Open = { readonly mode: LabMode; readonly fault: string | null; readonly n: number; readonly unit: string; readonly daily?: boolean };

const MODES: readonly { readonly id: LabMode; readonly title: string; readonly short: string; readonly text: string; readonly icon: typeof Wrench }[] = [
  { id: "watch", title: "Watch it solved", short: "Watch it", text: "A tech's voice walks the whole call, step by step", icon: Play },
  { id: "help", title: "With help", short: "With help", text: "You test, with hints when you're stuck", icon: Headphones },
  { id: "solo", title: "On your own", short: "On my own", text: "No hints. Find it and prove it", icon: Wrench },
  { id: "live", title: "Live stream", short: "Live", text: "Big screen, with room for your camera", icon: Radio },
];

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
];
/** Units still in testing open only from their private link (/hvac-lab?unit=hp) until they pass for the home. */
const TESTING: readonly string[] = [];

/** One picture per kind of troubleshooting, for the phone's tiles (2026-12-20). */
const SECTION_ICON: Readonly<Record<string, Readonly<Record<string, typeof Wrench>>>> = {
  furnace: { power: Plug, lowVoltage: Zap, call: Thermometer, safeties: ShieldCheck, draft: Wind, ignition: Sparkles, gas: Fuel, flame: Flame, airflow: Fan },
  ac: { power: Plug, call: Thermometer, safeties: ShieldCheck, contactor: ToggleRight, capacitor: BatteryCharging, compressor: CircuitBoard, fan: Fan, refrigerant: Gauge, airflow: Wind },
  hp: { power: Plug, call: Thermometer, valve: ToggleRight, defrost: Snowflake, aux: Flame, outdoor: CircuitBoard, refrigerant: Gauge, airflow: Wind },
  ms: { power: Plug, comm: Radio, boards: CircuitBoard, sensors: Thermometer, motors: Fan, refrigerant: Gauge, heat: Snowflake, air: Wind },
  gp: { power: Plug, thermostat: Thermometer, draft: Wind, ignition: Flame, safeties: ShieldCheck, cooling: ToggleRight, compressor: Gauge, air: Fan },
  bo: { power: Plug, water: Gauge, circulation: Fan, venting: Wind, safeties: ShieldCheck, ignition: Sparkles, gas: Fuel },
  rt: { power: Plug, fan: Fan, economizer: Wind, compressors: CircuitBoard, refrigerant: Gauge, air: Wind, safeties: ShieldCheck },
};
const KITS: Readonly<Record<string, AnyKit>> = { furnace: FURNACE_KIT, ac: AC_KIT, hp: HP_KIT, ms: MS_KIT, gp: GP_KIT, bo: BO_KIT, rt: RT_KIT };
/** What a mode does, for this unit: Watch it solved is spoken only where the walkthrough is recorded (the furnace). */
const modeText = (mode: string, unit: string) =>
  mode === "watch" && unit !== "furnace" ? "The whole call, step by step, in writing" : (MODES.find((m) => m.id === mode)?.text ?? "");

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0e0a]";

export function LabHome() {
  const progress = useSyncExternalStore(subscribe, readProgress, emptyProgress);
  const [mode, setMode] = useState<LabMode>("watch");
  const [section, setSection] = useState<Section | null>(null);
  // Units in testing open only from their private link until approved for the Lab home.
  const [unitId, setUnitId] = useState<string>("furnace");
  const [testing, setTesting] = useState<string | null>(null);
  const kit = KITS[unitId] ?? FURNACE_KIT;
  const SECTIONS = kit.sections as readonly { readonly id: string; readonly title: string; readonly text: string }[];
  const [open, setOpen] = useState<Open | null>(null);

  const start = useCallback(
    (next: LabMode, avoid: string | null = null, assigned: string | null = null, inSection?: Section | null, unit: string = kit.id, daily = false) => {
      const k = KITS[unit] ?? FURNACE_KIT;
      // The tour is the furnace's; every other mode takes a call from the chosen unit.
      const fault = next === "tour" ? null : (assigned ?? pickCall(readProgress(), inSection === undefined ? section : inSection, avoid, Math.random, k.faults));
      setOpen((was) => {
        if (!was) window.history.pushState({ lab: true }, "");
        return { mode: next, fault, n: (was?.n ?? 0) + 1, unit: next === "tour" ? "furnace" : unit, daily };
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
      if (asked === "live" || asked === "help" || asked === "solo" || asked === "tour" || asked === "watch") start(asked, null, call?.id ?? null, undefined, unit);
    }, 0);
    return () => window.clearTimeout(id);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const proven = Object.values(progress.solved).filter(Boolean).length;
  return (
    <>
      {/* PHONES (owner 2026-12-20): every kind of troubleshooting is on the first screen, and a tap starts that call. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:hidden">
        <GameStrip progress={progress} onStart={(unit, id, daily) => { setUnitId(unit); start(daily ? "solo" : mode === "watch" ? "help" : mode, null, id, undefined, unit, daily); }} />
        <Units unit={unitId} testing={testing} onPick={(u) => { setUnitId(u); setSection(null); }} />
        <h2 className="mt-1 text-[17px] font-semibold text-[#fff9ea]">How do you want to learn?</h2>
        <div role="radiogroup" aria-label="How do you want to learn?" className="grid grid-cols-3 gap-1 rounded-xl border border-[rgba(230,227,220,0.16)] p-1">
          {MODES.filter((m) => m.id !== "live").map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`flex min-h-[3.4rem] flex-col items-center justify-center gap-1 rounded-lg text-[13.5px] font-semibold ${ring} ${mode === m.id ? "bg-gradient-to-b from-[#e2c27e] to-[#b8954a] text-[#14120e]" : "text-[#e8d9ac]"}`}
            >
              <m.icon aria-hidden="true" className="h-4 w-4" /> {m.short}
            </button>
          ))}
        </div>
        <p className="-mt-1 text-[13px] text-[#a89c88]">{modeText(mode, kit.id)}.</p>
        <h2 className="mt-1 text-[17px] font-semibold text-[#fff9ea]">Pick what to troubleshoot</h2>
        <ul className="grid grid-cols-2 gap-2">
          <li className="col-span-2">
            <button
              type="button"
              data-cta="hvac-lab-tile-any"
              onClick={() => { setSection(null); start(mode, null, null, null); }}
              className={`flex min-h-[3.5rem] w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] px-4 text-left font-semibold text-[#14120e] ${ring}`}
            >
              <span className="flex items-center gap-2.5">
                <Shuffle aria-hidden="true" className="h-5 w-5" /> Anything: a random call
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
                  onClick={() => { setSection(sec.id); start(mode, null, null, sec.id); }}
                  className={`flex min-h-[4.75rem] w-full flex-col justify-between gap-1.5 rounded-xl border border-[rgba(230,227,220,0.16)] bg-[rgba(255,255,255,0.03)] p-3 text-left active:border-[#c2a05a] ${ring}`}
                >
                  <span className="flex items-center justify-between">
                    <Icon aria-hidden="true" className="h-5 w-5 text-[#c2a05a]" />
                    <span className={`text-[12.5px] tabular-nums ${done.proven === done.total ? "text-[#8fd3b0]" : "text-[#a89c88]"}`}>
                      {done.proven}/{done.total}
                    </span>
                  </span>
                  <span className="text-[15px] font-semibold leading-tight text-[#fff9ea]">{sec.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => start("tour")}
          data-cta="hvac-lab-tour"
          className={`inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.24)] text-[15px] font-semibold text-[#fff9ea] ${ring}`}
        >
          <GraduationCap aria-hidden="true" className="h-5 w-5 text-[#c2a05a]" /> New to this? See how it works first
        </button>
      </div>

      <div className="grid gap-4 max-sm:hidden sm:gap-5">
        <GameStrip progress={progress} onStart={(unit, id, daily) => { setUnitId(unit); start(daily ? "solo" : mode === "watch" ? "help" : mode, null, id, undefined, unit, daily); }} />
        <Units unit={unitId} testing={testing} onPick={(u) => { setUnitId(u); setSection(null); }} />
        <div className="rounded-xl bg-[#f8f3e8] px-5 py-3 text-[14.5px] text-[#3b3527]">
          {kit.id === "rt" ? (
            <>
              <h2 className="inline font-semibold text-[#14120e]">Service call: commercial rooftop unit.</h2> Cooling days at a library or office building. 40-ton VAV rooftop: three-phase, three compressors, a drive on the supply fan, an economizer.{" "}
              <span className="text-[#14120e]">{"\u201cThe building\u2019s at 79 and climbing.\u201d"}</span>
            </>
          ) : kit.id === "bo" ? (
            <>
              <h2 className="inline font-semibold text-[#14120e]">Service call: boiler.</h2> Winter calls. Cast-iron gas boiler, spark-lit pilot, hot water to radiators.{" "}
              <span className="text-[#14120e]">{"\u201cThe boiler\u2019s hot, but the radiators are cold.\u201d"}</span>
            </>
          ) : kit.id === "gp" ? (
            <>
              <h2 className="inline font-semibold text-[#14120e]">Service call: package unit.</h2> Winter and summer calls. 3-ton gas pack: 60,000 BTU gas heat, cooling and the blower in one box.{" "}
              <span className="text-[#14120e]">{"\u201cIt starts up, clicks a few times, and gives up.\u201d"}</span>
            </>
          ) : kit.id === "ms" ? (
            <>
              <h2 className="inline font-semibold text-[#14120e]">Service call: mini split.</h2> Summer and winter calls. 12,000 BTU inverter heat pump, one wall head.{" "}
              <span className="text-[#14120e]">{"\u201cThere\u2019s a little light blinking on it.\u201d"}</span>
            </>
          ) : kit.id === "hp" ? (
            <>
              <h2 className="inline font-semibold text-[#14120e]">Service call: heat pump.</h2> Winter and summer calls. 3-ton R-410A heat pump, electric air handler with 10 kW of heat strips.{" "}
              <span className="text-[#14120e]">{"“It\u2019s blowing, but something\u2019s not right.”"}</span>
            </>
          ) : kit.id === "ac" ? (
            <>
              <h2 className="inline font-semibold text-[#14120e]">Service call: no cooling.</h2> Summer calls, 84 to 100{"°"}F outside. 3-ton R-410A split system.{" "}
              <span className="text-[#14120e]">{"“"}It was fine last week.{"”"}</span>
            </>
          ) : (
            <>
              <h2 className="inline font-semibold text-[#14120e]">Service call: no heat.</h2> 62{"°"}F inside, thermostat set to 70{"°"}F. 80% gas furnace, 80,000 BTU, single stage.{" "}
          <span className="text-[#14120e]">{"“"}It worked fine yesterday.{"”"}</span>
            </>
          )}
        </div>

        <div>
          <div role="radiogroup" aria-label="How do you want to take this call?" className="grid grid-cols-3 gap-2 lg:grid-cols-4">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                onClick={() => setMode(m.id)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-2.5 text-left text-[14px] font-semibold text-[#fff9ea] transition-colors ${ring} ${
                  mode === m.id ? "border-[#c2a05a] bg-[#c2a05a]/15" : "border-[rgba(230,227,220,0.16)] hover:border-[#c2a05a]/60"
                } ${m.id === "live" ? "max-lg:hidden" : ""}`}
              >
                <m.icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-[#c2a05a]" />
                {m.title}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[14px] text-[#c9bfae]">{modeText(mode, kit.id)}.</p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => start(mode)}
            data-cta="hvac-lab-start"
            className={`inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] px-7 text-base font-semibold text-[#14120e] hover:brightness-110 ${ring}`}
          >
            Take the call <ArrowRight aria-hidden="true" className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => start("tour")}
            data-cta="hvac-lab-tour"
            className={`inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.24)] px-6 text-base font-semibold text-[#fff9ea] hover:border-[#c2a05a] ${ring}`}
          >
            <GraduationCap aria-hidden="true" className="h-5 w-5 text-[#c2a05a]" /> See how it works first
          </button>
        </div>
      </div>

      <section aria-labelledby="lab-progress" className="mt-10 max-sm:hidden lg:col-span-2 lg:mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="lab-progress" className="text-xl font-semibold text-[#fff9ea]">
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
              className={`flex h-full w-full flex-col rounded-xl border px-4 py-3 text-left ${ring} ${section === null ? "border-[#c2a05a] bg-[#c2a05a]/15" : "border-[rgba(230,227,220,0.14)] hover:border-[#c2a05a]/60"}`}
            >
              <span className="flex items-center gap-2 font-semibold text-[#fff9ea]">
                <Shuffle aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" /> Anything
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
                  className={`flex h-full w-full flex-col rounded-xl border px-4 py-3 text-left ${ring} ${section === s.id ? "border-[#c2a05a] bg-[#c2a05a]/15" : "border-[rgba(230,227,220,0.14)] hover:border-[#c2a05a]/60"}`}
                >
                  <span className="flex items-center justify-between gap-2 font-semibold text-[#fff9ea]">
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

      {open ? createPortal(
        <LabBench
          key={open.n}
          mode={open.mode}
          kit={KITS[open.unit] ?? FURNACE_KIT}
          fault={open.fault ? ((KITS[open.unit] ?? FURNACE_KIT).faultById(open.fault) ?? null) : null}
          daily={open.daily === true}
          onClose={() => window.history.back()}
          onAnother={() => start(open.mode === "tour" ? "help" : open.mode, open.fault, null, undefined, open.unit)}
          onTry={() => start("help", open.fault, null, open.fault ? ((KITS[open.unit] ?? FURNACE_KIT).faultById(open.fault)?.section ?? null) : null, open.unit)}
        />,
        document.body,
      ) : null}
    </>
  );
}

/** "Pick a unit to work on": a row of pictures you can swipe on a phone. */
function Units({ unit, testing, onPick }: { readonly unit: string; readonly testing: string | null; readonly onPick: (unit: string) => void }) {
  return (
    <section aria-labelledby="lab-units">
      <div className="flex items-baseline justify-between">
        <h2 id="lab-units" className="text-[17px] font-semibold text-[#fff9ea] sm:text-lg">
          Pick a unit to work on
        </h2>
        <span className="text-[12.5px] text-[#a89c88] sm:hidden">swipe {"\u2192"}</span>
      </div>
      <ul className="-mx-4 mt-2.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
        {UNITS.map((u) => {
          const playable = u.ready || u.id === testing;
          const chosen = playable && unit === u.id;
          const tag = u.ready ? `${(KITS[u.id] ?? FURNACE_KIT).faults.length} calls` : playable ? "In testing" : "In the shop";
          return (
            <li key={u.id} className="w-[68%] shrink-0 snap-start sm:w-auto">
              <button
                type="button"
                disabled={!playable}
                aria-pressed={chosen}
                onClick={() => onPick(u.id)}
                data-cta={`hvac-lab-unit-${u.id}`}
                className={`relative h-full w-full overflow-hidden rounded-2xl border text-left sm:flex sm:items-center sm:rounded-xl ${ring} ${chosen ? "border-[#c2a05a]" : "border-[rgba(230,227,220,0.14)]"} bg-[#16140f] disabled:cursor-default`}
              >
                <span className={`absolute left-2.5 top-2.5 z-[1] rounded-full px-2 py-0.5 text-[11.5px] font-bold sm:left-1.5 sm:top-1.5 sm:px-1.5 sm:text-[10.5px] ${u.ready ? "bg-[#8fd3b0] text-[#0e1a14]" : "bg-[#e8d9ac] text-[#14120e]"}`}>
                  {tag}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element -- small fixed cards; the furnace picture is already a sized webp */}
                <img src={u.image} alt="" loading="lazy" className={`h-32 w-full bg-black object-cover sm:h-[4.5rem] sm:w-28 sm:shrink-0 ${playable ? "object-[50%_30%]" : "opacity-60 grayscale-[40%]"}`} />
                <span className="block px-3 py-2.5 sm:py-1.5">
                  <span className="block font-semibold text-[#fff9ea]">{u.name}</span>
                  <span className="block text-[12.5px] text-[#a89c88]">{playable ? u.detail : `${u.detail}. Coming soon.`}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const UNIT_NAMES: Readonly<Record<string, string>> = Object.fromEntries(UNITS.map((u) => [u.id, u.name]));

/**
 * The game strip (2026-12-21): your rank, today's Call of the Day with your streak, and the calls back for another
 * try. Three compact buttons side by side on a phone (owner 2026-12-20: side by side, not stacked).
 */
function GameStrip({ progress, onStart }: { readonly progress: ReturnType<typeof readProgress>; readonly onStart: (unit: string, id: string, daily: boolean) => void }) {
  // The day is read on the client only (server and browser can disagree near midnight).
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setDay(dayNumber()), 0);
    return () => window.clearTimeout(id);
  }, []);
  if (day === null) return <div className="h-[86px] sm:h-[78px]" aria-hidden="true" />;
  const career = careerOf(progress.solved);
  const today = callOfTheDay(day);
  const doneToday = progress.streak.last === day;
  const streak = liveStreak(progress.streak, day);
  const due = dueCalls(progress.review, day);
  const cell = `flex min-h-[78px] min-w-0 flex-col justify-center overflow-hidden rounded-xl border px-2.5 py-2 text-left sm:px-3 ${ring}`;
  return (
    <section aria-label="Your game" className="grid grid-cols-3 gap-2 sm:gap-3">
      <div className={`${cell} border-[rgba(230,227,220,0.14)]`}>
        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#a89c88] sm:text-xs">Your rank</span>
        <span className="text-[14px] font-semibold leading-tight text-[#fff9ea] sm:text-base">{career.rank.title}</span>
        {career.next ? (
          <>
            <span className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[rgba(230,227,220,0.12)]" aria-hidden="true">
              <span className="block h-full rounded-full bg-[#c2a05a]" style={{ width: `${Math.round(career.toNext * 100)}%` }} />
            </span>
            <span className="mt-1 text-[11.5px] leading-tight text-[#a89c88] max-sm:hidden">
              {career.proven} proven. {career.next.title} at {career.next.proven}
              {career.next.hard ? `, ${career.next.hard} hard` : ""}
              {career.next.units > 1 ? `, ${career.next.units} units` : ""}
            </span>
          </>
        ) : (
          <span className="mt-1 text-[11.5px] text-[#8fd3b0]">Every rank earned</span>
        )}
      </div>
      <button type="button" onClick={() => onStart(today.unit, today.id, true)} data-cta="hvac-lab-daily" className={`${cell} border-[#c2a05a] bg-[#c2a05a]/15 hover:bg-[#c2a05a]/25`}>
        <span className="text-[10.5px] font-semibold uppercase leading-tight tracking-wide text-[#e2c27e] sm:text-xs">Call of the Day</span>
        <span className="text-[14px] font-semibold leading-tight text-[#fff9ea] sm:text-base">{UNIT_NAMES[today.unit] ?? today.unit}</span>
        <span className="mt-1 text-[11.5px] leading-tight text-[#c9bfae]">
          {doneToday ? "Proven today" : `Level ${today.level}`}
          {streak > 0 ? ` \u00b7 ${streak}-day streak` : ""}
        </span>
      </button>
      <button
        type="button"
        disabled={due.length === 0}
        onClick={() => due[0] && onStart(due[0].unit, due[0].id, false)}
        className={`${cell} border-[rgba(230,227,220,0.14)] enabled:hover:border-[#c2a05a]/60 disabled:opacity-60`}
      >
        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#a89c88] sm:text-xs">Missed calls</span>
        <span className="text-[14px] font-semibold leading-tight text-[#fff9ea] sm:text-base">{due.length ? `${due.length} call${due.length > 1 ? "s" : ""}` : "None today"}</span>
        <span className="mt-1 text-[11.5px] leading-tight text-[#c9bfae]">{due.length ? UNIT_NAMES[due[0].unit] : "They come back in 2 days"}</span>
      </button>
    </section>
  );
}
