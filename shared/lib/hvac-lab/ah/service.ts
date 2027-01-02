/**
 * What the service tool shows when a laptop is plugged into the air handler's controller (a Trane Tracer UC600's USB
 * service port): every input and output by its name and its terminal, read the way the controller reads them (its own
 * sensors, so a failed sensor reads failed here too), the outputs with their override state, the unit's status, its
 * setpoints and its alarms. The values come from the same simulation the meter reads, so the tool and the meter agree:
 * UI1 at 54.8 F here is the thermistor's resistance at the terminal; AO2 at 100 % is 10 V on the valve's wire 3.
 * Our own layout and wording (not a copy of any maker's tool). Pure module.
 */
import { type AhOverrides, type AhState, CODE_TEXT, DRIVE_FAULT_TEXT, HIGH_LIMIT, MAT_LOW_LIMIT, ahSetpoints, sensed } from "@/shared/lib/hvac-lab/ah/unit";

export type ServiceRow = {
  readonly id: string;
  /** The terminal on the controller (UI1, BO1, AO2), or "" for a value inside the program. */
  readonly terminal: string;
  readonly name: string;
  /** What the controller has now, formatted ("54.8 \u00b0F", "On", "100 %"). */
  readonly value: string;
  /** The signal at the terminal ("2-10 V: 10.0 V", "24 VAC"), for the outputs and the analog inputs. */
  readonly signal?: string;
  /** Read as failed (out of range, open, shorted). */
  readonly fault?: boolean;
  /** An output the tool can override, and which. */
  readonly override?: keyof AhOverrides;
  /** Held by an override now. */
  readonly overridden?: boolean;
  /** A setpoint the tool can change, and which. */
  readonly setpoint?: AhSetpointKey;
};
export type AhSetpointKey = "satSp" | "staticSp" | "minOa";

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const volts = (pct: number) => 2 + (8 * pct) / 100;

/** The overrides in force now (a lapsed time limit no longer counts). */
export function activeOverrides(s: AhState): AhOverrides {
  const until = s.ctl.overrideUntil ?? {};
  return Object.fromEntries(Object.entries(s.ctl.overrides ?? {}).filter(([k]) => {
    const u = until[k as keyof AhOverrides];
    return u === undefined || s.time < u;
  }));
}

