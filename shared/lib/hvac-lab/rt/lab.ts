/**
 * The rooftop unit as a lab unit: what a technician can see, look at, read and measure on it, plugged into the shared
 * grading engine. Tools: volts (208 three-phase and 24), DC volts (the economizer actuator's 2-10 V), ohms, amps on
 * every compressor lead and the fans, refrigerant gauges, a thermometer (lines and air), a manometer (duct static and
 * the drops across the filters and the coil), the controller's display and alarm history, the drive's display, the
 * phase monitor's lights, and a look.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { type NodeId, type RtClamp, RT_WIRES, isRtLiveAt, readRtAmps, readRtDcVolts, readRtOhms, readRtVolts } from "@/shared/lib/hvac-lab/rt/circuit";
import { type RtDiagnosis, type RtFault, RT_FAULTS, rtPartsFor } from "@/shared/lib/hvac-lab/rt/faults";
import {
  type Diag, type RtControls, type RtGauge, type RtParts, type RtPort, type RtProbe, type RtState, type RtWireId, LEAK_ALARM, readGauge, readProbe, readStatic, startRt, stepRt,
} from "@/shared/lib/hvac-lab/rt/unit";

// --------------------------------------------------------------- looking at it
export type RtLookId =
  | "belt" | "fireDamper" | "staticTube" | "outdoorDamper" | "filters" | "evapCoil" | "condCoil" | "fan1" | "harness"
  | "drainTrap" | "coilHeaders" | "comp1Box" | "comp2Box" | "comp3Box" | "contactor1" | "contactor2" | "contactor3";
type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: RtParts, s: RtState) => boolean };

/** What a careful look shows: only what a person could see with the part in front of them. */
export const RT_LOOKS: Readonly<Record<RtLookId, Look>> = {
  belt: { label: "Supply fan belt", good: "The belt is on both sheaves and tight.", bad: "The belt is in pieces on the fan section's floor.", isBad: (p) => p.beltBroken },
  fireDamper: { label: "Fire damper in the main duct (through its access door)", good: "The blades are folded up out of the airstream.", bad: "The curtain has dropped shut: its fusible link let go.", isBad: (p) => p.fireDamperClosed },
  staticTube: { label: "Duct static sensor's tubing", good: "The tube runs clean from the duct to the sensor.", bad: "The tube is kinked flat where it was pushed behind the panel.", isBad: (p) => p.staticTubeKinked },
  outdoorDamper: { label: "Outdoor air damper blades", good: "The blades match the command.", bad: "The blades sit at the minimum opening, whatever the command.", isBad: (p) => p.actuatorFailed },
  filters: { label: "Filters", good: "The filters are clean.", bad: "The filters are gray and bowed in with dust.", isBad: (p) => p.filters < 0.5 },
  evapCoil: { label: "Evaporator coil's entering face", good: "The fins are clean.", bad: "The fins are matted with dirt and lint behind the filters.", isBad: (p) => p.evapCoil < 0.6 },
  condCoil: { label: "Condenser coil", good: "You can see light through the coil.", bad: "The coil is packed with cottonwood and dirt.", isBad: (p) => p.condCoil < 0.6 },
  fan1: { label: "Condenser fan 1", good: "The blade spins freely and the motor is cool.", bad: "The blade sits still with its contactor closed; spun by hand it turns, and the motor is cold.", isBad: (p, s) => p.fan1Dead && s.fanOut[0] },
  harness: { label: "Economizer harness where it passes the damper", good: "The harness is whole and tied off.", bad: "The jacket is rubbed through on the damper's edge; copper shows.", isBad: (p) => p.lowShorted },
  drainTrap: { label: "Condensate drain and trap", good: "Water runs out of the trap.", bad: "The trap is plugged with algae and the pan is full.", isBad: (p) => p.drainPlugged },
  coilHeaders: { label: "Evaporator coil headers and joints", good: "Clean, dry joints.", bad: "An oily, dusty spot on a header joint.", isBad: (p) => p.leaking },
  comp1Box: { label: "Compressor 1's terminal box (power off)", good: "The leads and terminals are tight and clean.", bad: "", isBad: () => false },
  comp2Box: { label: "Compressor 2's terminal box (power off)", good: "The leads and terminals are tight and clean.", bad: "", isBad: () => false },
  comp3Box: { label: "Compressor 3's terminal box (power off)", good: "The leads and terminals are tight and clean.", bad: "The T1 lead is burned through at its terminal.", isBad: (p) => p.openWires.includes("comp3T1") },
  contactor1: { label: "Compressor 1's contactor (power off)", good: "The contactor's plunger springs back out.", bad: "The plunger stays in: the contacts are welded shut.", isBad: (p) => p.welded === 1 },
  contactor2: { label: "Compressor 2's contactor (power off)", good: "The contactor's plunger springs back out.", bad: "The plunger stays in: the contacts are welded shut.", isBad: (p) => p.welded === 2 },
  contactor3: { label: "Compressor 3's contactor (power off)", good: "The contactor's plunger springs back out.", bad: "The plunger stays in: the contacts are welded shut.", isBad: (p) => p.welded === 3 },
};
export const rtLook = (s: RtState, id: RtLookId) => (RT_LOOKS[id].isBad(s.parts, s) ? RT_LOOKS[id].bad : RT_LOOKS[id].good);

