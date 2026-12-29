"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ChevronDown,
  CircleHelp,
  CircuitBoard,
  ClipboardCheck,
  Crosshair,
  Droplets,
  Flame,
  FlameKindling,
  Gauge,
  House,
  Maximize,
  Pause,
  Play,
  Settings,
  SkipForward,
  Stethoscope,
  Thermometer,
  Waypoints,
  Zap,
} from "lucide-react";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import type { ReadingIcon, ShowcaseUnit, ShowcaseView } from "@/shared/lib/site/home-lab-showcase-build";
import css from "./lab-window.module.css";

/**
 * The HVAC Lab, shown on the home page as the application it is, laid out as the owner's design draws it
 * (2026-12-28, after he rejected a version that rearranged it: "There is a reason I gave you the design in the first
 * place. It makes everything simple and helps guide the user to find where they need to go.").
 *
 * The window: the Lab's name, the unit menu and three buttons on top; six places down the side; the picture with the
 * live readings lying over its right; play, pause, the four steps of a call and the expand button underneath.
 *
 * ============ EVERY ONE OF THEM IS REAL ============
 * The data comes from shared/lib/site/home-lab-showcase.ts, which runs the Lab's healthy units on the server.
 *   Overview      the showcase render the owner approved: the furnace in the Altair HVAC Lab, and the Altair chiller.
 *   Wiring        the unit's wiring diagram, pictured from the Lab.
 *   Schematic     the same diagram with the Lab's "Show live wires" on.
 *   Test Points   the Lab's own views with its own test points; a ring says what a healthy unit reads there.
 *   Troubleshoot  problems the unit can really have, and the way into a call.
 *   Scenarios     calls the Lab really gives, in the customer's words; each opens that call.
 *   Play / pause  walks through the four steps by itself, and stops.
 *   Top buttons   the window full screen; how to use it; what lies on the picture.
 * None of the simulator's code is in this file or sent to the browser.
 */