export function ahServiceRows(s: AhState): { readonly inputs: readonly ServiceRow[]; readonly outputs: readonly ServiceRow[]; readonly values: readonly ServiceRow[] } {
  const oatTrue = s.ctl.oatF ?? 92;
  const r = sensed(s, oatTrue);
  const ov = activeOverrides(s);
  const on = s.control;
  const temp = (x: number) => (x < -30 || x > 250 || !Number.isFinite(x) ? { value: "Fail (open)", fault: true } : { value: `${f1(x)} \u00b0F`, fault: false });
  const staticSensed = s.parts.staticPegged ? 5 : s.parts.staticTubeOff ? 0 : s.static;
  const inputs: ServiceRow[] = [
    { id: "dat", terminal: "UI1", name: "Discharge air temperature", ...temp(r.sat) },
    { id: "mat", terminal: "UI2", name: "Mixed air temperature", ...temp(r.mat) },
    { id: "oat", terminal: "UI3", name: "Outdoor air temperature", ...temp(r.oat) },
    { id: "static", terminal: "UI4", name: "Duct static pressure", value: `${(Math.round(staticSensed * 100) / 100).toFixed(2)} in. w.c.`, signal: `0-10 V: ${f1(Math.min(10, 2 * staticSensed))} V` },
    { id: "chwFb", terminal: "UI5", name: "Chilled water valve feedback", value: `${Math.round(s.chwPos)} %`, signal: `2-10 V: ${f1(volts(s.chwPos))} V` },
    { id: "hwFb", terminal: "UI6", name: "Hot water valve feedback", value: `${Math.round(s.hwPos)} %`, signal: `2-10 V: ${f1(volts(s.hwPos))} V` },
    { id: "oaFb", terminal: "UI7", name: "Outdoor air damper feedback", value: `${Math.round(s.oaPos)} %`, signal: `2-10 V: ${f1(volts(s.oaPos))} V` },
    { id: "fanStatus", terminal: "UI8", name: "Supply fan status (air switch)", value: s.proven ? "On" : "Off", signal: s.proven ? "24 VAC" : "0 VAC" },
    { id: "lowLimit", terminal: "UI13", name: "Low limit (freezestat)", value: s.freezeTripped ? "Alarm" : "Normal", fault: s.freezeTripped, signal: s.freezeTripped ? "24 VAC" : "0 VAC" },
    { id: "driveFault", terminal: "UI14", name: "Supply fan drive fault", value: s.driveFault ? "Fault" : "Normal", fault: Boolean(s.driveFault), signal: s.driveFault ? "24 VAC" : "0 VAC" },
  ];
  const out = (id: string, terminal: string, name: string, key: keyof AhOverrides, value: string, signal: string): ServiceRow =>
    ({ id, terminal, name, value, signal, override: key, overridden: ov[key] !== undefined });
  const outputs: ServiceRow[] = [
    out("fanStart", "BO1", "Supply fan start / stop", "fan", s.fanCmd ? "On" : "Off", s.fanCmd ? "24 VAC to the fan start relay" : "0 VAC"),
    out("fanSpeed", "AO1", "Supply fan speed", "speed", `${Math.round(s.speedCmd)} %`, `2-10 V: ${on ? f1(volts(s.speedCmd)) : "0.0"} V`),
    out("chw", "AO2", "Chilled water valve", "chw", `${Math.round(s.chwCmd)} %`, `2-10 V: ${on ? f1(volts(s.chwCmd)) : "0.0"} V`),
    out("hw", "AO3", "Hot water valve", "hw", `${Math.round(s.hwCmd)} %`, `2-10 V: ${on ? f1(volts(s.hwCmd)) : "0.0"} V`),
    out("oa", "AO4", "Outdoor air damper", "oa", `${Math.round(s.oaCmd)} %`, `2-10 V: ${on ? f1(volts(s.oaCmd)) : "0.0"} V`),
  ];
  const econ = r.oat < HIGH_LIMIT && r.oat < s.rat && r.mat >= MAT_LOW_LIMIT;
  const statusWords: Record<AhState["phase"], string> = { dark: "No power", off: "Stopped", starting: "Starting (proving the fan)", running: "Running", tripped: "Shutdown (alarm)" };
  const sp = ahSetpoints(s.ctl);
  const values: ServiceRow[] = [
    { id: "occ", terminal: "", name: "Occupancy", value: s.ctl.run ? "Occupied" : "Unoccupied" },
    { id: "status", terminal: "", name: "Unit status", value: statusWords[s.phase], fault: s.phase === "tripped" },
    { id: "datSp", terminal: "", name: "Discharge air setpoint", value: `${sp.sat.toFixed(1)} \u00b0F`, setpoint: "satSp" },
    { id: "staticSp", terminal: "", name: "Duct static setpoint", value: `${sp.static.toFixed(2)} in. w.c.`, setpoint: "staticSp" },
    { id: "minOa", terminal: "", name: "Minimum outdoor air", value: `${Math.round(sp.minOa * 100)} %`, setpoint: "minOa" },
    { id: "econ", terminal: "", name: "Economizer", value: econ ? "Enabled" : `Disabled (${r.oat >= HIGH_LIMIT ? "outdoor air above the high limit" : r.mat < MAT_LOW_LIMIT ? "mixed air below its low limit" : "outdoor air warmer than return"})` },
    { id: "space", terminal: "", name: "Average space temperature", value: `${f1(s.zone)} \u00b0F` },
  ];
  return { inputs, outputs, values };
}

