"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, ChevronDown, Maximize2 } from "lucide-react";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import type { ShowcaseUnit } from "@/shared/lib/site/home-lab-showcase-build";
import { AP_BUTTON, AP_RING, AP_SURFACE } from "@/shared/lib/site/premium";

/**
 * The HVAC Lab, shown on the home page as the application it is (owner's redesign brief, 2026-12-27: "a large,
 * premium showcase of the Altair HVAC Lab... a professional industrial diagnostic application, not a generic website
 * screenshot... Build the interface with real HTML, CSS and application components. Do not present nonexistent
 * functionality as working.").
 *
 * ============ EVERYTHING ON IT IS THE LAB'S OWN ============
 * The data comes from shared/lib/site/home-lab-showcase.ts, which runs the Lab's healthy units on the server:
 *   - the unit list, and each unit's sections, are the Lab's own, in the Lab's order;
 *   - the picture is the Lab's own view of that section;
 *   - each gold ring is one of the Lab's test points at its real place, and says what the healthy unit reads there;
 *   - "Live readings" are that unit's readings while it runs with nothing wrong.
 * None of the simulator's code is in this file or sent to the browser.
 *
 * ============ EVERY CONTROL DOES WHAT IT SAYS ============
 * The unit menu changes the unit. A section opens that part of it. A ring shows that place's reading. The four steps
 * are how a call goes in the Lab, and each one shows the real thing it is about (what you can open, where a meter
 * goes, the problems that can be hiding, a real fix). The buttons that say "open" or "take a call" go to the Lab.
 * There is no control here that only looks like one.
 */

