"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Box, ChevronDown, CircuitBoard, Fan, Flame, Gauge, House, Maximize2, Play, Power, Thermometer, Wrench } from "lucide-react";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import type { ShowcaseUnit } from "@/shared/lib/site/home-lab-showcase-build";
import { AP_RING, AP_SURFACE } from "@/shared/lib/site/premium";

/**
 * The HVAC Lab, shown on the home page as the application it is (owner's redesign brief, 2026-12-27: "a large,
 * premium showcase of the Altair HVAC Lab... a professional industrial diagnostic application, not a generic website
 * screenshot... Build the interface with real HTML, CSS and application components. Do not present nonexistent
 * functionality as working.").
 *
 * ============ EVERYTHING ON IT IS REAL ============
 * The data comes from shared/lib/site/home-lab-showcase.ts, which runs the Lab's healthy units on the server:
 *   - "Overview" is the showcase render the owner approved (2026-12-28): the furnace in the Altair HVAC Lab, and the
 *     Altair chiller. It is a picture only, so nothing is drawn on it as though it could be probed;
 *   - every other entry down the side is one of the Lab's own tabs, in the Lab's order, with the Lab's own picture;
 *   - each gold ring is one of the Lab's test points at its real place, and says what the healthy unit reads there;
 *   - "Live readings" are that unit's readings while it runs with nothing wrong.
 * None of the simulator's code is in this file or sent to the browser.
 *
 * ============ THE SHAPE IS THE MOCKUP'S, WITH ONE CHANGE ============
 * The brief's mockup lays the readings over the right of the picture. The approved pictures carry the Lab's sign and
 * the machine there, so the readings run in one row under the picture and nothing covers the equipment.
 *
 * ============ EVERY CONTROL DOES WHAT IT SAYS ============
 * The unit menu changes the unit. An entry down the side opens that part. A ring shows that place's reading. The four
 * steps are how a call goes in the Lab, and each one shows the real thing it is about. The two round buttons at the
 * bottom go into the Lab. The mockup's pause, help and settings buttons are not here: nothing on this page moves, and
 * a button that does nothing is not drawn.
 */

