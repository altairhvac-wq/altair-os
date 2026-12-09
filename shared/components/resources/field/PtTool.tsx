"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { Field, NumberInput, Segmented, ToolButton } from "@/shared/components/resources/tools/ToolControls";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { PT_REFRIGERANTS, oneDecimal, pressureAt, subcooling, superheat, tempAt, type PtRefrigerantId } from "@/shared/lib/resources/pt-charts";

/**
 * Superheat, subcooling and a pressure-temperature lookup over the published
 * chart of one refrigerant.
 *
 * With `fixed`, the tool belongs to one refrigerant's chart page. Without
 * it, the reader picks the refrigerant (the superheat and subcooling
 * calculator page). Readings are read between the chart's rows and never
 * beyond its ends. Nothing typed is sent anywhere.
 */

const num = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));
const box = "rounded-2xl border border-stone-200 bg-white p-5 shadow-sm";
const legend = "px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]";

function Reading({ label, value, unit, note }: { readonly label: string; readonly value: string | null; readonly unit: string; readonly note: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3" aria-live="polite">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">{label}</p>
      <p className="mt-1 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[#0A0A0A]">
        {value ?? "–"} {value ? <span className="text-base font-semibold text-stone-600">{unit}</span> : null}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{note}</p>
    </div>
  );
}

