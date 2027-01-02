/**
 * The chiller plant as a lab unit: what a technician can see, look at, read and measure on it, plugged into the shared
 * grading engine. Tools: volts (480 V three phase, the 120 V control circuit, the flow switches' 24 V), DC volts (the
 * pressure transducer), ohms (the disconnect open, the leads lifted), amps, the refrigerant and oil gauges and the water
 * side's pressure drops, a thermometer (the four water temperatures and the oil sump), the controller's screen, and a look.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import {
  type ChClamp, type NodeId, CH_WIRES, isChLiveAt, readChAmps, readChDcVolts, readChOhms, readChVolts,
} from "@/shared/lib/hvac-lab/ch/circuit";
import { type ChDiagnosis, type ChFault, CH_FAULTS, chPartsFor } from "@/shared/lib/hvac-lab/ch/faults";
import {
  type ChControls, type ChGauge, type ChParts, type ChProbe, type ChState, type ChWireId, CODE_TEXT, SETPOINT, chSetpoint, condDropPsi, evapDropPsi, readGauge, readProbe,
  startCh, stepCh,
} from "@/shared/lib/hvac-lab/ch/unit";

// --------------------------------------------------------------- looking at it
export type ChLookId =
  | "feeder" | "mainFuses" | "rotation" | "ctrlFuse" | "chwPump" | "chwValve" | "chwSwitch" | "cwPump" | "strainer" | "towerFan" | "bypass"
  | "condTubes" | "evapTubes" | "sightGlass" | "oilPump" | "oilFilter" | "oilSump" | "motorCooling" | "lcwSensor" | "transducer" | "vanes";
type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: ChParts) => boolean };

/**
 * What a careful look shows: only what a person could see with the part in front of them. The engine reads a look as
 * the plant stands when the tech arrives, so a look depends on the parts, never on a later moment.
 */
