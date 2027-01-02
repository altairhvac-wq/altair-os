/**
 * What the chiller's touchscreen shows: the controller's own view of the plant. It reads only what the controller has
 * (its sensors, transducers, flow switch inputs and outputs), so a failed sensor reads as a fault here too, and nothing
 * on it names a hidden part. The start sequence follows unit.ts.
 *
 * Pure module.
 */
import { satPsig } from "@/shared/lib/hvac-lab/ch/r134a";
import { type ChState, type Code, CODE_TEXT, LIMITS, TIMES, chSetpoint, powerOf } from "@/shared/lib/hvac-lab/ch/unit";

export const SENSOR_FAULT = "SENSOR FAULT";

export const CH_MODE: Readonly<Record<ChState["phase"], string>> = {
  dark: "No power", off: "Ready to start", timeout: "Recycle delay", prestart: "Prestart checks", pumps: "Proving water flow", vanes: "Closing guide vanes",
  oil: "Proving oil pressure", prelube: "Prelube", starting: "Starting compressor", running: "Running", softStop: "Stopping", postlube: "Post-lube", tripped: "Tripped",
};

export type ChRow = { readonly name: string; readonly value: string; readonly fault?: boolean };
export type ChStepState = "done" | "now" | "stopped" | "waiting";
export type ChStep = { readonly id: string; readonly name: string; readonly state: ChStepState; readonly detail: string };

const f = (v: number) => `${v.toFixed(1)} \u00b0F`;
const psig = (v: number) => `${Math.round(v)} psig`;
const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function sensors(s: ChState) {
  const live = powerOf(s.parts, s.ctl).live;
  return {
    lcwBad: s.parts.lcwSensorOpen || !live("lcwSensorLead"),
    evapBad: s.parts.evapTransducerFailed,
  };
}

export function chHome(s: ChState) {
  const { lcwBad } = sensors(s);
  const setpoint = chSetpoint(s.ctl);
  return {
    mode: CH_MODE[s.phase],
    local: s.ctl.run,
    setpoint,
    lcw: lcwBad ? SENSOR_FAULT : f(s.lcw),
    lcwHigh: !lcwBad && s.lcw > setpoint + 5,
    lcwFault: lcwBad,
    ecw: f(s.ecw),
    amps: `${Math.round(s.amps)} %`,
    vanes: `${Math.round(s.vanes)} %`,
    alarms: s.alarms.map((c) => ({ code: c, text: plain(c) })),
    alerts: s.alerts.map((c) => ({ code: c, text: plain(c) })),
    override: s.override,
  };
}
/** "Alm-251 Protective Limit: Low Chilled Water Flow" without its number, which the code column carries. */
const plain = (c: Code) => CODE_TEXT[c].replace(/^(Alm|Alt)-\d+\s*/, "");

export function chReadings(s: ChState) {
  const { lcwBad, evapBad } = sensors(s);
  const evap: ChRow[] = [
    { name: "Refrigerant pressure", value: evapBad ? SENSOR_FAULT : psig(satPsig(s.evapSatF)), fault: evapBad },
    { name: "Saturation temperature", value: evapBad ? "\u2014" : f(s.evapSatF) },
    { name: "Leaving chilled water", value: lcwBad ? SENSOR_FAULT : f(s.lcw), fault: lcwBad },
    { name: "Approach", value: evapBad || lcwBad ? "\u2014" : f(s.lcw - s.evapSatF), fault: !evapBad && !lcwBad && s.compRunning && s.lcw - s.evapSatF > 5 },
  ];
  const cond: ChRow[] = [
    { name: "Refrigerant pressure", value: psig(satPsig(s.condSatF)), fault: satPsig(s.condSatF) > LIMITS.condOverride },
    { name: "Saturation temperature", value: f(s.condSatF) },
    { name: "Leaving condenser water", value: f(s.lcdw) },
    { name: "Approach", value: f(s.condSatF - s.lcdw), fault: s.compRunning && s.condSatF - s.lcdw > 6 },
  ];
  const oil: ChRow[] = [
    { name: "Oil pressure difference", value: `${Math.max(0, s.oilDp).toFixed(1)} psid`, fault: s.oilPumpOut && s.phaseTime > 10 && s.oilDp < LIMITS.oilCutout },
    { name: "Oil sump temperature", value: f(s.oilF), fault: !s.compRunning && s.oilF <= LIMITS.oilStartF },
    { name: "Motor winding temperature", value: f(s.motorF), fault: s.motorF > LIMITS.motorOverride },
    { name: "Motor current", value: `${Math.round(s.amps)} % RLA`, fault: s.amps > 100 },
  ];
  return { evap, cond, oil };
}

