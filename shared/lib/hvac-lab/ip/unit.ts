/**
 * The HVAC Lab's IntelliPak controls bench: a 20-75 ton IntelliPak 1 rooftop with Symbio 800 controls, a comparative
 * enthalpy economizer, and its two humidity sensors, built from the manufacturer's own drawings and manuals:
 * - [W] wiring diagram 12134373 (air handler controls #3): the outdoor air humidity sensor 6BM1 and the return air
 *   humidity sensor 6BM2 are two-wire 4-20 mA loops on the humidity LLID 6KF20. Sensor + on blue (508 / 510) from the
 *   board's J5 "24VDC"; sensor - on black (509 / 511) back to its J4 "4-20mA" input; plugs 6XP100 / 6XP101 between.
 *   The board's 24 V DC comes from power supply 6TA4, which runs on 27 V AC (12134373, lines 541-550).
 * - [W] 12134385 / 12134387: the 27 V transformers 1T2 / 1T3 (primary fuses 1F17 / 1F18, 5 A), the 115 V controls
 *   transformer 1T1 and fused switch 1S1, and 1F3 / 1F4 (115 V circuit protection, 5 A).
 * - [M] RT-SVX072E (IntelliPak 1 with Symbio 800 IOM): economizer control option C = comparative enthalpy; the
 *   suggested settings: discharge air setpoint 55 F, economizer minimum position 10%, reference enthalpy changeover
 *   at 28 Btu/lb, comparative changeover when the outdoor enthalpy is above the return's.
 * - [M] ACC-SVP02F: AI-10104 "Outdoor Air Relative Humidity Local", the humidity from the sensor wired to the
 *   controller.
 * - [D] Dwyer RHPX user's guide (AQ-RHPX-A): the replacement outdoor sensor. 4-20 mA models run on 10-35 V DC only;
 *   single 4-20 mA wiring is supply + to VIN+ and OUT 1 to the receiver (VIN- unused); switch 3 off = 4-20 mA out.
 * [T] marks the training unit's own value where none of those print one (the input's resistance, the time before the
 * diagnostic, what the controller falls back to, the start-up time). The owner's field call: the TD7 showed
 * "Outdoor Air Humidity Source Failure" with dashes for Outdoor Air Relative Humidity Local.
 *
 * Pure module.
 */
import { inputMa, operate } from "@/shared/lib/hvac-lab/ip/circuit";

// ------------------------------------------------------------------ the parts
export type IpWireId = "w508a" | "w509a" | "w508b" | "w509b" | "w510" | "w511";

export type IpParts = {
  readonly openWires: readonly IpWireId[];
  /** How the outdoor sensor's two wires are landed on the RHPX: right (blue VIN+, black OUT 1), black on VIN-, black not landed, or swapped. */
  readonly landing: "right" | "blackOnVinMinus" | "blackLoose" | "swapped";
  /** The RHPX's switch 3 on: voltage output instead of 4-20 mA [D]. */
  readonly voltageMode: boolean;
  /** The outdoor sensor: working, dead (passes nothing), or reading full scale whatever the air (a fouled element). */
  readonly oaSensor: "ok" | "dead" | "stuckHigh";
  readonly raDead: boolean;
  /** Pin 1 (black 509) backed out of the plug 6XP100. */
  readonly pinOut: boolean;
  /** The two loop wires rubbed through to each other in the conduit. */
  readonly loopShorted: boolean;
  /** The humidity board's 24 V DC outputs have failed (its inputs still read). */
  readonly board24Dead: boolean;
};

export const GOOD_IP: IpParts = { openWires: [], landing: "right", voltageMode: false, oaSensor: "ok", raDead: false, pinOut: false, loopShorted: false, board24Dead: false };

/** What the technician controls, and the day. */
export type IpControls = {
  /** The control power switch 1S1 [W]: off kills the controls, the 27 V and the 24 V DC. */
  readonly power: boolean;
  /** The building's occupied command. */
  readonly occupied: boolean;
  readonly lifted: readonly IpWireId[];
  readonly outdoorF?: number;
  readonly outdoorRh?: number;
  readonly insideF?: number;
  readonly insideRh?: number;
};
export const IP_CONTROLS: IpControls = { power: true, occupied: true, lifted: [] };

// ------------------------------------------------------------------ the numbers
export const BOOT = 45; // [T] seconds from power-up until the controller runs the unit
export const DIAG_AFTER = 10; // [T] seconds out of range before the diagnostic; the same back in range to clear it
export const LOOP_MIN_MA = 3.8; // [T] below this the input is out of range
export const LOOP_MAX_MA = 20.5; // [T]
export const DAT_SETPOINT = 55; // [M]
export const ECON_MIN = 0.1; // [M] economizer minimum position 10%
export const REFERENCE_BTU = 28; // [M] reference enthalpy changeover
export const DRY_BULB_F = 65; // [M] dry bulb changeover; [T] that the controller falls back to it
export const COMPRESSORS = 4; // [W] 1A, 1B, 2A, 2B on a 40-75 ton unit