export const CH_LOOKS: Readonly<Record<ChLookId, Look>> = {
  feeder: { label: "The drive cabinet's main breaker", good: "The breaker's toggle is up: ON.", bad: "The breaker's toggle is down at OFF, a lockout tag from last week's shutdown still hanging on it.", isBad: (p) => p.mainOff },
  mainFuses: { label: "The chiller's feeder fuses (at the switchgear)", good: "All three fuses' indicators sit flush.", bad: "The C-phase fuse's indicator pin has popped out.", isBad: (p) => p.phaseLost },
  rotation: { label: "Phase rotation (meter on the main lugs)", good: "The rotation meter lights ABC: clockwise.", bad: "The rotation meter lights CBA: counterclockwise.", isBad: (p) => p.phaseReversed },
  ctrlFuse: { label: "Control transformer's fuse holder", good: "The blown-fuse light on the holder is dark.", bad: "The blown-fuse light on the holder glows.", isBad: (p) => p.ctrlFuseOpen },
  chwPump: { label: "Chilled water pump", good: "When it's called, the motor hums and the coupling spins.", bad: "Called, the motor is silent and cold; the coupling sits still.", isBad: (p) => p.chwPumpDead },
  chwValve: { label: "Chilled water isolation valves", good: "Both butterfly valves' handles run along the pipe: open.", bad: "The leaving valve's handle sits across the pipe: shut.", isBad: (p) => p.chwValveClosed },
  chwSwitch: { label: "Chilled water flow switch", good: "The switch's paddle hangs straight in the pipe.", bad: "Through its fitting, the paddle is bent flat against the pipe wall.", isBad: (p) => p.chwSwitchFailed },
  cwPump: { label: "Condenser water pump", good: "When it's called, the motor hums and the coupling spins.", bad: "Called, the motor is silent and cold; the coupling sits still.", isBad: (p) => p.cwPumpDead },
  strainer: { label: "Condenser water strainer (basket out)", good: "The basket is clean.", bad: "The basket is packed with scale and tower debris.", isBad: (p) => p.cwStrainer < 0.75 },
  towerFan: { label: "Cooling tower fan", good: "When it's called, the fan turns and the tower roars.", bad: "Called, the fan sits still; spun by hand it turns, and the motor is cold.", isBad: (p) => p.towerFanDead },
  bypass: { label: "Tower bypass valve", good: "The actuator answers its signal and the valve strokes.", bad: "The actuator's pointer sits at full bypass and won't move, even on its manual override.", isBad: (p) => p.bypassStuck },
  condTubes: { label: "Condenser tubes (heads off)", good: "The tubes are clean, bright copper.", bad: "The tubes are lined with hard scale.", isBad: (p) => p.condTubes < 0.85 },
  evapTubes: { label: "Evaporator tubes (heads off)", good: "The tubes are clean, bright copper.", bad: "The tubes are coated with a slimy film of sludge.", isBad: (p) => p.evapTubes < 0.85 },
  sightGlass: { label: "Refrigerant level sight glass", good: "Liquid refrigerant fills the glass.", bad: "Barely any liquid shows; the glass is mostly vapor.", isBad: (p) => p.charge < 0.9 },
  oilPump: { label: "Oil pump", good: "When it's called, the motor hums.", bad: "Called, the motor is silent and cold.", isBad: (p) => p.oilPumpDead },
  oilFilter: { label: "Oil filter (isolated and opened)", good: "The element is clean.", bad: "The element is choked with dark sludge.", isBad: (p) => p.oilFilter < 0.7 },
  oilSump: { label: "Oil sump", good: "Warm to the touch: the heater is keeping it up.", bad: "Cool to the touch, with the compressor off.", isBad: (p) => p.oilHeaterOpen },
  motorCooling: { label: "Motor cooling line", good: "Liquid refrigerant streams through the line's sight glass.", bad: "Only a dribble shows in the line's sight glass; its strainer is warm.", isBad: (p) => p.motorCoolingRestricted },
  lcwSensor: { label: "Leaving chilled water sensor", good: "The sensor sits snug in its well, its cable whole.", bad: "The sensor's cable is chafed through where it rubs the pipe insulation.", isBad: (p) => p.lcwSensorOpen },
  transducer: { label: "Evaporator pressure transducer", good: "The transducer's connector is clean and tight.", bad: "The transducer's connector is crusted green with corrosion.", isBad: (p) => p.evapTransducerFailed },
  vanes: { label: "Guide vane actuator and linkage", good: "The actuator's arm and the vane shaft move together.", bad: "The actuator's arm swings, but the linkage pin has sheared: the vane shaft stays put.", isBad: (p) => p.vanesStuck },
};
export const chLook = (s: ChState, id: ChLookId) => (CH_LOOKS[id].isBad(s.parts) ? CH_LOOKS[id].bad : CH_LOOKS[id].good);

// --------------------------------------------------------------- the controller's screen
const STATUS: Readonly<Record<ChState["phase"], string>> = {
  dark: "", off: "Ready to start", timeout: "Recycle delay", prestart: "Prestart checks", pumps: "Water pumps on, proving flow", vanes: "Closing guide vanes",
  oil: "Oil pump on, proving oil pressure", prelube: "Prelube", starting: "Starting", running: "Running", softStop: "Stopping, vanes closing", postlube: "Post-lube",
  tripped: "Tripped",
};
/** [M C1] The PIC6 screen: the machine's status, the water temperatures, the setpoint, active alarms and alerts, an override. */
export function displayWords(s: ChState): string {
  if (!s.control) return "The controller's screen is dark.";
  const status = STATUS[s.phase] || "Off";
  const temps = `Leaving chilled water ${Math.round(s.lcw)}\u00b0F (setpoint ${chSetpoint(s.ctl)}\u00b0F), entering ${Math.round(s.ecw)}\u00b0F.`;
  const alarms = s.alarms.length ? ` Alarm: ${s.alarms.map((a) => CODE_TEXT[a]).join("; ")}.` : "";
  const alerts = s.alerts.length ? ` Alert: ${s.alerts.map((a) => CODE_TEXT[a]).join("; ")}.` : "";
  const over = s.override ? ` ${s.override}.` : "";
  return `The screen reads: ${status}. ${temps}${alarms}${alerts}${over}`;
}