/** The alarms and alerts in the controller's words, with the drive's own fault text when it has one. */
export function ahServiceAlarms(s: AhState): readonly { readonly code: string; readonly text: string; readonly active: boolean; readonly kind: "alarm" | "alert" }[] {
  const rows: { code: string; text: string; active: boolean; kind: "alarm" | "alert" }[] = [];
  for (const c of s.alarms) rows.push({ code: c, text: CODE_TEXT[c], active: true, kind: "alarm" });
  for (const c of s.alerts) rows.push({ code: c, text: CODE_TEXT[c], active: true, kind: "alert" });
  if (s.driveFault) rows.push({ code: `DRIVE ${s.driveFault}`, text: DRIVE_FAULT_TEXT[s.driveFault], active: true, kind: "alarm" });
  for (const c of s.history) if (!s.alarms.includes(c) && !s.alerts.includes(c)) rows.push({ code: c, text: CODE_TEXT[c], active: false, kind: "alarm" });
  return rows;
}

/** The first page when the tool connects: the unit's mode and status, what is wrong, what is held by hand, and the
 * pairs a tech compares (each command against what came back). */
export function ahServiceSummary(s: AhState) {
  const r = sensed(s, s.ctl.oatF ?? 92);
  const ov = activeOverrides(s);
  const until = s.ctl.overrideUntil ?? {};
  const rows = ahServiceRows(s);
  const sp = ahSetpoints(s.ctl);
  const named = new Map(rows.outputs.map((o) => [o.override, o]));
  const overrides = (Object.keys(ov) as (keyof AhOverrides)[]).map((k) => {
    const o = named.get(k);
    const left = until[k] !== undefined ? Math.max(0, (until[k] as number) - s.time) : null;
    return { key: k, terminal: o?.terminal ?? "", name: o?.name ?? k, value: o?.value ?? "", left };
  });
  const active = ahServiceAlarms(s).filter((a) => a.active);
  const dat = r.sat < -30 ? null : r.sat;
  const staticSensed = s.parts.staticPegged ? 5 : s.parts.staticTubeOff ? 0 : s.static;
  return {
    mode: s.ctl.run ? "Occupied" : "Unoccupied",
    status: rows.values.find((v) => v.id === "status")?.value ?? "",
    alarms: active,
    overrides,
    /** Each command or setpoint against what came back, with what the tool can change about it. */
    compare: [
      { name: "Supply fan", cmd: s.fanCmd ? "On" : "Off", fb: s.proven ? "On" : "Off", what: "BO1 start / UI8 status", output: "fan" as const },
      { name: "Fan speed", cmd: `${Math.round(s.speedCmd)} %`, fb: `${Math.round(s.hz)} Hz`, what: "AO1 / drive", output: "speed" as const },
      { name: "Discharge air", cmd: `${sp.sat.toFixed(1)} \u00b0F`, fb: dat === null ? "Fail" : `${f1(dat)} \u00b0F`, what: "setpoint / UI1", setpoint: "satSp" as const },
      { name: "Duct static", cmd: `${sp.static.toFixed(2)} in.`, fb: `${(Math.round(staticSensed * 100) / 100).toFixed(2)} in.`, what: "setpoint / UI4", setpoint: "staticSp" as const },
      { name: "Chilled water valve", cmd: `${Math.round(s.chwCmd)} %`, fb: `${Math.round(s.chwPos)} %`, what: "AO2 / UI5", output: "chw" as const },
      { name: "Hot water valve", cmd: `${Math.round(s.hwCmd)} %`, fb: `${Math.round(s.hwPos)} %`, what: "AO3 / UI6", output: "hw" as const },
      { name: "Outdoor air damper", cmd: `${Math.round(s.oaCmd)} %`, fb: `${Math.round(s.oaPos)} %`, what: "AO4 / UI7", output: "oa" as const },
      { name: "Minimum outdoor air", cmd: `${Math.round(sp.minOa * 100)} %`, fb: `${Math.round(s.oaPos)} %`, what: "setpoint / UI7", setpoint: "minOa" as const },
    ],
  };
}