// --------------------------------------------------------------- the displays
/** [M] The controller's diagnostic names (the manufacturer's diagnostic table, without the "Diagnostic:" prefix). */
export const DIAG_NAMES: Readonly<Record<Diag, string>> = {
  phase: "Phase Monitor Status", estop: "Emergency Stop", fanFailure: "Supply Fan Failure", brokenBelt: "VFD Supply Fan Broken Belt-1",
  vfdGround: "VFD Supply Fan Ground Fault-1", ductTrip: "Duct Static Pressure Limit Trip", ductLockout: "Duct Static Pressure Limit Lockout",
  oat: "Outdoor Air Temperature sensor alarm", dat: "Discharge Air Temperature sensor alarm",
  proving1Trip: "Comp 1 Proving Trip", proving2Trip: "Comp 2 Proving Trip", proving3Trip: "Comp 3 Proving Trip",
  proving1Lockout: "Compressor 1 Proving Lockout", proving2Lockout: "Compressor 2 Proving Lockout", proving3Lockout: "Compressor 3 Proving Lockout",
  contactor1: "Compressor 1 Contactor Failure", contactor2: "Compressor 2 Contactor Failure", contactor3: "Compressor 3 Contactor Failure",
  lpcTrip: "Circuit 1 LPC Trip", lpcLockout: "Circuit 1 LPC Lockout", frostat: "FroStat Trip", condensate: "High Condensate Level Detected",
  leak: "Refrigerant Concentration Sensor A", leakSensor: "Refrigerant Leak Sensor Failure Sensor A",
};
export function modeWords(s: RtState): string {
  const comps = Object.values(s.running).some(Boolean);
  if (s.phase === "stopped" && !s.ctl.occupied) return "Unoccupied: off";
  if (s.phase === "stopped") return "Stopped";
  if (!s.fanRunning) return "Supply fan starting";
  if (s.econ && comps) return "Economizing, with compressors";
  if (s.econ) return "Economizing";
  return comps ? "Cooling" : "Fan only, no cooling";
}
export function displayWords(s: RtState): string {
  if (!s.control) return "The controller's display is dark.";
  if (s.phase === "booting") return "The controller is starting up.";
  const active = s.diags.map((d) => DIAG_NAMES[d]);
  return `${modeWords(s)}. Active alarms: ${active.length ? active.join("; ") : "none"}.`;
}
export function historyWords(s: RtState): string {
  if (!s.control) return "The controller's display is dark.";
  const seen = s.history.map((d) => DIAG_NAMES[d]);
  if (!seen.length) return "Alarm history since power-up: none.";
  // Repeated trips are counted, newest last.
  const counts = new Map<string, number>();
  for (const n of seen) counts.set(n, (counts.get(n) ?? 0) + 1);
  return `Alarm history since power-up: ${[...counts].map(([n, k]) => (k > 1 ? `${n} (x${k})` : n)).join("; ")}.`;
}
/** [M] The drive's own display (its alarm numbers are the drive maker's). */
export function driveWords(s: RtState): string {
  if (!s.line) return "The drive's display is dark.";
  if (s.diags.includes("vfdGround")) return "ALARM 14: Earth fault.";
  if (s.parts.beltBroken && s.diags.includes("brokenBelt")) return "ALARM 95: Broken belt.";
  return s.hz > 1 ? `Running, ${Math.round(s.hz)} Hz.` : "Stopped, ready.";
}
export function phaseMonitorWords(s: RtState): string {
  if (!s.line) return "The phase monitor's lights are off.";
  return s.phaseOk ? "The phase monitor's green light is on." : "The phase monitor's red light is on.";
}
export function leakSensorWords(s: RtState): string {
  if (!s.control) return "The controller's display is dark.";
  if (s.parts.leakSensorFailed) return "Leak sensor A: failed, no reading.";
  const lfl = Math.round(s.leakLfl / 5) * 5;
  return `Leak sensor A: ${lfl}% of LFL (alarm at ${LEAK_ALARM}%).`;
}