// ------------------------------------------------------------------- readings
export type ChPressurePort = ChGauge | "evapWater" | "condWater";
export type ChTest =
  | { readonly tool: "volts" | "vdc" | "ohms"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: ChClamp }
  | { readonly tool: "pressure"; readonly port: ChPressurePort }
  | { readonly tool: "temperature"; readonly probe: ChProbe }
  | { readonly tool: "code"; readonly item: "display" }
  | { readonly tool: "look"; readonly item: ChLookId };

export function readChPressure(s: ChState, port: ChPressurePort): number {
  if (port === "evapWater") return evapDropPsi(s);
  if (port === "condWater") return condDropPsi(s);
  return readGauge(s, port);
}

export function takeChReading(s: ChState, _parts: ChParts, test: ChTest): Value {
  switch (test.tool) {
    case "volts":
      return readChVolts(s, test.a, test.b);
    case "vdc":
      return readChDcVolts(s, test.a, test.b);
    case "ohms":
      return readChOhms(s, test.a, test.b);
    case "amps":
      return readChAmps(s, test.wire);
    case "pressure":
      return readChPressure(s, test.port);
    case "temperature":
      return readProbe(s, test.probe);
    case "code":
      return displayWords(s);
    case "look":
      return chLook(s, test.item);
  }
}

export const sameChReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(4, size * 0.04);
    case "vdc":
      return Math.max(0.05, size * 0.04);
    case "ohms":
      return Math.max(0.3, size * 0.12);
    case "amps":
      return Math.max(0.5, size * 0.1);
    case "pressure":
      return Math.max(1.5, size * 0.06);
    case "temperature":
      return 2;
    default:
      return 0;
  }
});

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type ChSight = {
  readonly screen: boolean;
  readonly compressor: boolean;
  readonly chwPump: boolean;
  readonly cwPump: boolean;
  readonly towerFan: boolean;
  /** The building is warm: the chilled water is well above its setpoint. */
  readonly warm: boolean;
};
export function chSight(s: ChState): ChSight {
  return {
    screen: s.control,
    compressor: s.compRunning,
    chwPump: readChAmps(s, "chwPump") > 0,
    cwPump: readChAmps(s, "cwPump") > 0,
    towerFan: readChAmps(s, "towerFan") > 0,
    warm: s.lcw > SETPOINT + 5,
  };
}
const chSightKey = (x: ChSight) => `${+x.screen}${+x.compressor}${+x.chwPump}${+x.cwPump}${+x.towerFan}${+x.warm}`;

// ------------------------------------------------------------------ the unit for the engine
export type ChCase = Case<ChFault>;
export const CH_CASES: readonly ChCase[] = CH_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(CH_CASES.map((c) => [c.id, c]));
/** The start sequence alone runs about 7 minutes; the slow trips (head pressure, motor heat) build over the next 15. */
export const RUN_SECONDS = 1500;

/** Wires touching either terminal: lifted for an ohms reading. */
export const chWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(CH_WIRES) as ChWireId[]).filter((w) => CH_WIRES[w].ends.some((n) => nodes.includes(n)));

const CH_DEAD_TESTS: readonly ChTest[] = [
  { tool: "ohms", a: "T1", b: "T2" }, { tool: "ohms", a: "PC1", b: "PC2" }, { tool: "ohms", a: "PD1", b: "PD2" }, { tool: "ohms", a: "TW1", b: "TW2" }, { tool: "ohms", a: "TL1", b: "TL2" },
  { tool: "ohms", a: "OP1", b: "OP2" }, { tool: "ohms", a: "OH1", b: "OH2" }, { tool: "ohms", a: "F1A", b: "F1B" }, { tool: "ohms", a: "LW1", b: "LW2" },
];

