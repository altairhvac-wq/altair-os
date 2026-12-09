"use client";

import { useEffect, useState } from "react";
import { Printer, RotateCcw } from "lucide-react";
import { Field, NumberInput, Segmented, Switch, ToolButton, readStorage, removeStorage, writeStorage } from "@/shared/components/resources/tools/ToolControls";
import { trackEngagement } from "@/shared/lib/analytics/client";
import {
  LEAK_APPLIANCES,
  LEAK_RATE_EXAMPLE,
  LEAK_REFRIGERANTS,
  assessLeakRate,
  calculateLeakRate,
  leakPercent,
  poundsAtThreshold,
  type LeakAppliance,
  type LeakMethod,
  type LeakRefrigerant,
} from "@/shared/lib/resources/leak-rate";

/**
 * The refrigerant leak rate calculator: the two methods the federal rules
 * define, the applicable rate for the kind of appliance, and the working
 * shown step by step so it can be copied onto a service record.
 *
 * It opens on a made-up example. What is typed stays in this browser; the
 * only signal sent is that the calculator was used.
 */

const STORAGE_KEY = "altair-leak-rate:v1";
const METHODS: readonly { readonly value: LeakMethod; readonly label: string }[] = [
  { value: "annualizing", label: "Annualizing" },
  { value: "rolling", label: "Rolling average" },
];

type State = {
  readonly method: LeakMethod;
  readonly fullCharge: string;
  readonly added: string;
  readonly days: string;
  readonly appliance: LeakAppliance;
  readonly refrigerant: LeakRefrigerant;
  readonly residentialLight: boolean;
};

const EXAMPLE: State = {
  method: LEAK_RATE_EXAMPLE.method,
  fullCharge: String(LEAK_RATE_EXAMPLE.fullCharge),
  added: String(LEAK_RATE_EXAMPLE.added),
  days: String(LEAK_RATE_EXAMPLE.days),
  appliance: LEAK_RATE_EXAMPLE.appliance,
  refrigerant: LEAK_RATE_EXAMPLE.refrigerant,
  residentialLight: false,
};

const num = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));
const lb = (value: number) => `${(Math.round(value * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} lb`;

function isState(value: unknown): value is State {
  if (!value || typeof value !== "object") return false;
  const state = value as Record<string, unknown>;
  return (
    (state.method === "annualizing" || state.method === "rolling") &&
    ["fullCharge", "added", "days"].every((key) => typeof state[key] === "string") &&
    LEAK_APPLIANCES.some((entry) => entry.id === state.appliance) &&
    LEAK_REFRIGERANTS.some((entry) => entry.id === state.refrigerant) &&
    typeof state.residentialLight === "boolean"
  );
}