// ------------------------------------------------------------------- readings
export type RtCodeItem = "display" | "history" | "drive" | "phaseMonitor" | "leakSensor" | "static";
export type RtTest =
  | { readonly tool: "volts" | "ohms" | "dcVolts"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: RtClamp }
  | { readonly tool: "pressure"; readonly port: RtGauge }
  | { readonly tool: "temperature"; readonly probe: RtProbe }
  | { readonly tool: "static"; readonly port: RtPort }
  | { readonly tool: "code"; readonly item: RtCodeItem }
  | { readonly tool: "look"; readonly item: RtLookId };

export function takeRtReading(s: RtState, _parts: RtParts, test: RtTest): Value {
  switch (test.tool) {
    case "volts":
      return readRtVolts(s, test.a, test.b);
    case "dcVolts":
      return readRtDcVolts(s, test.a, test.b);
    case "ohms":
      return readRtOhms(s, test.a, test.b);
    case "amps":
      return readRtAmps(s, test.wire);
    case "pressure":
      return readGauge(s, test.port);
    case "temperature":
      return readProbe(s, test.probe);
    case "static":
      return readStatic(s, test.port);
    case "code":
      switch (test.item) {
        case "display":
          return displayWords(s);
        case "history":
          return historyWords(s);
        case "drive":
          return driveWords(s);
        case "phaseMonitor":
          return phaseMonitorWords(s);
        case "leakSensor":
          return leakSensorWords(s);
        case "static":
          return s.control ? `Duct static (controller): ${s.sensedStatic.toFixed(1)} in. w.c.` : "The controller's display is dark.";
      }
      break;
    case "look":
      return rtLook(s, test.item);
  }
  return "";
}