const STEPS = [
  { id: "inspect", label: "Inspect" },
  { id: "test", label: "Test" },
  { id: "diagnose", label: "Diagnose" },
  { id: "repair", label: "Repair" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

/** The part of the unit with the most rings of one kind: where a step takes you. The whole unit, if no part has any. */
function richestView(unit: ShowcaseUnit, kind: "look" | "test") {
  const count = (v: ShowcaseUnit["views"][number]) => v.spots.filter((s) => s.kind === kind).length;
  return unit.views.reduce((best, v) => (count(v) > count(best) ? v : best), unit.views[0]);
}

/** Every view the Lab draws is this shape, so a ring's place on the picture is exact. */
const VIEW_ASPECT = "aspect-[11/10]";

export function LabShowcase({ units }: { readonly units: readonly ShowcaseUnit[] }) {
  const [unitId, setUnitId] = useState(units[0].id);
  const unit = units.find((u) => u.id === unitId) ?? units[0];
  // A unit opens on the part of it with the most to look at: its insides, not its cabinet.
  const [viewId, setViewId] = useState(() => richestView(unit, "look").id);
  const [step, setStep] = useState<StepId>("inspect");
  const [spotId, setSpotId] = useState<string | null>(null);
  const selectId = useId();

  const view = unit.views.find((v) => v.id === viewId) ?? unit.views[0];
  // "Test" shows where a meter goes; the other steps show what there is to look at closely.
  const spots = view.spots.filter((s) => (step === "test" ? s.kind === "test" : step === "inspect" ? s.kind === "look" : true));
  const spot = spots.find((s) => s.id === spotId) ?? null;

  const chooseUnit = (id: string) => {
    const next = units.find((u) => u.id === id) ?? units[0];
    setUnitId(next.id);
    setViewId(richestView(next, "look").id);
    setSpotId(null);
    setStep("inspect");
  };
  const chooseView = (id: string) => {
    setViewId(id);
    setSpotId(null);
  };
  const chooseStep = (id: StepId) => {
    setStep(id);
    setSpotId(null);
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

  return (
    <div data-lab-showcase data-unit={unit.id} className={`${AP_SURFACE.panel} min-w-0 overflow-hidden text-ap-text`}>
      {/* ---- top bar: the Lab's name, the unit, what it is doing, and the way in ---- */}
      <div className={`flex items-center gap-3 border-b px-3.5 py-2.5 sm:px-4 ${AP_SURFACE.ruleDark}`}>
        <span className="flex shrink-0 items-center gap-2">
          <AltairLogo variant="white" size="sm" showWordmark={false} />
          <span className="text-[13px] font-semibold uppercase tracking-[0.22em] text-ap-text max-[420px]:hidden">Altair</span>
          <span className="font-ap-display text-[1.15rem] font-semibold italic leading-none text-ap-gold-light">HVAC Lab</span>
        </span>
        <label htmlFor={selectId} className="sr-only">
          Unit shown
        </label>
        <span className="relative min-w-0 flex-1 sm:max-w-[15rem]">
          <select
            id={selectId}
            value={unit.id}
            onChange={(event) => chooseUnit(event.target.value)}
            className={`h-9 w-full appearance-none truncate rounded-md border border-ap-text/25 bg-ap-surface pl-3 pr-8 text-[13px] font-medium text-ap-text ${AP_RING.dark}`}
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ap-muted" />
        </span>
        <span data-showcase-doing className="ml-auto hidden items-center gap-1.5 text-[12px] font-medium text-emerald-300 md:inline-flex">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          {unit.doing}
        </span>
        <Link
          href={unit.href}
          data-track="home-labshow-open"
          aria-label={`Open the ${unit.noun} in the HVAC Lab`}
          title="Open in the HVAC Lab"
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ap-text/20 text-ap-text/85 transition-colors hover:border-ap-gold hover:text-ap-gold-light max-md:ml-auto ${AP_RING.dark}`}
        >
          <Maximize2 aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>

      {/* ---- the parts of the unit | its picture | its readings ---- */}
      <div className="grid grid-cols-[5.75rem_minmax(0,1fr)] sm:grid-cols-[8.75rem_minmax(0,1fr)_11.25rem] xl:grid-cols-[8.5rem_minmax(0,1fr)_11.5rem] min-[1500px]:grid-cols-[9.5rem_minmax(0,1fr)_13rem]">
        {/* On a phone this column is exactly as tall as the picture and scrolls inside itself, so a unit with ten parts does not push the page down. */}
        <nav aria-label={`Parts of the ${unit.noun}`} className={`relative border-r ${AP_SURFACE.ruleDark}`}>
          <ul className="space-y-0.5 overflow-y-auto p-1.5 [scrollbar-width:thin] max-sm:absolute max-sm:inset-0 sm:p-2">
            {unit.views.map((v) => {
              const on = v.id === view.id;
              return (
                <li key={v.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => chooseView(v.id)}
                    className={`flex min-h-9 w-full items-center rounded-md px-2 py-1.5 text-left text-[12px] leading-tight transition-colors motion-reduce:transition-none sm:px-2.5 sm:text-[12.5px] ${
                      on ? "bg-[linear-gradient(180deg,#e9c873,#c39a45)] font-semibold text-ap-ink" : "text-ap-text/80 hover:bg-ap-text/8 hover:text-ap-text"
                    } ${AP_RING.dark}`}
                  >
                    <span className="sm:hidden">{v.short}</span>
                    <span className="max-sm:hidden">{v.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center bg-black">
        <div className={`relative w-full ${VIEW_ASPECT} overflow-hidden bg-black`}>
          <Image
            key={view.src}
            src={view.src}
            alt={view.alt}
            fill
            sizes="(min-width: 1280px) 30vw, (min-width: 640px) 55vw, 94vw"
            quality={90}
            priority={unit.id === units[0].id && view.id === richestView(units[0], "look").id}
            className="object-cover"
          />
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
                className={`absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ${AP_RING.dark}`}
              >
                <span
                  aria-hidden="true"
                  className={`block h-[18px] w-[18px] rounded-full border-2 transition-transform motion-reduce:transition-none ${
                    on ? "scale-125 border-ap-gold-light bg-ap-gold/45" : "border-ap-gold-light/90 bg-ap-gold/15"
                  } shadow-[0_0_0_3px_rgba(11,13,11,0.55),0_0_12px_rgba(242,213,138,0.55)]`}
                />
              </button>
            );
          })}
          {/* What the chosen ring reads, along the bottom of the picture: a fixed strip, so nothing jumps when it appears. */}
          <p
            aria-live="polite"
            data-spot-reading
            className={`absolute inset-x-0 bottom-0 z-20 flex min-h-10 items-center gap-2 bg-[linear-gradient(180deg,transparent,rgba(11,13,11,0.92)_38%)] px-3 pb-2 pt-5 text-[12.5px] leading-snug ${spot ? "opacity-100" : "opacity-0"} transition-opacity motion-reduce:transition-none`}
          >
            {spot ? (
              <>
                <span className="font-semibold text-ap-gold-light">{spot.name}</span>
                <span className="text-ap-text">{spot.reads}</span>
              </>
            ) : null}
          </p>
        </div>
        </div>

        <div className={`max-sm:col-span-2 max-sm:border-t sm:border-l ${AP_SURFACE.ruleDark} p-2.5 sm:p-3`}>
          <div className={`${AP_SURFACE.inset} h-full p-2.5`}>
            <p className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-ap-text">
              Live readings
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300 md:hidden">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {unit.doing}
              </span>
              <span aria-hidden="true" className="hidden h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] md:block" />
            </p>
            <dl data-showcase-readings className="mt-1.5 grid grid-cols-2 gap-x-4 sm:block">
              {unit.readings.map((r) => (
                <div key={r.label} className={`flex items-baseline justify-between gap-2 border-t py-1.5 ${AP_SURFACE.ruleDark}`}>
                  <dt className="min-w-0 text-[11.5px] leading-tight text-ap-muted">{r.label}</dt>
                  <dd className="shrink-0 whitespace-nowrap text-[12.5px] font-semibold tabular-nums text-ap-text">
                    {r.value}
                    {r.unit ? <span className="ml-1 text-[10.5px] font-medium text-ap-muted">{r.unit}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
            {/* What the unit's own status row says, where there is room for it. */}
            <dl data-showcase-signs className="mt-1 hidden min-[1500px]:block">
              {unit.signs.slice(0, 4).map((sign) => (
                <div key={sign.name} className={`flex items-baseline justify-between gap-2 border-t py-1 ${AP_SURFACE.ruleDark}`}>
                  <dt className="text-[11px] text-ap-muted">{sign.name}</dt>
                  <dd className={`text-[11.5px] font-medium ${sign.on ? "text-emerald-300" : "text-ap-text/80"}`}>{sign.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[10.5px] leading-snug text-ap-muted/90 max-sm:mt-1">A healthy {unit.noun}, from the Lab&rsquo;s own model.</p>
          </div>
        </div>
      </div>

      {/* ---- how a call goes: four steps, each showing the real thing it is about ---- */}
      <div className={`border-t ${AP_SURFACE.ruleDark}`}>
        <p data-showcase-caption className="min-h-[3.9rem] px-3.5 pt-2.5 text-[12.5px] leading-snug text-ap-text/85 sm:min-h-[2.9rem] sm:px-4">
          {caption[step]}
        </p>
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3 pt-2 sm:px-3.5">
          <ol aria-label="How a call goes" className={`grid min-w-0 flex-1 grid-cols-4 overflow-hidden rounded-lg border ${AP_SURFACE.ruleDark} bg-ap-surface/60`}>
            {STEPS.map((s, i) => {
              const on = s.id === step;
              return (
                <li key={s.id} className={i > 0 ? `border-l ${AP_SURFACE.ruleDark}` : ""}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => chooseStep(s.id)}
                    className={`flex min-h-11 w-full items-center justify-center gap-1.5 px-1.5 text-[12.5px] font-semibold transition-colors motion-reduce:transition-none sm:text-[13px] ${
                      on ? "bg-[linear-gradient(180deg,#e9c873,#c39a45)] text-ap-ink" : "text-ap-text/85 hover:bg-ap-text/8"
                    } ${AP_RING.dark}`}
                  >
                    <span className={on ? "text-ap-ink/70" : "text-ap-gold-light"}>{i + 1}</span>
                    {s.label}
                  </button>
                </li>
              );
            })}
          </ol>
          <Link href={unit.href} data-track="home-labshow-call" className={`${AP_BUTTON.primarySmall} min-h-11 shrink-0 max-sm:w-full ${AP_RING.dark}`}>
            Take a call on it <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