export const CH_UNIT: LabUnit<ChState, ChParts, ChControls, ChTest, ChSight, ChFault, ChDiagnosis> = {
  start: (parts, controls) => startCh(parts, controls),
  step: (s, parts, controls, dt) => stepCh(s, parts, controls, dt),
  time: (s) => s.time,
  sight: chSight,
  sightKey: chSightKey,
  mark: (s, age) =>
    [
      age < 60 ? Math.floor(age / 3) : 20 + Math.floor(age / 30), s.phase, s.alarms.join(","), s.alerts.join(","), s.override, s.chwPumpOut, s.cwPumpOut, s.oilPumpOut,
      s.towerLow, s.towerHigh, s.compRunning, s.chwProven, s.cwProven, Math.round(s.lcw), Math.round(s.ecw / 2), Math.round(s.ecdw / 2), Math.round(s.condSatF / 3),
      Math.round(s.evapSatF / 2), Math.round(s.oilDp / 4), Math.round(s.oilF / 5), Math.round(s.motorF / 10), Math.round(s.amps / 10), Math.round(s.vanes / 10),
      JSON.stringify(s.ctl),
    ].join("|"),
  read: takeChReading,
  readKey: () => null,
  same: sameChReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.disconnect, c.run, c.reset, [...c.lifted].sort(), c.wetBulbF, c.load, c.startEcwF, c.startOilF, c.lcwSp, c.test, c.alarmResets]),
  scenarios: (controls) => {
    const on: ChControls = { ...controls, disconnect: true };
    if (controls.disconnect) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: on, seconds: 600, then: controls, more: 30, noteFirst: false }];
  },
  cases: CH_CASES,
  partsFor: (fault) => chPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  // A trip latches until the reset at the controller.
  lockedOut: (s) => s.phase === "tripped",
  deadTests: CH_DEAD_TESTS,
  // Readings that only narrow it to a group of parts: an alarm code, the water temperatures, the refrigerant pressures,
  // the motor's amps. A walkthrough still ends on a reading of the part itself.
  pointsAtGroup: (t) =>
    t.tool === "code" || t.tool === "temperature" || (t.tool === "pressure" && (t.port === "evap" || t.port === "cond")) || (t.tool === "amps" && (t.wire === "motorA" || t.wire === "motorC")),
  // The disconnect open, the controller's run switch off, and the leads lifted off the part for an ohms reading.
  deadControls: (c, t) => ({ ...c, disconnect: false, run: false, lifted: t.tool === "ohms" ? chWiresAt(t.a, t.b) : [] }),
};

export const CH_EVIDENCE = evidenceFor(CH_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): ChTest => ({ tool: "volts", a, b });
export const CH_HINT_TESTS: readonly ChTest[] = [
  { tool: "code", item: "display" },
  V("ML1", "ML2"), V("ML1", "ML3"), V("DL1", "DL2"), V("DL1", "DL3"), V("DL2", "DL3"), V("DL1", "G"), V("X1", "X2"), V("F1B", "X2"),
  V("OCP", "X2"), V("ODP", "X2"), V("OTL", "X2"), V("OTH", "X2"), V("OOP", "X2"), V("OHT", "X2"), V("OH1", "OH2"),
  V("PC1", "PC2"), V("PD1", "PD2"), V("TW1", "TW2"), V("TL1", "TL2"), V("OP1", "OP2"), V("FC1", "FC2"), V("IN1", "INC"), V("FD1", "FD2"), V("IN2", "INC"),
  { tool: "vdc", a: "ETS", b: "ETG" }, { tool: "vdc", a: "ET5", b: "ETG" },
  { tool: "amps", wire: "motorA" }, { tool: "amps", wire: "motorC" }, { tool: "amps", wire: "chwPump" }, { tool: "amps", wire: "cwPump" }, { tool: "amps", wire: "towerFan" },
  { tool: "amps", wire: "oilPump" }, { tool: "amps", wire: "oilHeater" },
  { tool: "pressure", port: "evap" }, { tool: "pressure", port: "cond" }, { tool: "pressure", port: "oil" }, { tool: "pressure", port: "evapWater" }, { tool: "pressure", port: "condWater" },
  { tool: "temperature", probe: "ecw" }, { tool: "temperature", probe: "lcw" }, { tool: "temperature", probe: "ecdw" }, { tool: "temperature", probe: "lcdw" },
  { tool: "temperature", probe: "oilSump" },
  ...(Object.keys(CH_LOOKS) as ChLookId[]).map((item): ChTest => ({ tool: "look", item })),
];

export const chLiveAt = isChLiveAt;