export const sameRtReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(2, size * 0.04);
    case "dcVolts":
      return 0.3;
    case "ohms":
      return Math.max(0.1, size * 0.12);
    case "amps":
      return Math.max(0.5, size * 0.12);
    case "pressure":
      return Math.max(5, size * 0.04);
    case "temperature":
      return 3;
    case "static":
      return 0.15;
    default:
      return 0;
  }
});

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type RtSight = {
  readonly display: boolean;
  readonly supplyFan: boolean;
  /** How many compressors are running (you hear them from the roof). */
  readonly compressors: number;
  readonly condFans: number;
  readonly hum: boolean;
  readonly coolAir: boolean;
  /** The diffusers and boxes roar: far too much static. */
  readonly roar: boolean;
  readonly damperOpen: boolean;
};
export function rtSight(s: RtState): RtSight {
  const compressors = Object.values(s.running).filter(Boolean).length;
  return {
    display: s.control,
    supplyFan: s.fanRunning,
    compressors,
    condFans: s.fans.filter(Boolean).length,
    hum: Object.values(s.stalled).some((x) => x > 0.3),
    coolAir: s.fanRunning && s.air > 0.4 && s.dischargeAir < s.insideF - 12,
    roar: s.fanRunning && s.ductStatic > 2.4,
    damperOpen: s.damper > 0.5,
  };
}
const rtSightKey = (x: RtSight) => `${+x.display}${+x.supplyFan}${x.compressors}${x.condFans}${+x.hum}${+x.coolAir}${+x.roar}${+x.damperOpen}`;

// ------------------------------------------------------------------ the unit for the engine
export type RtCase = Case<RtFault>;
export const RT_CASES: readonly RtCase[] = RT_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(RT_CASES.map((c) => [c.id, c]));
/** A rooftop takes its time: start-up, stages every four minutes, trips that wait 3 to 15 minutes. */
export const RUN_SECONDS = 1200;

/** Wires touching either terminal: lifted for an ohms reading. */
export const rtWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(RT_WIRES) as RtWireId[]).filter((w) => RT_WIRES[w].ends.some((n) => nodes.includes(n)));

const RT_DEAD_TESTS: readonly RtTest[] = [
  { tool: "ohms", a: "HP1", b: "XC" }, { tool: "ohms", a: "HP2", b: "XC" }, { tool: "ohms", a: "HP3", b: "XC" },
  { tool: "ohms", a: "OUT1", b: "HP1" }, { tool: "ohms", a: "OUT2", b: "HP2" }, { tool: "ohms", a: "OUT3", b: "HP3" },
  { tool: "ohms", a: "K1T1", b: "K1T2" }, { tool: "ohms", a: "K2T1", b: "K2T2" }, { tool: "ohms", a: "K3T1", b: "K3T2" }, { tool: "ohms", a: "C3T1", b: "K3T1" },
  { tool: "ohms", a: "C3L1", b: "C3T1" }, { tool: "ohms", a: "F1T1", b: "F1T2" }, { tool: "ohms", a: "MU", b: "GND" }, { tool: "ohms", a: "MV", b: "GND" }, { tool: "ohms", a: "MU", b: "MV" },
  { tool: "ohms", a: "OA1", b: "OA2" }, { tool: "ohms", a: "DA1", b: "DA2" }, { tool: "ohms", a: "A24", b: "GND" }, { tool: "ohms", a: "XR", b: "XC" },
];