export function LeakRateCalculator() {
  const [state, setState] = useState<State>(EXAMPLE);
  const [isExample, setIsExample] = useState(true);
  const [counted, setCounted] = useState(false);

  useEffect(() => {
    const saved = readStorage(STORAGE_KEY);
    if (!isState(saved)) return;
    const frame = window.requestAnimationFrame(() => {
      setState(saved);
      setIsExample(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const change = (patch: Partial<State>) => {
    const next = { ...state, ...patch };
    setState(next);
    setIsExample(false);
    writeStorage(STORAGE_KEY, next);
    if (!counted) {
      setCounted(true);
      trackEngagement("calculator_used", "leak-rate");
    }
  };
  const reset = () => {
    setState(EXAMPLE);
    setIsExample(true);
    removeStorage(STORAGE_KEY);
  };

  const fullCharge = num(state.fullCharge);
  const added = num(state.added);
  const days = num(state.days);
  const result = calculateLeakRate({ method: state.method, fullCharge, added, days });
  const assessment = result ? assessLeakRate(result.rate, fullCharge, state.appliance, state.refrigerant, state.residentialLight) : null;
  const appliance = LEAK_APPLIANCES.find((entry) => entry.id === state.appliance) ?? LEAK_APPLIANCES[0];
  const refrigerant = LEAK_REFRIGERANTS.find((entry) => entry.id === state.refrigerant) ?? LEAK_REFRIGERANTS[0];
  const firstTime = state.method === "annualizing" && !(days >= 1);
  const limit = result && assessment ? poundsAtThreshold(fullCharge, assessment.threshold, state.method, days) : null;

  const tone = !result || !assessment ? "idle" : !assessment.covered ? "info" : assessment.over ? "over" : "under";
  const toneBox = {
    idle: "border-stone-200 bg-white",
    info: "border-stone-300 bg-stone-50",
    over: "border-red-300 bg-red-50",
    under: "border-emerald-300 bg-emerald-50",
  }[tone];

  return (
    <div id="calculator" className="scroll-mt-28">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        <form className="min-w-0 space-y-5 print:hidden" onSubmit={(event) => event.preventDefault()} aria-label="Leak rate inputs">
          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">1. The appliance</legend>
            <div className="space-y-4">
              <Field label="Full charge" hint="What the appliance normally holds: the nameplate or the manufacturer's figure, or measured.">
                {({ id }) => <NumberInput id={id} value={state.fullCharge} onChange={(value) => change({ fullCharge: value })} suffix="lb" />}
              </Field>
              <div>
                <p className="text-[13px] font-medium text-stone-800">Refrigerant</p>
                <div className="mt-1.5">
                  <Segmented label="Refrigerant" value={state.refrigerant} options={LEAK_REFRIGERANTS.map((entry) => ({ value: entry.id, label: entry.label }))} onChange={(value) => change({ refrigerant: value })} />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">Such as {refrigerant.examples}.</p>
              </div>
              <div>
                <label htmlFor="leak-appliance" className="text-[13px] font-medium text-stone-800">
                  Kind of appliance
                </label>
                <select
                  id="leak-appliance"
                  value={state.appliance}
                  onChange={(event) => change({ appliance: event.target.value as LeakAppliance })}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] text-stone-900 outline-none focus:border-[#A4823A] focus:ring-2 focus:ring-[#C2A05A]/30"
                >
                  {LEAK_APPLIANCES.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label} ({entry.threshold}%)
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">{appliance.means}</p>
              </div>
              {state.refrigerant === "hfc" ? (
                <Switch
                  checked={state.residentialLight}
                  onChange={(value) => change({ residentialLight: value })}
                  label="Residential or light commercial air conditioner or heat pump"
                  description="The HFC leak repair section leaves this group out."
                />
              ) : null}
            </div>
          </fieldset>

          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">2. The refrigerant added</legend>
            <div className="space-y-4">
              <div>
                <p className="text-[13px] font-medium text-stone-800">Method</p>
                <div className="mt-1.5">
                  <Segmented label="Calculation method" value={state.method} options={METHODS} onChange={(value) => change({ method: value })} />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">Use the method the owner uses. The rules require the same method for every covered appliance at a facility.</p>
              </div>
              {state.method === "annualizing" ? (
                <>
                  <Field label="Refrigerant added this time" hint="Pounds added to bring it back to a full charge. Count several additions for the same leak together.">
                    {({ id }) => <NumberInput id={id} value={state.added} onChange={(value) => change({ added: value })} suffix="lb" />}
                  </Field>
                  <Field label="Days since refrigerant was last added" hint="Leave blank if this is the first calculation or it has been a year or more: 365 is used.">
                    {({ id }) => <NumberInput id={id} value={state.days} onChange={(value) => change({ days: value })} suffix="days" />}
                  </Field>
                </>
              ) : (
                <Field label="Refrigerant added over the past 365 days" hint="Every addition in the last 365 days, this one included. If a follow-up verification test passed less than a year ago, count from that test.">
                  {({ id }) => <NumberInput id={id} value={state.added} onChange={(value) => change({ added: value })} suffix="lb" />}
                </Field>
              )}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-2">
            <ToolButton icon={Printer} onClick={() => window.print()}>
              Print the working
            </ToolButton>
            {isExample ? null : (
              <ToolButton icon={RotateCcw} onClick={reset}>
                Example
              </ToolButton>
            )}
            <p className="w-full text-xs leading-relaxed text-stone-500">{isExample ? "This is a made-up example. Type over it. What you type stays in this browser." : "Saved in this browser as you type. Nothing is sent to us."}</p>
          </div>
        </form>

        <div className="min-w-0 space-y-4" aria-live="polite">
          <section className={`rounded-2xl border p-5 shadow-sm ${toneBox} [print-color-adjust:exact] [-webkit-print-color-adjust:exact]`}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">Leak rate</p>
            {result && assessment ? (
              <>
                <p className="mt-1 text-[44px] font-semibold leading-none tracking-tight tabular-nums text-[#0A0A0A]">{leakPercent(result.rate)}</p>
                <p className="mt-1.5 text-sm text-stone-700">of the full charge a year, at this rate ({lb(result.poundsPerYear)} a year).</p>
                {assessment.covered ? (
                  <p className="mt-3 text-[15px] font-semibold leading-snug text-[#0A0A0A]">
                    {assessment.over
                      ? `Over the ${assessment.threshold}% rate for ${appliance.label.toLowerCase()}.`
                      : result.rate === assessment.threshold
                        ? `Exactly at the ${assessment.threshold}% rate for ${appliance.label.toLowerCase()}, which is not over it.`
                        : `Under the ${assessment.threshold}% rate for ${appliance.label.toLowerCase()}.`}
                  </p>
                ) : (
                  <p className="mt-3 text-[15px] font-semibold leading-snug text-[#0A0A0A]">The federal leak repair section does not cover this appliance.</p>
                )}
                <p className="mt-1.5 text-[13px] leading-relaxed text-stone-700">
                  {!assessment.covered
                    ? `${assessment.notCoveredWhy} The rate above is still the appliance's leak rate, and state or local rules may be stricter.`
                    : assessment.over
                      ? `Under ${assessment.rule}, the owner or operator must have the leaks identified and repaired within 30 days of the refrigerant being added (120 days if an industrial process shutdown is needed), with an initial and a follow-up verification test, or choose to retrofit or retire the appliance.`
                      : `No repair is required by ${assessment.rule} at this rate. The owner or operator still calculates the leak rate each time refrigerant is added and keeps the record.`}
                </p>
                {assessment.covered && limit !== null ? (
                  <p className="mt-1.5 text-[13px] leading-relaxed text-stone-700">
                    For this appliance and period, {lb(limit)} added is exactly {assessment.threshold}%.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-stone-600">Enter the full charge and the pounds added.</p>
            )}
          </section>

          {result && assessment ? (
            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="text-[15px] font-semibold text-[#0A0A0A]">The working, step by step</h3>
              <p className="mt-0.5 text-xs text-stone-500">
                {state.method === "annualizing" ? "Annualizing method" : "Rolling average method"}, as defined in 40 CFR {state.refrigerant === "hfc" ? "84.102" : "82.152"}.
              </p>
              <ol className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-stone-800">
                {state.method === "annualizing" ? (
                  <>
                    <li>
                      <span className="font-semibold">Step 1.</span> Pounds added ÷ full charge: {lb(added)} ÷ {lb(fullCharge)} = <span className="tabular-nums">{result.share.toFixed(4)}</span>
                    </li>
                    <li>
                      <span className="font-semibold">Step 2.</span> Days since the last addition (365 at most) ÷ 365: {result.daysUsed} ÷ 365 = <span className="tabular-nums">{(result.yearShare ?? 1).toFixed(4)}</span>
                      {firstTime ? <span className="text-stone-500"> (no days entered, so 365 is used)</span> : null}
                    </li>
                    <li>
                      <span className="font-semibold">Step 3.</span> Step 1 ÷ step 2: {result.share.toFixed(4)} ÷ {(result.yearShare ?? 1).toFixed(4)} = <span className="tabular-nums">{(result.rate / 100).toFixed(4)}</span>
                    </li>
                    <li>
                      <span className="font-semibold">Step 4.</span> × 100 = <span className="font-semibold tabular-nums">{leakPercent(result.rate)}</span>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <span className="font-semibold">Step 1.</span> Pounds added over the previous 365 days: {lb(added)}
                    </li>
                    <li>
                      <span className="font-semibold">Step 2.</span> ÷ full charge: {lb(added)} ÷ {lb(fullCharge)} = <span className="tabular-nums">{result.share.toFixed(4)}</span>
                    </li>
                    <li>
                      <span className="font-semibold">Step 3.</span> × 100 = <span className="font-semibold tabular-nums">{leakPercent(result.rate)}</span>
                    </li>
                  </>
                )}
              </ol>
            </section>
          ) : null}

          <p className="text-xs leading-relaxed text-stone-500">
            This calculator is for planning and education. It is not legal advice, and it does not decide whether an appliance is in compliance. Check the current rule and any state or local requirements.
          </p>
        </div>
      </div>
    </div>
  );
}
