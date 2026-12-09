"use client";

import { useState } from "react";
import { Field, NumberInput, Segmented, Switch } from "@/shared/components/resources/tools/ToolControls";
import { trackEngagement } from "@/shared/lib/analytics/client";
import {
  SEER2_EQUIPMENT,
  SEER2_EXAMPLE,
  SEER2_PLACES,
  SEER2_REGION_LABEL,
  estimateSeer2,
  rating,
  ratingRange,
  seer2Minimum,
  seer2Region,
  type Seer2Direction,
  type Seer2Equipment,
  type Seer2Estimate,
} from "@/shared/lib/resources/seer2";

/**
 * SEER to SEER2 and back, for one piece of equipment, with the federal
 * minimum for where it is being installed.
 *
 * DOE publishes no general formula, so every figure here that is not one of
 * DOE's own pairs is labelled an estimate. Nothing typed is sent anywhere.
 */

const DIRECTIONS: readonly { readonly value: Seer2Direction; readonly label: string }[] = [
  { value: "to-new", label: "SEER to SEER2" },
  { value: "to-old", label: "SEER2 to SEER" },
];

const num = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));
const selectClass =
  "mt-1.5 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] text-stone-900 outline-none focus:border-[#A4823A] focus:ring-2 focus:ring-[#C2A05A]/30";

function Answer({ from, to, typed, estimate }: { readonly from: string; readonly to: string; readonly typed: string; readonly estimate: Seer2Estimate | null }) {
  if (!estimate) return null;
  return (
    <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
        {typed} {from} is about
      </p>
      <p className="mt-1 text-[30px] font-semibold leading-none tracking-tight tabular-nums text-[#0A0A0A]">
        {estimate.official !== null ? rating(estimate.official) : ratingRange(estimate)} <span className="text-base font-semibold text-stone-600">{to}</span>
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
        {estimate.official !== null
          ? "This pair is DOE's own: the same minimum standard written under both tests."
          : "An estimate, scaled from DOE's own pairs for this kind of equipment. The rated figure for a real system is on its AHRI certificate."}
      </p>
    </div>
  );
}