// ------------------------------------------------------------------ the air
/** Saturation vapour pressure over water, psia (Magnus, good to a fraction of a percent from 0 to 120 F). */
function satPsia(f: number): number {
  const c = (f - 32) / 1.8;
  return (6.1094 * Math.exp((17.625 * c) / (c + 243.04)) * 100) / 6894.76;
}
/** Enthalpy of moist air at sea level, Btu per lb of dry air (ASHRAE). */
export function enthalpy(f: number, rh: number): number {
  const pw = (satPsia(f) * Math.max(0, Math.min(100, rh))) / 100;
  const w = (0.622 * pw) / (14.696 - pw);
  return 0.24 * f + w * (1061 + 0.444 * f);
}
export function dewPointF(f: number, rh: number): number {
  const c = (f - 32) / 1.8;
  const g = Math.log(Math.max(1, rh) / 100) + (17.625 * c) / (243.04 + c);
  return ((243.04 * g) / (17.625 - g)) * 1.8 + 32;
}

// ------------------------------------------------------------------ the state
export type Phase = "off" | "booting" | "running";
export type Diag = "oaHumidity" | "raHumidity";
export type Changeover = "comparative" | "reference" | "dryBulb";

export type IpState = {
  readonly time: number;
  readonly outdoorF: number;
  readonly outdoorRh: number;
  readonly insideF: number;
  readonly insideRh: number;
  /** The controls are powered (1S1 on). */
  readonly powered: boolean;
  readonly phase: Phase;
  readonly phaseTime: number;
  /** The loop currents the board reads, mA. */
  readonly oaMa: number;
  readonly raMa: number;
  /** Seconds each input has been out of range (or back in range while its diagnostic stands). */
  readonly oaBad: number;
  readonly raBad: number;
  readonly diags: readonly Diag[];
  readonly history: readonly Diag[];
  /** What the controller makes of each sensor: % RH, or null when the input is out of range. */
  readonly oaRhLocal: number | null;
  readonly raRhLocal: number | null;
  readonly changeover: Changeover;
  readonly econ: boolean;
  readonly damper: number;
  readonly mixedAir: number;
  readonly dischargeAir: number;
  readonly compressors: number;
  /** The building's humidity: economizing on a foggy day brings it up (the clammy call). */
  readonly roomRh: number;
  readonly ctl: IpControls;
  readonly parts: IpParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function dayOf(c: IpControls) {
  return { outdoorF: c.outdoorF ?? 58, outdoorRh: c.outdoorRh ?? 40, insideF: c.insideF ?? 74, insideRh: c.insideRh ?? 36 };
}

/** What a working sensor sends for this air: % RH scaled to 4-20 mA [D: 0-100% RH]. A fouled one sends full scale. */
export const signalMa = (rh: number, stuck = false) => (stuck ? 20 : 4 + 0.16 * clamp(rh, 0, 100));
const inRange = (ma: number) => ma >= LOOP_MIN_MA && ma <= LOOP_MAX_MA;
const rhOf = (ma: number) => clamp((ma - 4) / 0.16, 0, 100);

/** The circuit at this moment (the meter's leads across two nodes, if they're on). */
export function circuitOf(s: Pick<IpState, "powered" | "outdoorRh" | "roomRh" | "ctl" | "parts">, meter?: readonly [string, string]) {
  return operate(s.parts, s.ctl, s.powered, signalMa(s.outdoorRh, s.parts.oaSensor === "stuckHigh"), signalMa(s.roomRh), meter);
}

export function startIp(parts: IpParts, c: IpControls = IP_CONTROLS): IpState {
  const d = dayOf(c);
  return {
    time: 0, ...d, powered: c.power, phase: c.power ? "booting" : "off", phaseTime: 0,
    oaMa: 0, raMa: 0, oaBad: 0, raBad: 0, diags: [], history: [], oaRhLocal: null, raRhLocal: null,
    changeover: "comparative", econ: false, damper: 0, mixedAir: d.insideF, dischargeAir: d.insideF, compressors: 0, roomRh: d.insideRh,
    ctl: c, parts,
  };
}

export function stepIp(prev: IpState, parts: IpParts, c: IpControls, dt: number): IpState {
  const d = dayOf(c);
  const time = prev.time + dt;
  const powered = c.power;
  // Power off: everything stops, and power-up clears the diagnostics [T].
  if (!powered) {
    return { ...prev, time, ...d, roomRh: prev.roomRh, powered, phase: "off", phaseTime: 0, oaMa: 0, raMa: 0, oaBad: 0, raBad: 0, diags: [], history: [], oaRhLocal: null, raRhLocal: null, econ: false, compressors: 0, damper: approach(prev.damper, 0, 20, dt), ctl: c, parts };
  }
  let phase: Phase = prev.phase === "off" ? "booting" : prev.phase;
  let phaseTime = prev.phase === "off" ? 0 : prev.phaseTime + dt;
  if (phase === "booting" && phaseTime >= BOOT) { phase = "running"; phaseTime = 0; }
  const { oa: oaMa, ra: raMa } = inputMa(circuitOf({ powered, outdoorRh: d.outdoorRh, roomRh: prev.roomRh, ctl: c, parts }));
  const control = phase === "running";
  const oaOk = inRange(oaMa);
  const raOk = inRange(raMa);
  let diags = [...prev.diags];
  const history = [...prev.history];
  // A diagnostic after the input has been out of range a while; it clears itself once it's been back as long [T].
  const track = (bad: number, ok: boolean, active: boolean) => (ok ? (active ? Math.max(0, bad - dt) : 0) : Math.min(DIAG_AFTER + 1, bad + dt));
  const oaBad = control ? track(prev.oaBad, oaOk, diags.includes("oaHumidity")) : 0;
  const raBad = control ? track(prev.raBad, raOk, diags.includes("raHumidity")) : 0;
  const flag = (id: Diag, bad: number, ok: boolean) => {
    if (!control) return;
    if (!ok && bad >= DIAG_AFTER && !diags.includes(id)) { diags.push(id); history.push(id); }
    if (ok && bad <= 0 && diags.includes(id)) diags = diags.filter((x) => x !== id);
  };
  flag("oaHumidity", oaBad, oaOk);
  flag("raHumidity", raBad, raOk);
  const oaRhLocal = control && oaOk ? rhOf(oaMa) : null;
  const raRhLocal = control && raOk ? rhOf(raMa) : null;
  // [M] comparative enthalpy; [T] reference enthalpy without the return sensor, dry bulb without the outdoor one.
  const oaValid = oaRhLocal !== null && !diags.includes("oaHumidity");
  const raValid = raRhLocal !== null && !diags.includes("raHumidity");
  const changeover: Changeover = !oaValid ? "dryBulb" : !raValid ? "reference" : "comparative";
  const hOa = oaValid ? enthalpy(d.outdoorF, oaRhLocal as number) : 0;
  const hRa = raValid ? enthalpy(d.insideF, raRhLocal as number) : 0;
  const cooling = control && c.occupied && d.insideF > 72;
  const econOk = changeover === "comparative" ? hOa < hRa && d.outdoorF < d.insideF : changeover === "reference" ? hOa < REFERENCE_BTU : d.outdoorF < DRY_BULB_F;
  const econ = cooling && econOk;
  // The damper: open as far as the 55 F discharge needs when economizing, else the minimum.
  const wantDamper = !control || !c.occupied ? 0 : econ ? (d.outdoorF < DAT_SETPOINT ? clamp((d.insideF - DAT_SETPOINT) / Math.max(1, d.insideF - d.outdoorF), ECON_MIN, 1) : 1) : ECON_MIN;
  const damper = approach(prev.damper, wantDamper, 15, dt);
  const mixedAir = damper * d.outdoorF + (1 - damper) * d.insideF;
  // Compressors stage to hold 55 F leaving, about 5 F a stage at this load [T], one stage a minute.
  const need = cooling ? Math.max(0, mixedAir - DAT_SETPOINT) : 0;
  const wantComp = cooling ? clamp(Math.ceil((need - 1) / 5), 0, COMPRESSORS) : 0;
  const minute = Math.floor(prev.time / 60) !== Math.floor(time / 60);
  const compressors = wantComp < prev.compressors ? wantComp : wantComp > prev.compressors && minute ? prev.compressors + 1 : prev.compressors;
  const dischargeAir = approach(prev.dischargeAir, Math.max(DAT_SETPOINT - 1, mixedAir - compressors * 5.2), 30, dt);
  // The building's humidity drifts up when the damper brings in damp air with no compressor to dry it [T].
  const damp = econ && dewPointF(d.outdoorF, d.outdoorRh) > 58;
  const roomRh = approach(prev.roomRh, damp ? Math.min(72, d.outdoorRh * 0.75) : d.insideRh, 900, dt);
  return {
    time, ...d, powered, phase, phaseTime, oaMa, raMa, oaBad, raBad, diags, history, oaRhLocal, raRhLocal,
    changeover, econ, damper, mixedAir, dischargeAir, compressors, roomRh, ctl: c, parts,
  };
}