export function PtTool({ fixed, showPrint = false }: { readonly fixed?: PtRefrigerantId; readonly showPrint?: boolean }) {
  const [picked, setPicked] = useState<PtRefrigerantId>(fixed ?? "r-410a");
  const [suctionPsig, setSuctionPsig] = useState("");
  const [suctionLine, setSuctionLine] = useState("");
  const [liquidPsig, setLiquidPsig] = useState("");
  const [liquidLine, setLiquidLine] = useState("");
  const [lookupPsig, setLookupPsig] = useState("");
  const [lookupTemp, setLookupTemp] = useState("");
  const [counted, setCounted] = useState(false);

  const id = fixed ?? picked;
  const refrigerant = PT_REFRIGERANTS.find((entry) => entry.id === id) ?? PT_REFRIGERANTS[0];
  const rows = refrigerant.rows;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const range = `This chart covers ${first[0]} to ${last[0]} °F (${oneDecimal(first[2])} to ${oneDecimal(last[1])} psig).`;

  const typed = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (!counted) {
      setCounted(true);
      trackEngagement("calculator_used", `pt-${id}`);
    }
  };

  const sh = superheat(rows, num(suctionPsig), num(suctionLine));
  const sc = subcooling(rows, num(liquidPsig), num(liquidLine));
  const suctionSat = tempAt(rows, num(suctionPsig), "vapor");
  const liquidSat = tempAt(rows, num(liquidPsig), "liquid");

  const lookupLiquidT = tempAt(rows, num(lookupPsig), "liquid");
  const lookupVaporT = tempAt(rows, num(lookupPsig), "vapor");
  const lookupLiquidP = pressureAt(rows, num(lookupTemp), "liquid");
  const lookupVaporP = pressureAt(rows, num(lookupTemp), "vapor");

  const outside = (text: string, found: number | null) => (text.trim() !== "" && found === null ? `Outside the chart. ${range}` : null);

  return (
    <div id="calculator" className="scroll-mt-28 print:hidden">
      {fixed ? null : (
        <div className="mb-5">
          <p className="text-[13px] font-medium text-stone-800">Refrigerant</p>
          <div className="mt-1.5">
            <Segmented label="Refrigerant" value={picked} options={PT_REFRIGERANTS.map((entry) => ({ value: entry.id, label: entry.name }))} onChange={setPicked} />
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <fieldset className={box}>
          <legend className={legend}>Superheat</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Suction pressure" hint="At the service port on the suction line.">
              {({ id: fieldId }) => <NumberInput id={fieldId} value={suctionPsig} onChange={typed(setSuctionPsig)} suffix="psig" />}
            </Field>
            <Field label="Suction line temperature" hint="Clamp on the suction line near the port.">
              {({ id: fieldId }) => <NumberInput id={fieldId} value={suctionLine} onChange={typed(setSuctionLine)} suffix="°F" />}
            </Field>
          </div>
          <div className="mt-4">
            <Reading
              label={`${refrigerant.name} superheat`}
              value={sh ? oneDecimal(sh.superheatF) : null}
              unit="°F"
              note={
                outside(suctionPsig, suctionSat) ??
                (sh
                  ? `Line temperature ${suctionLine} °F minus saturation ${oneDecimal(sh.saturationF)} °F${refrigerant.blend ? " (vapor, or dew, column)" : ""}.${sh.superheatF < 0 ? " A negative superheat means a reading is off: check the gauge, the clamp and the refrigerant." : ""}`
                  : suctionSat !== null
                    ? `Saturation at ${suctionPsig} psig is ${oneDecimal(suctionSat)} °F. Enter the line temperature.`
                    : "Line temperature minus the saturation temperature at the suction pressure.")
              }
            />
          </div>
        </fieldset>

        <fieldset className={box}>
          <legend className={legend}>Subcooling</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Liquid pressure" hint="At the service port on the liquid line.">
              {({ id: fieldId }) => <NumberInput id={fieldId} value={liquidPsig} onChange={typed(setLiquidPsig)} suffix="psig" />}
            </Field>
            <Field label="Liquid line temperature" hint="Clamp on the liquid line near the port.">
              {({ id: fieldId }) => <NumberInput id={fieldId} value={liquidLine} onChange={typed(setLiquidLine)} suffix="°F" />}
            </Field>
          </div>
          <div className="mt-4">
            <Reading
              label={`${refrigerant.name} subcooling`}
              value={sc ? oneDecimal(sc.subcoolingF) : null}
              unit="°F"
              note={
                outside(liquidPsig, liquidSat) ??
                (sc
                  ? `Saturation ${oneDecimal(sc.saturationF)} °F${refrigerant.blend ? " (liquid, or bubble, column)" : ""} minus line temperature ${liquidLine} °F.${sc.subcoolingF < 0 ? " A negative subcooling means a reading is off: check the gauge, the clamp and the refrigerant." : ""}`
                  : liquidSat !== null
                    ? `Saturation at ${liquidPsig} psig is ${oneDecimal(liquidSat)} °F. Enter the line temperature.`
                    : "The saturation temperature at the liquid pressure minus the line temperature.")
              }
            />
          </div>
        </fieldset>

        <fieldset className={`${box} lg:col-span-2`}>
          <legend className={legend}>Look up a pressure or a temperature</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Field label="Pressure">{({ id: fieldId }) => <NumberInput id={fieldId} value={lookupPsig} onChange={typed(setLookupPsig)} suffix="psig" />}</Field>
              <p className="mt-2 text-[13.5px] leading-relaxed text-stone-800" aria-live="polite">
                {outside(lookupPsig, lookupVaporT ?? lookupLiquidT) ??
                  (lookupPsig.trim() === ""
                    ? "Gives the saturation temperature."
                    : refrigerant.blend
                      ? `Saturation: ${lookupLiquidT !== null ? `${oneDecimal(lookupLiquidT)} °F liquid (bubble)` : "liquid outside the chart"}, ${lookupVaporT !== null ? `${oneDecimal(lookupVaporT)} °F vapor (dew)` : "vapor outside the chart"}.`
                      : `Saturation: ${lookupVaporT !== null ? `${oneDecimal(lookupVaporT)} °F` : "outside the chart"}.`)}
              </p>
            </div>
            <div>
              <Field label="Temperature">{({ id: fieldId }) => <NumberInput id={fieldId} value={lookupTemp} onChange={typed(setLookupTemp)} suffix="°F" />}</Field>
              <p className="mt-2 text-[13.5px] leading-relaxed text-stone-800" aria-live="polite">
                {outside(lookupTemp, lookupVaporP) ??
                  (lookupTemp.trim() === "" || lookupLiquidP === null || lookupVaporP === null
                    ? "Gives the saturation pressure."
                    : refrigerant.blend
                      ? `Saturation: ${oneDecimal(lookupLiquidP)} psig liquid (bubble), ${oneDecimal(lookupVaporP)} psig vapor (dew).`
                      : `Saturation: ${oneDecimal(lookupVaporP)} psig.`)}
              </p>
            </div>
          </div>
        </fieldset>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {showPrint ? (
          <ToolButton icon={Printer} onClick={() => window.print()}>
            Print the chart
          </ToolButton>
        ) : null}
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-stone-500">
          Readings between the chart&apos;s 5 °F rows are read in a straight line. Charge to the equipment manufacturer&apos;s target superheat or subcooling, and use the manufacturer&apos;s own chart where it gives one. For
          planning and education; it does not replace training or the installation instructions.
        </p>
      </div>
    </div>
  );
}