export function chWater(s: ChState) {
  const flow = (proven: boolean, called: boolean) => ({ value: proven ? "Flow proven" : "No flow", fault: called && !proven && s.phaseTime > 15 });
  const onOff = (x: boolean) => (x ? "On" : "Off");
  const switches: ChRow[] = [
    { name: "Chilled water flow switch", ...flow(s.chwProven, s.chwPumpOut) },
    { name: "Condenser water flow switch", ...flow(s.cwProven, s.cwPumpOut) },
  ];
  const temps: ChRow[] = [
    { name: "Entering chilled water", value: f(s.ecw) },
    { name: "Leaving chilled water", value: sensors(s).lcwBad ? SENSOR_FAULT : f(s.lcw), fault: sensors(s).lcwBad },
    { name: "Entering condenser water (from the tower)", value: f(s.ecdw) },
    { name: "Leaving condenser water (to the tower)", value: f(s.lcdw) },
  ];
  const outputs: ChRow[] = [
    { name: "Chilled water pump", value: onOff(s.chwPumpOut) },
    { name: "Condenser water pump", value: onOff(s.cwPumpOut) },
    { name: "Oil pump", value: onOff(s.oilPumpOut) },
    { name: "Tower fan, low speed", value: onOff(s.towerLow && !s.towerHigh) },
    { name: "Tower fan, high speed", value: onOff(s.towerHigh) },
  ];
  return { switches, temps, outputs };
}

/** Which step each protective alarm stops the start at. */
const STOPPED_AT: Partial<Record<Code, number>> = { A251: 1, A252: 1, A267: 2, A250: 3, A403: 5, A257: 6, A261: 6, A255: 6, A410: 0, A401: 0, A200: 0, A216: 0 };
const ORDER: Partial<Record<ChState["phase"], number>> = { timeout: 0, prestart: 0, pumps: 1, vanes: 2, oil: 3, prelube: 4, starting: 5, running: 6 };

/** The start, step by step, and where it is (or where it stopped). */
export function chSequence(s: ChState): readonly ChStep[] {
  const at = ORDER[s.phase];
  const stopped = s.alarms.length ? STOPPED_AT[s.alarms[0]] ?? 0 : undefined;
  const wait = Math.max(TIMES.startToStart - s.sinceStart, TIMES.stopToStart - s.sinceStop);
  const steps: readonly (readonly [string, string, string])[] = [
    ["checks", "Prestart checks", s.phase === "timeout" ? `Timers: ${clock(wait)} to go` : `Oil ${Math.round(s.oilF)} \u00b0F, must be above ${LIMITS.oilStartF} \u00b0F or well above the evaporator`],
    ["water", "Both water pumps on, both flows proven", `Chilled ${s.chwProven ? "proven" : "not proven"} \u00b7 Condenser ${s.cwProven ? "proven" : "not proven"}${s.phase === "pumps" ? ` \u00b7 ${clock(TIMES.flowVerify - s.phaseTime)} left` : ""}`],
    ["vanes", "Guide vanes closed, under 4 %", `Vanes ${Math.round(s.vanes)} %`],
    ["oil", `Oil pressure up to ${LIMITS.oilMin} psid`, `${Math.max(0, s.oilDp).toFixed(1)} psid${s.phase === "oil" ? ` \u00b7 ${clock(TIMES.oilVerify - s.phaseTime)} left` : ""}`],
    ["prelube", "Prelube", s.phase === "prelube" ? `${clock(TIMES.prelube - s.phaseTime)} left` : `${TIMES.prelube} seconds`],
    ["start", "Compressor start", s.phase === "starting" ? "On the wye, then the transition" : "Soft start"],
    ["run", "Running and holding the setpoint", s.phase === "running" ? `Leaving water setpoint ${chSetpoint(s.ctl)} \u00b0F` : "Guide vanes follow the leaving water"],
  ];
  return steps.map(([id, name, detail], i) => ({
    id,
    name,
    detail,
    state: stopped !== undefined ? (i < stopped ? "done" : i === stopped ? "stopped" : "waiting") : at === undefined ? "waiting" : i < at ? "done" : i === at ? "now" : "waiting",
  }));
}

export function chAlarmLog(s: ChState) {
  return [...s.history].reverse().map((code) => ({
    code,
    text: plain(code),
    active: s.alarms.includes(code) || s.alerts.includes(code),
    kind: code.startsWith("T") ? ("alert" as const) : ("alarm" as const),
  }));
}