const STEPS = [
  { id: "inspect", label: "Inspect" },
  { id: "test", label: "Test" },
  { id: "diagnose", label: "Diagnose" },
  { id: "repair", label: "Repair" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const OVERVIEW = "overview";

/** A small line icon for each entry down the side, by the Lab's own id for that part. */
const PART_ICON: Readonly<Record<string, LucideIcon>> = {
  system: Box,
  wall: Thermometer,
  power: Power,
  board: CircuitBoard,
  burner: Flame,
  blower: Fan,
  plant: Box,
  panel: Gauge,
};

/** The part of the unit with the most rings of one kind: where a step takes you. The whole unit, if no part has any. */
function richestView(unit: ShowcaseUnit, kind: "look" | "test") {
  const count = (v: ShowcaseUnit["views"][number]) => v.spots.filter((s) => s.kind === kind).length;
  return unit.views.reduce((best, v) => (count(v) > count(best) ? v : best), unit.views[0]);
}

export function LabShowcase({ units }: { readonly units: readonly ShowcaseUnit[] }) {
  const [unitId, setUnitId] = useState(units[0].id);
  const unit = units.find((u) => u.id === unitId) ?? units[0];
  const [viewId, setViewId] = useState<string>(OVERVIEW);
  const [step, setStep] = useState<StepId>("inspect");
  // The words for a step appear once a step has been pressed, so the first sight of the picture is clean.
  const [told, setTold] = useState(false);
  const [spotId, setSpotId] = useState<string | null>(null);
  const selectId = useId();

  const view = viewId === OVERVIEW ? null : (unit.views.find((v) => v.id === viewId) ?? null);
  // "Test" shows where a meter goes; the other steps show what there is to look at closely.
  const spots = view ? view.spots.filter((s) => (step === "test" ? s.kind === "test" : step === "inspect" ? s.kind === "look" : true)) : [];
  const spot = spots.find((s) => s.id === spotId) ?? null;

  const chooseUnit = (id: string) => {
    setUnitId(units.find((u) => u.id === id)?.id ?? units[0].id);
    setViewId(OVERVIEW);
    setSpotId(null);
    setStep("inspect");
    setTold(false);
  };
  const chooseView = (id: string) => {
    setViewId(id);
    setSpotId(null);
    setTold(false);
  };
  const chooseStep = (id: StepId) => {
    setStep(id);
    setSpotId(null);
    setTold(true);
    // Each step opens the part of the unit it is about, so the picture always has something to show for it.
    if (id === "test") setViewId(richestView(unit, "test").id);
    else if (id === "inspect") setViewId(richestView(unit, "look").id);
  };

  const caption: Record<StepId, string> = {
    inspect: `Open any of the ${unit.counts.views} parts of this ${unit.noun}. The rings mark things you can look at closely.`,
    test: `Put a meter, a gauge or a probe on any of ${unit.counts.points} test points. Tap a ring to see what a healthy ${unit.noun} reads there.`,
    diagnose: `${unit.counts.faults} problems can be hiding in this ${unit.noun}, such as: ${unit.problems.slice(0, 3).join("; ")}. Your readings prove which one.`,
    repair: `Name the fix and explain it to the customer. For "${unit.fix.problem}": ${unit.fix.fix}`,
  };

  const parts = [{ id: OVERVIEW, label: "Overview", short: "Overview" }, ...unit.views];
  // A unit with a few parts gets the mockup's roomy rows; the chiller has eleven, so its rows are closer.
  const roomy = parts.length <= 8;
  const roundButton = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ap-text/45 text-ap-text transition-colors hover:border-ap-gold hover:text-ap-gold-light motion-reduce:transition-none ${AP_RING.dark}`;

  return (
    <div data-lab-showcase data-unit={unit.id} data-part={view?.id ?? OVERVIEW} className={`${AP_SURFACE.panel} min-w-0 overflow-hidden text-ap-text`}>
      {/* ---- top bar: the Lab's name, the unit, and what it is doing ---- */}
      <div className={`flex items-center gap-3 border-b px-3.5 py-2 sm:px-4 ${AP_SURFACE.ruleDark}`}>
        <span className="flex shrink-0 items-center gap-2">
          <AltairLogo variant="white" size="sm" showWordmark={false} />
          <span className="font-ap-display text-[1.05rem] font-semibold leading-none text-ap-text max-[420px]:hidden">Altair</span>
          <span className="font-ap-display text-[1.15rem] font-semibold italic leading-none text-ap-gold-light">HVAC Lab</span>
        </span>
        <label htmlFor={selectId} className="sr-only">
          Unit shown
        </label>
        <span className="relative min-w-0 flex-1 sm:mx-auto sm:max-w-[17rem]">
          <select
            id={selectId}
            value={unit.id}
            onChange={(event) => chooseUnit(event.target.value)}
            className={`h-9 w-full appearance-none truncate rounded-md border border-ap-text/25 bg-ap-surface pl-3 pr-8 text-[13px] font-medium text-ap-text ${AP_RING.dark}`}
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} – Diagnostic Lab
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ap-muted" />
        </span>
        <span data-showcase-doing className="hidden shrink-0 items-center gap-1.5 text-[12px] font-medium text-emerald-300 md:inline-flex">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          {unit.doing}
        </span>
      </div>

      {/* ---- the parts of the unit | its picture and its readings ---- */}
      <div className="sm:grid sm:grid-cols-[9.25rem_minmax(0,1fr)]">
        {/* A row that scrolls sideways on a phone; the mockup's side menu from 640 px up, as tall as what is beside it. */}
        <nav aria-label={`Parts of the ${unit.noun}`} className={`relative max-sm:border-b sm:border-r ${AP_SURFACE.ruleDark}`}>
          <ul className={`flex gap-1 overflow-auto p-2 [scrollbar-width:thin] sm:absolute sm:inset-0 sm:block ${roomy ? "sm:space-y-0.5" : "sm:p-1.5"}`}>
            {parts.map((part) => {
              const on = part.id === (view?.id ?? OVERVIEW);
              const Icon = part.id === OVERVIEW ? House : (PART_ICON[part.id] ?? Wrench);
              return (
                <li key={part.id} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => chooseView(part.id)}
                    className={`flex min-h-10 w-full items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-left leading-tight transition-colors motion-reduce:transition-none ${roomy ? "text-[12.5px] sm:min-h-8 min-[1440px]:min-h-10 min-[1500px]:gap-2.5 min-[1500px]:text-[13.5px]" : "text-[12.5px] sm:min-h-[1.7rem]"} ${
                      on ? "bg-[linear-gradient(180deg,#e9c873,#b8903d)] font-semibold text-ap-ink" : "text-ap-text/85 hover:bg-ap-text/8 hover:text-ap-text"
                    } ${AP_RING.dark}`}
                  >
                    <Icon aria-hidden="true" strokeWidth={1.7} className="h-4 w-4 shrink-0 min-[1500px]:h-[18px] min-[1500px]:w-[18px]" />
                    <span className="sm:hidden">{part.short}</span>
                    <span className="max-sm:hidden">{part.label.length > 15 ? part.short : part.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {/* The frame is the approved pictures' own shape (2400 x 1060), so nothing of them is cut off on a computer. */}
          <div data-showcase-picture className={`relative overflow-hidden bg-black sm:aspect-[120/53] ${view ? "max-sm:aspect-[11/10]" : "max-sm:aspect-video"}`}>
            {view ? (
              <div className="absolute inset-0 flex items-center justify-center">
                {/* The Lab's own pictures are 11 by 10, and the rings are fractions of that shape. */}
                <div className="relative h-full max-w-full aspect-[11/10]">
                  <Image key={view.src} src={view.src} alt={view.alt} fill sizes="(min-width: 1280px) 24vw, (min-width: 640px) 45vw, 94vw" quality={90} className="object-contain" />
                  {spots.map((s) => {
                    const on = spot?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-spot={s.kind}
                        aria-label={`${s.name}: ${s.reads}`}
                        aria-pressed={on}
                        onClick={() => setSpotId(on ? null : s.id)}
                        onPointerEnter={(event) => {
                          if (event.pointerType === "mouse") setSpotId(s.id);
                        }}
                        style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
                        className={`absolute z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ${AP_RING.dark}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`block h-4 w-4 rounded-full border-2 transition-transform motion-reduce:transition-none ${
                            on ? "scale-125 border-ap-gold-light bg-ap-gold/45" : "border-ap-gold-light/90 bg-ap-gold/15"
                          } shadow-[0_0_0_3px_rgba(11,13,11,0.55),0_0_12px_rgba(242,213,138,0.55)]`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <Image
                key={unit.overview.src}
                src={unit.overview.src}
                alt={unit.overview.alt}
                fill
                sizes="(min-width: 1280px) 46vw, (min-width: 640px) 80vw, 120vw"
                quality={90}
                loading="eager"
                fetchPriority={unit.id === units[0].id ? "high" : "auto"}
                className="object-cover"
                style={{ objectPosition: unit.overview.keep }}
              />
            )}
            {/* What the chosen ring reads, or what the chosen step is about, along the bottom of the picture. */}
            <p
              aria-live="polite"
              data-spot-reading
              className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-[linear-gradient(180deg,transparent,rgba(11,13,11,0.94)_34%)] px-3 pb-2 pt-6 text-[12.5px] leading-snug transition-opacity motion-reduce:transition-none ${spot || told ? "opacity-100" : "opacity-0"}`}
            >
              {spot ? (
                <>
                  <span className="mr-2 font-semibold text-ap-gold-light">{spot.name}</span>
                  <span className="text-ap-text">{spot.reads}</span>
                </>
              ) : told ? (
                <span data-showcase-caption className="text-ap-text">
                  {caption[step]}
                </span>
              ) : null}
            </p>
          </div>

          <div className={`grid grid-cols-3 gap-x-3 gap-y-1.5 border-t px-3 py-1.5 sm:grid-cols-[repeat(6,auto)] sm:gap-x-0 ${AP_SURFACE.ruleDark}`}>
            <p className="flex min-w-0 flex-col justify-center sm:pr-3">
              <span className="flex items-center gap-1.5 whitespace-nowrap text-[11.5px] font-semibold leading-tight text-ap-text">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                Live readings
              </span>
              <span className="whitespace-nowrap text-[10.5px] leading-snug text-ap-muted">Healthy, in the Lab</span>
            </p>
            <dl data-showcase-readings className="contents">
              {unit.readings.map((r) => (
                <div key={r.label} className={`flex min-w-0 flex-col justify-between sm:border-l sm:pl-2.5 ${AP_SURFACE.ruleDark}`}>
                  <dt className="text-[10.5px] leading-tight text-ap-muted">{r.label}</dt>
                  <dd className="whitespace-nowrap text-[13.5px] font-semibold tabular-nums leading-snug text-ap-text">
                    {r.value}
                    {r.unit ? <span className="ml-1 text-[10px] font-medium text-ap-muted">{r.unit}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* ---- how a call goes: into the Lab, the four steps, and the Lab full size ---- */}
      <div className={`flex items-center gap-2 border-t px-3 py-1.5 sm:gap-3 sm:px-4 ${AP_SURFACE.ruleDark}`}>
        <Link href={unit.href} data-track="home-labshow-call" aria-label={`Take a call on this ${unit.noun} in the HVAC Lab`} title="Take a call on it" className={roundButton}>
          <Play aria-hidden="true" className="ml-0.5 h-[18px] w-[18px]" />
        </Link>
        <ol aria-label="How a call goes" className={`grid min-w-0 flex-1 grid-cols-4 gap-1 rounded-lg border p-0.5 ${AP_SURFACE.ruleDark} bg-ap-surface/60`}>
          {STEPS.map((s, i) => {
            const on = s.id === step;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => chooseStep(s.id)}
                  className={`flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md px-1 text-[12px] font-semibold transition-colors motion-reduce:transition-none sm:text-[13px] ${
                    on ? "bg-[linear-gradient(180deg,#e9c873,#b8903d)] text-ap-ink" : "text-ap-text/85 hover:bg-ap-text/8"
                  } ${AP_RING.dark}`}
                >
                  <span className={`max-[420px]:hidden ${on ? "text-ap-ink/70" : "text-ap-gold-light"}`}>{i + 1}</span>
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
        <Link href={unit.href} data-track="home-labshow-open" aria-label={`Open the ${unit.noun} in the HVAC Lab`} title="Open in the HVAC Lab" className={`${roundButton} max-sm:hidden`}>
          <Maximize2 aria-hidden="true" className="h-[18px] w-[18px]" />
        </Link>
      </div>
    </div>
  );
}