export function Seer2Converter() {
  const [direction, setDirection] = useState<Seer2Direction>("to-new");
  const [equipment, setEquipment] = useState<Seer2Equipment>(SEER2_EXAMPLE.equipment);
  const [seer, setSeer] = useState(String(SEER2_EXAMPLE.seer));
  const [eer, setEer] = useState("");
  const [hspf, setHspf] = useState("");
  const [place, setPlace] = useState(SEER2_EXAMPLE.place);
  const [large, setLarge] = useState(false);
  const [counted, setCounted] = useState(false);

  const touch = () => {
    if (counted) return;
    setCounted(true);
    trackEngagement("calculator_used", "seer2");
  };

  const kind = SEER2_EQUIPMENT.find((entry) => entry.id === equipment) ?? SEER2_EQUIPMENT[0];
  const toNew = direction === "to-new";
  const suffix = toNew ? "" : "2";
  const other = toNew ? "2" : "";

  const seerEstimate = estimateSeer2(equipment, "SEER", num(seer), direction);
  const eerEstimate = kind.ratios.eer ? estimateSeer2(equipment, "EER", num(eer), direction) : null;
  const hspfEstimate = kind.ratios.hspf ? estimateSeer2(equipment, "HSPF", num(hspf), direction) : null;

  const region = seer2Region(place);
  const minimum = seer2Minimum(equipment, region, large);
  // The SEER2 to hold against the minimum: the typed one, or the low end of the estimate.
  const seer2ForCheck = toNew ? (seerEstimate ? (seerEstimate.official ?? seerEstimate.low) : null) : Number.isFinite(num(seer)) && num(seer) > 0 ? num(seer) : null;
  const meets = seer2ForCheck !== null ? seer2ForCheck + 1e-9 >= minimum.seer2 : null;

  return (
    <div id="calculator" className="scroll-mt-28">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        <form className="min-w-0 space-y-5" onSubmit={(event) => event.preventDefault()} aria-label="SEER and SEER2 inputs">
          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">1. The rating</legend>
            <div className="space-y-4">
              <Segmented label="Direction" value={direction} options={DIRECTIONS} onChange={setDirection} />
              <div>
                <label htmlFor="seer2-equipment" className="text-[13px] font-medium text-stone-800">
                  Equipment
                </label>
                <select
                  id="seer2-equipment"
                  value={equipment}
                  onChange={(event) => {
                    setEquipment(event.target.value as Seer2Equipment);
                    touch();
                  }}
                  className={selectClass}
                >
                  {SEER2_EQUIPMENT.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </div>
              <Field label={`SEER${suffix}`} hint={toNew ? "The rating under the old test, from the old data plate or literature." : "The rating under the current test, from the label or the AHRI certificate."}>
                {({ id }) => (
                  <NumberInput
                    id={id}
                    value={seer}
                    onChange={(value) => {
                      setSeer(value);
                      touch();
                    }}
                  />
                )}
              </Field>
              {kind.ratios.eer ? (
                <Field label={`EER${suffix}`} hint="Optional.">
                  {({ id }) => (
                    <NumberInput
                      id={id}
                      value={eer}
                      onChange={(value) => {
                        setEer(value);
                        touch();
                      }}
                    />
                  )}
                </Field>
              ) : null}
              {kind.ratios.hspf ? (
                <Field label={`HSPF${suffix}`} hint="Optional.">
                  {({ id }) => (
                    <NumberInput
                      id={id}
                      value={hspf}
                      onChange={(value) => {
                        setHspf(value);
                        touch();
                      }}
                    />
                  )}
                </Field>
              ) : null}
            </div>
          </fieldset>

          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">2. Where it is going in</legend>
            <div className="space-y-4">
              <div>
                <label htmlFor="seer2-place" className="text-[13px] font-medium text-stone-800">
                  State
                </label>
                <select
                  id="seer2-place"
                  value={place}
                  onChange={(event) => {
                    setPlace(event.target.value);
                    touch();
                  }}
                  className={selectClass}
                >
                  {SEER2_PLACES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">{SEER2_REGION_LABEL[region]} region under the federal standard.</p>
              </div>
              {equipment === "split-ac" ? <Switch checked={large} onChange={setLarge} label="45,000 Btu/h or more" description="The Southeast and Southwest minimum is lower for the larger sizes." /> : null}
            </div>
          </fieldset>
        </form>

        <div className="min-w-0 space-y-4" aria-live="polite">
          {seerEstimate ? (
            <>
              <Answer from={`SEER${suffix}`} to={`SEER${other}`} typed={seer} estimate={seerEstimate} />
              <Answer from={`EER${suffix}`} to={`EER${other}`} typed={eer} estimate={eerEstimate} />
              <Answer from={`HSPF${suffix}`} to={`HSPF${other}`} typed={hspf} estimate={hspfEstimate} />
            </>
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600">Enter a rating to convert.</div>
          )}

          <section
            className={`rounded-2xl border p-5 shadow-sm ${meets === null ? "border-stone-200 bg-white" : meets ? "border-emerald-300 bg-emerald-50" : "border-red-300 bg-red-50"}`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
              Federal minimum: {kind.label.toLowerCase()}, {place}
            </p>
            <p className="mt-1 text-[26px] font-semibold leading-none tracking-tight tabular-nums text-[#0A0A0A]">
              {rating(minimum.seer2)} <span className="text-base font-semibold text-stone-600">SEER2</span>
              {minimum.hspf2 !== null ? (
                <>
                  {" "}
                  · {rating(minimum.hspf2)} <span className="text-base font-semibold text-stone-600">HSPF2</span>
                </>
              ) : null}
            </p>
            {minimum.eer2 !== null ? (
              <p className="mt-1.5 text-[13px] leading-relaxed text-stone-700">
                Plus {rating(minimum.eer2)} EER2{minimum.eer2High !== null ? ` (${rating(minimum.eer2High)} EER2 when the certified SEER2 is 15.2 or more)` : ""}.
              </p>
            ) : null}
            {meets !== null ? (
              <p className="mt-2 text-[15px] font-semibold leading-snug text-[#0A0A0A]">
                {meets ? "At or above the SEER2 minimum." : "Below the SEER2 minimum."}
                {toNew && seerEstimate && seerEstimate.official === null ? " (Checked against the low end of the estimate.)" : ""}
              </p>
            ) : null}
            <p className="mt-1.5 text-[13px] leading-relaxed text-stone-700">
              {minimum.regional
                ? "In this region the minimum goes by the date the system is installed, on or after January 1, 2023."
                : "This minimum goes by the date the unit was manufactured, on or after January 1, 2023."}{" "}
              Whether a specific system complies is decided by its certified rating, not by an estimate.
            </p>
          </section>

          <p className="text-xs leading-relaxed text-stone-500">For planning and education. State and local energy codes and utility programs can require more than the federal minimum.</p>
        </div>
      </div>
    </div>
  );
}