export const RT_UNIT: LabUnit<RtState, RtParts, RtControls, RtTest, RtSight, RtFault, RtDiagnosis> = {
  start: (parts, controls) => startRt(parts, controls),
  step: (s, parts, controls, dt) => stepRt(s, parts, controls, dt),
  time: (s) => s.time,
  sight: rtSight,
  sightKey: rtSightKey,
  mark: (s, age) =>
    [
      age < 60 ? Math.floor(age / 3) : 20 + Math.floor(age / 30), s.phase, s.diags.join(","), s.history.length, s.stage, s.fanRunning, Math.round(s.hz / 3),
      Math.round(s.sensedStatic * 5), Math.round(s.air * 10), Math.round(s.damper * 10), JSON.stringify(s.outputs), JSON.stringify(s.contact), JSON.stringify(s.running),
      Object.values(s.stalled).some((x) => x > 0), s.fanOut.join(""), s.fans.join(""), Math.round(readGauge(s, "suction") / 8), Math.round(readGauge(s, "discharge") / 15),
      Math.round(s.superheat / 3), Math.round(s.subcooling / 3), Math.round(s.dischargeAir / 3), s.panLevel >= 1, Math.round(s.leakLfl / 5), s.xfmrTripped, JSON.stringify(s.ctl),
    ].join("|"),
  read: takeRtReading,
  readKey: () => null,
  same: sameRtReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.disconnect, c.xfmrBreaker, c.occupied, [...c.lifted].sort(), c.outdoorF, c.insideF]),
  scenarios: (controls) => {
    const running: RtControls = { ...controls, disconnect: true, xfmrBreaker: true, occupied: true };
    const on = controls.disconnect && controls.xfmrBreaker;
    if (on && controls.occupied) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (on) return [{ first: controls, seconds: 90, noteFirst: true }, { first: running, seconds: 600, then: controls, more: 200, noteFirst: false }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 600, then: controls, more: 30, noteFirst: false }];
  },
  cases: RT_CASES,
  partsFor: (fault) => rtPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  lockedOut: (s) => s.diags.some((d) => /Lockout|contactor|fanFailure|brokenBelt|condensate/.test(d)) || s.xfmrTripped || Object.values(s.overload).some((x) => x > 0),
  deadTests: RT_DEAD_TESTS,
  // The controller's display names a part only by the input it watches: a walkthrough still ends on the part itself.
  pointsAtGroup: (t) => t.tool === "code",
  // The disconnect pulled and the wires lifted off the part for an ohms reading.
  deadControls: (c, t) => ({ ...c, disconnect: false, lifted: t.tool === "ohms" ? rtWiresAt(t.a, t.b) : [] }),
};

export const RT_EVIDENCE = evidenceFor(RT_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): RtTest => ({ tool: "volts", a, b });
export const RT_HINT_TESTS: readonly RtTest[] = [
  { tool: "code", item: "display" }, { tool: "code", item: "history" }, { tool: "code", item: "drive" }, { tool: "code", item: "phaseMonitor" },
  { tool: "code", item: "leakSensor" }, { tool: "code", item: "static" },
  V("DL1", "DL2"), V("DL2", "DL3"), V("DL1", "DL3"), V("DT1", "DT2"), V("DL3", "GND"), V("XP1", "XP2"), V("XR", "XC"), V("XB", "XC"), V("ES1", "ES2"), V("ES2", "XC"),
  V("OUT1", "XC"), V("OUT2", "XC"), V("OUT3", "XC"), V("HP1", "XC"), V("HP2", "XC"), V("HP3", "XC"), V("OUT1", "HP1"), V("OUT2", "HP2"),
  V("C1T1", "C1T2"), V("C2T1", "C2T2"), V("C3T1", "C3T2"), V("C3L1", "C3T1"), V("K3T1", "K3T2"), V("K3T2", "K3T3"), V("F1T1", "F1T2"), V("VU", "VV"), V("CS1", "CS2"), V("A24", "ACOM"),
  { tool: "dcVolts", a: "AY", b: "ACOM" }, { tool: "dcVolts", a: "AU", b: "ACOM" },
  { tool: "amps", wire: "c1T1" }, { tool: "amps", wire: "c2T1" }, { tool: "amps", wire: "c3T1" }, { tool: "amps", wire: "c3T2" }, { tool: "amps", wire: "fan1" }, { tool: "amps", wire: "motor" },
  { tool: "pressure", port: "suction" }, { tool: "pressure", port: "discharge" },
  { tool: "temperature", probe: "suctionLine" }, { tool: "temperature", probe: "liquidLine" }, { tool: "temperature", probe: "drierOut" }, { tool: "temperature", probe: "dischargeAir" },
  { tool: "temperature", probe: "mixedAir" }, { tool: "temperature", probe: "outdoorAir" },
  { tool: "static", port: "duct" }, { tool: "static", port: "acrossFilters" }, { tool: "static", port: "acrossCoil" },
  ...(Object.keys(RT_LOOKS) as RtLookId[]).map((item): RtTest => ({ tool: "look", item })),
];

export const rtLiveAt = isRtLiveAt;
