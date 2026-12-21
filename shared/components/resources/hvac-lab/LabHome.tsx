"use client";

import { ArrowRight, Fan, Flame, Fuel, GraduationCap, Headphones, Plug, Radio, ShieldCheck, Shuffle, Sparkles, Thermometer, Wind, Wrench, Zap } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { faultById, faultForCall, FAULTS, type Section, SECTIONS } from "@/shared/lib/hvac-lab/faults";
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

type Open = { readonly mode: LabMode; readonly fault: string | null; readonly n: number };

const MODES: readonly { readonly id: LabMode; readonly title: string; readonly text: string; readonly icon: typeof Wrench }[] = [
  { id: "help", title: "With help", text: "Hints, and a count of what's still possible", icon: Headphones },
  { id: "solo", title: "On your own", text: "Just you, the furnace and the meter", icon: Wrench },
  { id: "live", title: "Live stream", text: "Big screen, with room for your camera", icon: Radio },
];

/** One picture per kind of troubleshooting, for the phone's tiles (2026-12-20). */
const SECTION_ICON: Record<Section, typeof Wrench> = {
  power: Plug, lowVoltage: Zap, call: Thermometer, safeties: ShieldCheck, draft: Wind, ignition: Sparkles, gas: Fuel, flame: Flame, airflow: Fan,
};

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0e0a]";

export function LabHome() {
  const progress = useSyncExternalStore(subscribe, readProgress, emptyProgress);
  const [mode, setMode] = useState<LabMode>("help");
  const [section, setSection] = useState<Section | null>(null);
  const [open, setOpen] = useState<Open | null>(null);

  const start = useCallback(
    (next: LabMode, avoid: string | null = null, assigned: string | null = null, inSection?: Section | null) => {
      const fault = next === "tour" ? null : (assigned ?? pickCall(readProgress(), inSection === undefined ? section : inSection, avoid));
      setOpen((was) => {
        if (!was) window.history.pushState({ lab: true }, "");
        return { mode: next, fault, n: (was?.n ?? 0) + 1 };
      });
    },
    [section],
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
    const call = faultForCall(Number(query.get("call")));
    const asked = query.get("start") ?? (call ? "help" : null);
    if (asked !== "live" && asked !== "help" && asked !== "solo" && asked !== "tour") return;
    const id = window.setTimeout(() => start(asked, null, call?.id ?? null), 0);
    return () => window.clearTimeout(id);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const proven = Object.values(progress.solved).filter(Boolean).length;
  return (
    <>
      {/* PHONES (owner 2026-12-20): every kind of troubleshooting is on the first screen, and a tap starts that call. */}
      <div className="grid gap-3 sm:hidden">
        <div role="radiogroup" aria-label="How do you want to take the call?" className="grid grid-cols-2 gap-1 rounded-xl border border-[rgba(230,227,220,0.16)] p-1">
          {MODES.filter((m) => m.id !== "live").map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`inline-flex min-h-[2.75rem] items-center justify-center gap-2 rounded-lg text-[15px] font-semibold ${ring} ${mode === m.id ? "bg-[#c2a05a] text-[#14120e]" : "text-[#e8d9ac]"}`}
            >
              <m.icon aria-hidden="true" className="h-4 w-4" /> {m.title}
            </button>
          ))}
        </div>
        <p className="text-[14px] text-[#c9bfae]">Pick what to troubleshoot. Each one starts a no-heat service call.</p>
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
            const done = sectionProgress(progress, sec.id);
            const Icon = SECTION_ICON[sec.id];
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
        <div className="rounded-2xl bg-[#f8f3e8] px-4 py-3.5 text-[#3b3527] sm:p-6">
          <h2 className="text-lg font-semibold text-[#14120e]">Service call: no heat</h2>
          <dl className="mt-2 grid grid-cols-[5.75rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-[14px] sm:mt-3 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-y-1.5 sm:text-[15px]">
            <dt className="text-[#6f644f]">Inside</dt>
            <dd className="text-[#14120e]">62{"°"}F, thermostat set to 70{"°"}F</dd>
            <dt className="text-[#6f644f]">Equipment</dt>
            <dd className="text-[#14120e]">80% gas furnace, 80,000 BTU, single stage</dd>
            <dt className="text-[#6f644f]">Customer says</dt>
            <dd className="text-[#14120e]">{"“"}It worked fine yesterday.{"”"}</dd>
          </dl>
        </div>

        <div role="radiogroup" aria-label="How do you want to take this call?" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors sm:items-start sm:gap-2 sm:px-4 sm:flex-col ${ring} ${
                mode === m.id ? "border-[#c2a05a] bg-[#c2a05a]/15" : "border-[rgba(230,227,220,0.16)] hover:border-[#c2a05a]/60"
              } ${m.id === "live" ? "max-lg:hidden" : ""}`}
            >
              <m.icon aria-hidden="true" className="h-5 w-5 shrink-0 text-[#c2a05a] sm:mt-0.5" />
              <span>
                <span className="block font-semibold text-[#fff9ea]">{m.title}</span>
                <span className="mt-0.5 hidden text-[13.5px] leading-snug text-[#c9bfae] sm:block">{m.text}</span>
              </span>
            </button>
          ))}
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
            The whole furnace, in nine parts
          </h2>
          <p className="text-sm text-[#c9bfae]">
            {proven ? `${proven} of ${FAULTS.length} problems proven on this device` : `${FAULTS.length} different problems. Pick a part to practice, or get one at random.`}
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
            const done = sectionProgress(progress, s.id);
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
          fault={open.fault ? (faultById(open.fault) ?? null) : null}
          onClose={() => window.history.back()}
          onAnother={() => start(open.mode === "tour" ? "help" : open.mode, open.fault)}
        />,
        document.body,
      ) : null}
    </>
  );
}