const STEPS = [
  { id: "inspect", label: "Inspect" },
  { id: "test", label: "Test" },
  { id: "diagnose", label: "Diagnose" },
  { id: "repair", label: "Repair" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const PARTS = [
  { id: "overview", label: "Overview", Icon: House },
  { id: "wiring", label: "Wiring", Icon: CircuitBoard },
  { id: "schematic", label: "Schematic", Icon: Waypoints },
  { id: "test", label: "Test Points", Icon: Crosshair },
  { id: "trouble", label: "Troubleshoot", Icon: Stethoscope },
  { id: "calls", label: "Scenarios", Icon: ClipboardCheck },
] as const satisfies readonly { readonly id: string; readonly label: string; readonly Icon: LucideIcon }[];
/** The six on the side, and two the steps open: a closer look (under Overview) and the fix (under Troubleshoot). */
type PartId = (typeof PARTS)[number]["id"] | "look" | "repair";

const READING_ICON: Readonly<Record<ReadingIcon, LucideIcon>> = {
  flame: Flame,
  supply: FlameKindling,
  return: Thermometer,
  pressure: Gauge,
  volts: Zap,
  amps: Zap,
  water: Droplets,
};

/** How long the walk-through stays on each thing it shows. */
const BEAT_MS = 2600;

/** The views that have rings of one kind, most rings first. */
function viewsWith(unit: ShowcaseUnit, kind: "look" | "test"): readonly ShowcaseView[] {
  const count = (v: ShowcaseView) => v.spots.filter((s) => s.kind === kind).length;
  return unit.views.filter((v) => count(v) > 0).toSorted((a, b) => count(b) - count(a));
}

type Beat = { readonly step: StepId; readonly part: PartId; readonly ring: number };
function walkThrough(unit: ShowcaseUnit): readonly Beat[] {
  const rings = (kind: "look" | "test", most: number) => {
    const view = viewsWith(unit, kind)[0];
    return Math.min(most, view ? view.spots.filter((s) => s.kind === kind).length : 0);
  };
  return [
    ...Array.from({ length: rings("look", 3) }, (_, ring) => ({ step: "inspect" as const, part: "look" as const, ring })),
    ...Array.from({ length: rings("test", 3) }, (_, ring) => ({ step: "test" as const, part: "test" as const, ring })),
    { step: "diagnose", part: "trouble", ring: 0 },
    { step: "repair", part: "repair", ring: 0 },
  ];
}

export function LabShowcase({ units }: { readonly units: readonly ShowcaseUnit[] }) {
  const [unitId, setUnitId] = useState(units[0].id);
  const unit = units.find((u) => u.id === unitId) ?? units[0];
  const [part, setPart] = useState<PartId>("overview");
  const [step, setStep] = useState<StepId>("inspect");
  const [viewId, setViewId] = useState<string | null>(null);
  const [spotId, setSpotId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [popover, setPopover] = useState<"help" | "settings" | null>(null);
  const [showReadings, setShowReadings] = useState(true);
  const [showRings, setShowRings] = useState(true);
  /** How far the walk-through has got, so pause and play carry on from there. */
  const beat = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const selectId = useId();
  const popoverId = useId();

  const kind = part === "test" ? "test" : part === "look" ? "look" : null;
  const views = kind ? viewsWith(unit, kind) : [];
  const view = kind ? (views.find((v) => v.id === viewId) ?? views[0] ?? null) : null;
  const spots = view && showRings ? view.spots.filter((s) => s.kind === kind) : [];
  const spot = spots.find((s) => s.id === spotId) ?? null;
  const card = showReadings && (part === "overview" || part === "test" || part === "look");
  const shownPart = part === "look" ? "overview" : part === "repair" ? "trouble" : part;

  // The walk-through: each beat shows one thing, then the next, and it stops after the last.
  useEffect(() => {
    if (!playing) return;
    const script = walkThrough(unit);
    const show = () => {
      const now = script[beat.current];
      if (!now) {
        setPlaying(false);
        return;
      }
      setStep(now.step);
      setPart(now.part);
      setViewId(null);
      const kindNow = now.part === "look" || now.part === "test" ? now.part : null;
      const ringView = kindNow ? viewsWith(unit, kindNow)[0] : null;
      setSpotId(ringView?.spots.filter((s) => s.kind === kindNow)[now.ring]?.id ?? null);
      beat.current += 1;
    };
    const first = window.setTimeout(show, 0);
    const timer = window.setInterval(show, BEAT_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [playing, unit]);

  const openPart = (id: PartId) => {
    setPlaying(false);
    setPopover(null);
    setPart(id);
    setViewId(null);
    setSpotId(null);
    setStep(id === "test" ? "test" : id === "trouble" || id === "calls" ? "diagnose" : id === "repair" ? "repair" : "inspect");
  };
  const chooseUnit = (id: string) => {
    setUnitId(units.find((u) => u.id === id)?.id ?? units[0].id);
    beat.current = 0;
    openPart("overview");
  };
  const chooseStep = (id: StepId) => openPart(id === "inspect" ? "look" : id === "test" ? "test" : id === "diagnose" ? "trouble" : "repair");
  const play = () => {
    // From the top again once it has reached the end; otherwise on from where it was paused.
    if (beat.current >= walkThrough(unit).length) beat.current = 0;
    setPopover(null);
    setPlaying(true);
  };
  const nextStep = () => chooseStep(STEPS[(STEPS.findIndex((s) => s.id === step) + 1) % STEPS.length].id);
  const fullScreen = () => {
    const element = root.current;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (element?.requestFullscreen) void element.requestFullscreen();
    // An iPhone cannot fill the screen with part of a page, so the button goes into the Lab, which does.
    else window.location.assign(unit.href);
  };

  return (
    <div ref={root} data-lab-showcase data-unit={unit.id} data-part={part} className={css.window} onKeyDown={(event) => event.key === "Escape" && setPopover(null)}>
      <div className={css.frame}>
        {/* ---- the Lab's name, the unit, and three buttons ---- */}
        <div className={css.top}>
          <span className={css.brand}>
            <AltairLogo variant="white" size="sm" showWordmark={false} />
            <span className={css.brandName}>Altair</span>
            <span className={css.brandLab}>HVAC Lab</span>
          </span>
          <span className={css.unit}>
            <label htmlFor={selectId} className="sr-only">
              Unit shown
            </label>
            {/* What the menu shows. A phone has room for the unit's name only, as the phone design has it. */}
            <span className={css.unitShown} aria-hidden="true">
              {unit.menu}
              <span className={css.unitMore}> – Diagnostic Lab</span>
            </span>
            <select id={selectId} value={unit.id} onChange={(event) => chooseUnit(event.target.value)}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.menu} – Diagnostic Lab
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
          <span className={css.tools}>
            <button type="button" className={css.tool} onClick={fullScreen} aria-label="Show this window full screen" title="Full screen">
              <Maximize aria-hidden="true" />
            </button>
            <button type="button" className={css.tool} aria-expanded={popover === "help"} aria-controls={popoverId} onClick={() => setPopover(popover === "help" ? null : "help")} aria-label="How to use this window" title="Help">
              <CircleHelp aria-hidden="true" />
            </button>
            <button type="button" className={css.tool} aria-expanded={popover === "settings"} aria-controls={popoverId} onClick={() => setPopover(popover === "settings" ? null : "settings")} aria-label="What is shown on the picture" title="Settings">
              <Settings aria-hidden="true" />
            </button>
          </span>
        </div>
        {popover ? (
          <div id={popoverId} className={css.popover}>
            {popover === "help" ? (
              <ul>
                <li>Pick a unit in the menu at the top.</li>
                <li>Open Test Points and tap a gold ring to see the reading.</li>
                <li>Press play to walk through a call, pause to stop.</li>
                <li>Scenarios opens a real call in the Lab, free.</li>
              </ul>
            ) : (
              <>
                <label>
                  <input type="checkbox" checked={showReadings} onChange={(event) => setShowReadings(event.target.checked)} />
                  Show live readings
                </label>
                <label>
                  <input type="checkbox" checked={showRings} onChange={(event) => setShowRings(event.target.checked)} />
                  Show test point rings
                </label>
              </>
            )}
          </div>
        ) : null}

        {/* ---- six places ---- */}
        <nav className={css.side} aria-label={`Parts of the ${unit.noun}`}>
          <ul>
            {PARTS.map((item) => (
              <li key={item.id}>
                <button type="button" aria-pressed={shownPart === item.id} onClick={() => openPart(item.id)}>
                  <item.Icon aria-hidden="true" strokeWidth={1.7} />
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className={css.picture} data-showcase-picture data-card={card}>
          {part === "overview" ? (
            <Image
              key={unit.overview.src}
              src={unit.overview.src}
              alt={unit.overview.alt}
              fill
              sizes="(min-width: 1280px) 42vw, (min-width: 640px) 80vw, 100vw"
              quality={90}
              loading="eager"
              fetchPriority={unit.id === units[0].id ? "high" : "auto"}
              className={css.overview}
              style={{ objectPosition: unit.overview.keep }}
            />
          ) : null}

          {view ? (
            <>
              <div className={css.view} data-centred={!card}>
                <Image key={view.src} src={view.src} alt={view.alt} fill sizes="(min-width: 1280px) 24vw, (min-width: 640px) 45vw, 70vw" quality={90} className={css.viewImage} />
                {spots.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-spot={s.kind}
                    className={css.ring}
                    aria-label={`${s.name}: ${s.reads}`}
                    aria-pressed={spot?.id === s.id}
                    onClick={() => setSpotId(spot?.id === s.id ? null : s.id)}
                    onPointerEnter={(event) => {
                      if (event.pointerType === "mouse") setSpotId(s.id);
                    }}
                    style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
                  >
                    <span aria-hidden="true" />
                  </button>
                ))}
              </div>
              {views.length > 1 ? (
                <div className={css.parts} role="group" aria-label="Which part is open">
                  {views.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={v.id === view.id}
                      onClick={() => {
                        setPlaying(false);
                        setViewId(v.id);
                        setSpotId(null);
                      }}
                    >
                      {v.short}
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {part === "wiring" || part === "schematic" ? (
            <div className={css.paper} tabIndex={0} role="group" aria-label={`Wiring diagram of this ${unit.noun}, scrolls`}>
              <Image
                src={part === "wiring" ? unit.wiring.plain : unit.wiring.live}
                alt={part === "wiring" ? `The wiring diagram of the ${unit.noun}` : `The wiring diagram of the ${unit.noun} with its live wires coloured`}
                width={unit.wiring.width}
                height={unit.wiring.height}
                sizes="(min-width: 640px) 34rem, 90vw"
                quality={90}
              />
            </div>
          ) : null}

          {part === "trouble" ? (
            <div className={css.list}>
              <h3>
                {unit.counts.faults} problems can be hiding in this {unit.noun}
              </h3>
              <ul>
                {unit.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
              <Link className={css.action} href={`${unit.href}&start=help`} data-track="home-labshow-troubleshoot">
                Take a call and find it
              </Link>
            </div>
          ) : null}

          {part === "calls" ? (
            <div className={css.list}>
              <h3>Real calls on this {unit.noun}</h3>
              <ul>
                {unit.calls.map((call) => (
                  <li key={call.n}>
                    <Link href={`${unit.href}&call=${call.n}`} data-track="home-labshow-scenario">
                      <span>&ldquo;{call.words}&rdquo;</span>
                      <b>Call {call.n}</b>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {part === "repair" ? (
            <div className={css.list}>
              <h3>Name the fix, then tell the customer</h3>
              <p data-showcase-caption>
                For &ldquo;{unit.fix.problem}&rdquo;: {unit.fix.fix}
              </p>
              <Link className={css.action} href={`${unit.href}&start=help`} data-track="home-labshow-repair">
                Fix one yourself
              </Link>
            </div>
          ) : null}

          {/* What the chosen ring reads, or what to do here. */}
          {view ? (
            <p aria-live="polite" data-spot-reading className={css.said}>
              {spot ? (
                <>
                  <b>{spot.name}</b>
                  {spot.reads}
                </>
              ) : part === "test" ? (
                `Tap a ring to see what a healthy ${unit.noun} reads there. ${unit.counts.points} test points in the Lab.`
              ) : (
                "The rings mark things to look at closely."
              )}
            </p>
          ) : null}

          {card ? (
            <div className={css.readings}>
              <p className={css.readingsHead}>
                <Activity aria-hidden="true" />
                Live Readings
                <span className={css.live} title={`${unit.doing}: a healthy ${unit.noun} in the Lab`} aria-hidden="true" />
              </p>
              <dl data-showcase-readings>
                {unit.readings.map((r) => {
                  const Icon = READING_ICON[r.icon];
                  return (
                    <div key={r.label} className={css.reading}>
                      <Icon aria-hidden="true" strokeWidth={2} />
                      <dt>{r.label}</dt>
                      <dd>
                        {r.value}
                        {r.unit ? ` ${r.unit}` : ""}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          ) : null}
        </div>

        {/* ---- play, pause, the four steps of a call, and into the Lab ---- */}
        <div className={css.bottom}>
          <button type="button" className={`${css.round} ${css.play}`} data-showing={!playing} aria-pressed={playing} onClick={play} aria-label="Play a walk through a call">
            <Play aria-hidden="true" />
          </button>
          <button type="button" className={`${css.round} ${css.pause}`} data-showing={playing} onClick={() => setPlaying(false)} aria-label="Pause the walk through">
            <Pause aria-hidden="true" />
          </button>
          <button type="button" className={`${css.round} ${css.skip}`} onClick={nextStep} aria-label="Next step of the call">
            <SkipForward aria-hidden="true" />
          </button>
          <ol className={css.steps} aria-label="How a call goes">
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <button type="button" aria-pressed={s.id === step} onClick={() => chooseStep(s.id)}>
                  <span>{i + 1}</span>
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
          <Link href={unit.href} data-track="home-labshow-open" aria-label={`Open the ${unit.noun} in the HVAC Lab`} title="Open in the HVAC Lab" className={css.full}>
            <Maximize aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
