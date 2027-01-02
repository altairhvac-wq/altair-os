/**
 * The air handler as a lab unit: what a technician can see, look at, read and measure on it, plugged into the shared
 * grading engine. Tools: AC volts (480 V three phase, the drive's output, the 24 V AC control circuit), DC volts (the
 * drive's 24 V terminals and safety string, the controller's 2-10 V signals and the actuators' feedback, the static
 * transducer), ohms (the motor, the transformer, the safeties' contacts, the thermistors), amps (the fan motor), a
 * manometer (across the filters, at the static tap, across the fan), a thermometer (the air at each stage and the water
 * in and out of both coils), the controller's screen, the drive's keypad, and a look.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { type AhClamp, type NodeId, AH_WIRES, isAhLiveAt, readAhAmps, readAhDcVolts, readAhOhms, readAhVolts } from "@/shared/lib/hvac-lab/ah/circuit";
import { type AhDiagnosis, type AhFault, AH_FAULTS, ahPartsFor } from "@/shared/lib/hvac-lab/ah/faults";
import {
  type AhControls, type AhParts, type AhPort, type AhProbe, type AhState, type AhWireId, CODE_TEXT, DRIVE_FAULT_TEXT, ahSetpoints, readPort, readProbe,
  sensed, startAh, stepAh,
} from "@/shared/lib/hvac-lab/ah/unit";

// --------------------------------------------------------------- looking at it
export type AhLookId =
  | "transformer" | "driveMode" | "fuses" | "speedCable" | "smoke" | "freezestat" | "belts" | "beltTension" | "motor" | "filters" | "proofTube" | "staticTube" | "transducer"
  | "chwActuator" | "chwValve" | "hwActuator" | "hwValve" | "chwSupply" | "strainer" | "damperActuator" | "linkage" | "satSensor" | "matSensor" | "oatSensor";
type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: AhParts) => boolean };

/**
 * What a careful look shows: only what a person could see, hear or feel with the part in front of them. The engine reads
 * a look as the unit stands when the tech arrives, so a look depends on the parts, never on a later moment.
 */
export const AH_LOOKS: Readonly<Record<AhLookId, Look>> = {
  transformer: { label: "Control transformer", good: "Its breaker's reset button sits in.", bad: "Its breaker's reset button has popped out. Following its 24 V leads: one actuator's lead is chafed through where it rubs a duct flange.", isBad: (p) => p.ctrlBreaker },
  driveMode: { label: "The drive's keypad mode", good: "The keypad's status line says Auto (remote control).", bad: "The keypad's status line says Off, in Local: someone stopped it at the keypad.", isBad: (p) => p.driveOff },
  fuses: { label: "The disconnect's fuses", good: "All three fuses check good on a continuity test, out of their clips.", bad: "The L3 fuse is open on a continuity test.", isBad: (p) => p.phaseLost },
  speedCable: { label: "The speed signal cable", good: "The cable runs clean from the controller to the drive.", bad: "Where the cable crosses the drive's door hinge, it is pinched and cut through.", isBad: (p) => p.openWires.includes("speedLead") },
  smoke: { label: "Duct smoke detector", good: "Its power light blinks green; the sampling tubes are clear.", bad: "Its alarm light is latched on red; inside the cover the chamber is furred with dust.", isBad: (p) => p.smoke },
  freezestat: { label: "Freezestat", good: "Its capillary runs whole across the coil face; its reset button stays in.", bad: "Its capillary is kinked and cracked where it crosses the coil frame; its reset button won't stay in.", isBad: (p) => p.freezestatFailed },
  belts: { label: "Fan belts (guard off, locked out)", good: "Both belts are on their sheaves, whole, with no cracks, glazing or frayed edges, and the sheaves line up.", bad: "Both belts lie torn in the bottom of the fan section; the sheaves are bare.", isBad: (p) => p.beltBroken },
  beltTension: { label: "Belt tension (locked out, pressed at mid-span)", good: "Pressed at the middle of the span, each belt gives about 1/2 in and springs back: about 1/64 in per inch of span, as it should.", bad: "There is nothing to press: the belts are off the sheaves, torn.", isBad: (p) => p.beltBroken },
  motor: { label: "Fan motor (listen, feel)", good: "Running, it hums evenly with no growl from its bearings; its frame is warm, not too hot to touch; no burnt smell.", bad: "Running, it spins freely with almost no load: no belt turning the fan. Its frame is barely warm.", isBad: (p) => p.beltBroken },
  filters: { label: "Filters", good: "The filters are light grey, flat in their rack.", bad: "The filters are black with dirt and bowed in toward the fan.", isBad: (p) => p.filters < 0.7 },
  proofTube: { label: "Fan-proving switch", good: "Both its tubes are on their fittings.", bad: "Its low-side tube hangs loose beside its fitting.", isBad: (p) => p.proofTubeOff },
  staticTube: { label: "Static tube (duct tap to the transducer)", good: "The tube runs from the duct tap to the transducer's high port, tight at both ends.", bad: "The tube has slipped off the transducer's high port.", isBad: (p) => p.staticTubeOff },
  transducer: { label: "Static transducer's display", good: "Its display follows a gentle puff on its port and settles back.", bad: "Its display sits at 5.00 in. whatever happens at its port.", isBad: (p) => p.staticPegged },
  chwActuator: { label: "Chilled water valve actuator", good: "Commanded, its motor hums and its pointer moves.", bad: "Commanded, its motor is silent and its pointer sits at 0.", isBad: (p) => p.chwActuatorDead },
  chwValve: { label: "Chilled water valve (listen, closed)", good: "With its stem at closed, the valve is silent.", bad: "With its stem at closed, you hear water hissing through the valve.", isBad: (p) => p.chwLeak > 0.05 },
  hwActuator: { label: "Hot water valve actuator", good: "Commanded, its motor hums and its pointer moves.", bad: "Commanded, its motor is silent and its pointer sits at 0.", isBad: (p) => p.hwActuatorDead },
  hwValve: { label: "Hot water valve (feel, closed)", good: "With its stem at closed, the pipe past the valve is no warmer than the room.", bad: "With its stem at closed, the pipe past the valve is too hot to hold.", isBad: (p) => p.hwLeak > 0.05 },
  chwSupply: { label: "Chilled water supply pipe", good: "Cold to the touch and sweating.", bad: "Only cool to the touch, barely sweating.", isBad: (p) => p.chwSupplyF > 50 },
  strainer: { label: "Chilled water strainer (blowdown)", good: "Its blowdown runs strong and clean.", bad: "Its blowdown barely trickles; the basket, pulled, is packed with scale.", isBad: (p) => p.strainer < 0.7 },
  damperActuator: { label: "Outdoor air damper actuator", good: "Commanded, its motor hums and its pointer moves.", bad: "Commanded, its motor is silent; its spring holds the pointer at 0.", isBad: (p) => p.damperActuatorDead },
  linkage: { label: "Outdoor air damper linkage", good: "The crank is tight on the blade shaft; actuator and blades move together.", bad: "The crank's set screw is loose: the actuator turns, the blade shaft doesn't, and the blades hang wide open.", isBad: (p) => p.oaLinkageSlipped },
  satSensor: { label: "Supply air sensor", good: "The probe and its leads are whole.", bad: "Inside the probe's head, one lead has broken off its terminal.", isBad: (p) => p.satOpen },
  matSensor: { label: "Mixed air sensor", good: "Its box is dry and sealed.", bad: "Its box is half full of water; the gasket has rotted.", isBad: (p) => Number.isFinite(p.matLeakOhms) },
  oatSensor: { label: "Outdoor air sensor", good: "Its splice is clean and dry.", bad: "The splice in its box is green with corrosion.", isBad: (p) => p.oatSeriesOhms > 0 },
};
export const ahLook = (s: AhState, id: AhLookId) => (AH_LOOKS[id].isBad(s.parts) ? AH_LOOKS[id].bad : AH_LOOKS[id].good);

// --------------------------------------------------------------- the controller's screen and the drive's keypad
const f0 = (x: number) => `${Math.round(x)}\u00b0F`;
/** What the controller shows: its own sensors' readings (a bad sensor shows its bad number), its outputs, its alarms. */
export function displayWords(s: AhState): string {
  if (!s.control) return "The controller's screen is dark.";
  const r = sensed(s, s.ctl.oatF ?? 92);
  const staticSensed = s.parts.staticPegged ? 5 : s.parts.staticTubeOff ? 0 : s.static;
  const fan = !s.fanCmd ? "Supply fan OFF" : s.proven ? `Supply fan ON, proven, speed ${Math.round(s.speedCmd)}%` : `Supply fan commanded ON, not proven, speed ${Math.round(s.speedCmd)}%`;
  const mode = s.ctl.run ? "Occupied" : "Unoccupied";
  const temps = `Supply air ${f0(r.sat)} (setpoint ${ahSetpoints(s.ctl).sat}\u00b0F). Mixed air ${f0(r.mat)}, return ${f0(s.rat)}, outdoor ${f0(r.oat)}.`;
  const press = `Duct static ${staticSensed.toFixed(2)} in. (setpoint ${ahSetpoints(s.ctl).static.toFixed(2)}).`;
  const outs = `Outdoor air damper ${Math.round(s.oaCmd)}%, cooling valve ${Math.round(s.chwCmd)}%, heating valve ${Math.round(s.hwCmd)}%.`;
  const alarms = s.alarms.length ? ` Alarm: ${s.alarms.map((a) => CODE_TEXT[a]).join("; ")}.` : "";
  const alerts = s.alerts.length ? ` Alert: ${s.alerts.map((a) => CODE_TEXT[a]).join("; ")}.` : "";
  return `The screen reads: ${mode}. ${fan}. ${temps} ${press} ${outs}${alarms}${alerts}`;
}
/** [ABB] The drive's keypad: a fault, Off, a start interlock warning, or its frequency and current. */
export function keypadWords(s: AhState): string {
  if (!s.line) return "The drive's keypad is dark.";
  if (s.driveFault !== "") return `The keypad reads: ${DRIVE_FAULT_TEXT[s.driveFault]}.`;
  if (s.parts.driveOff) return "The keypad reads: Off (Local). 0.0 Hz, 0.0 A.";
  if (s.fanCmd && !s.interlock) return "The keypad reads: Auto. Warning: start interlock 1 (DI4) open. 0.0 Hz, 0.0 A.";
  if (!s.driveRun) return "The keypad reads: Auto. Stopped. 0.0 Hz, 0.0 A.";
  return `The keypad reads: Auto. Running, ${s.hz.toFixed(1)} Hz, ${s.amps.toFixed(1)} A.`;
}

// ------------------------------------------------------------------- readings
export type AhTest =
  | { readonly tool: "volts" | "vdc" | "ohms"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: AhClamp }
  | { readonly tool: "pressure"; readonly port: AhPort }
  | { readonly tool: "temperature"; readonly probe: AhProbe }
  | { readonly tool: "code"; readonly item: "display" | "keypad" }
  | { readonly tool: "look"; readonly item: AhLookId };

export function takeAhReading(s: AhState, _parts: AhParts, test: AhTest): Value {
  switch (test.tool) {
    case "volts":
      return readAhVolts(s, test.a, test.b);
    case "vdc":
      return readAhDcVolts(s, test.a, test.b);
    case "ohms":
      return readAhOhms(s, test.a, test.b);
    case "amps":
      return readAhAmps(s, test.wire);
    case "pressure":
      return readPort(s, test.port);
    case "temperature":
      return readProbe(s, test.probe);
    case "code":
      return test.item === "keypad" ? keypadWords(s) : displayWords(s);
    case "look":
      return ahLook(s, test.item);
  }
}

const sameMeter = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(2, size * 0.04);
    case "vdc":
      return Math.max(0.15, size * 0.04);
    case "ohms":
      return Math.max(0.3, size * 0.08);
    case "amps":
      return Math.max(0.5, size * 0.1);
    case "pressure":
      return Math.max(0.08, size * 0.08);
    case "temperature":
      return 2;
    default:
      return 0;
  }
});
/**
 * A screen is read the way a person reads it: the same words and alarms, and each number within a few degrees, a
 * tenth of an inch or a few percent, is the same screen. Otherwise every screen would tell two problems apart by a
 * degree the tech couldn't care about.
 */
function sameScreen(a: string, b: string): boolean {
  const num = /-?\d+(?:\.\d+)?/g;
  if (a.replace(num, "#") !== b.replace(num, "#")) return false;
  const x = (a.match(num) ?? []).map(Number);
  const y = (b.match(num) ?? []).map(Number);
  return x.every((v, i) => Math.abs(v - y[i]) <= Math.max(3, Math.abs(v) * 0.1) || (Math.abs(v) < 6 && Math.abs(v - y[i]) <= 0.3));
}
export const sameAhReading = (test: AhTest, a: Value, b: Value): boolean =>
  test.tool === "code" && typeof a === "string" && typeof b === "string" ? sameScreen(a, b) : sameMeter(test, a, b);

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type AhSight = {
  readonly screen: boolean;
  readonly keypad: boolean;
  /** The motor is turning (you can hear it). */
  readonly motor: boolean;
  /** Air is moving at the vents. */
  readonly air: boolean;
  /** The air at the vents is warm, or cold, for supply air. */
  readonly warm: boolean;
  readonly cold: boolean;
  /** The vents roar. */
  readonly roar: boolean;
};
export function ahSight(s: AhState): AhSight {
  const air = s.q > 0.2;
  return {
    screen: s.control,
    keypad: s.line,
    motor: s.driveRun,
    air,
    warm: air && s.sat > ahSetpoints(s.ctl).sat + 5,
    cold: air && s.sat < ahSetpoints(s.ctl).sat - 5,
    roar: air && s.static > ahSetpoints(s.ctl).static + 0.6,
  };
}
const ahSightKey = (x: AhSight) => `${+x.screen}${+x.keypad}${+x.motor}${+x.air}${+x.warm}${+x.cold}${+x.roar}`;

// ------------------------------------------------------------------ the unit for the engine
export type AhCase = Case<AhFault>;
export const AH_CASES: readonly AhCase[] = AH_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(AH_CASES.map((c) => [c.id, c]));
/** The fan proves in seconds; the coils and the rooms take 10 to 20 minutes to show what they'll do. */
export const RUN_SECONDS = 1200;

/** Wires touching either terminal: lifted for an ohms reading. */
export const ahWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(AH_WIRES) as AhWireId[]).filter((w) => AH_WIRES[w].ends.some((n) => nodes.includes(n)));

const AH_DEAD_TESTS: readonly AhTest[] = [
  { tool: "ohms", a: "T1", b: "T2" }, { tool: "ohms", a: "X1", b: "X2" }, { tool: "ohms", a: "H1", b: "H2" }, { tool: "ohms", a: "FZ1", b: "FZ2" },
  { tool: "ohms", a: "SD1", b: "SD2" }, { tool: "ohms", a: "SA", b: "AC" }, { tool: "ohms", a: "MA", b: "AC" }, { tool: "ohms", a: "OA", b: "AC" },
];

export const AH_UNIT: LabUnit<AhState, AhParts, AhControls, AhTest, AhSight, AhFault, AhDiagnosis> = {
  start: (parts, controls) => startAh(parts, controls),
  step: (s, parts, controls, dt) => stepAh(s, parts, controls, dt),
  time: (s) => s.time,
  sight: ahSight,
  sightKey: ahSightKey,
  mark: (s, age) =>
    [
      age < 60 ? Math.floor(age / 3) : 20 + Math.floor(age / 30), s.phase, s.alarms.join(","), s.alerts.join(","), s.driveFault, s.fanCmd, s.proven, s.interlock,
      Math.round(s.hz / 5), Math.round(s.static * 4), Math.round(s.sat / 2), Math.round(s.mat / 3), Math.round(s.pht / 3), Math.round(s.zone),
      Math.round(s.oaPos / 10), Math.round(s.chwPos / 10), Math.round(s.hwPos / 10), s.freezeTripped, JSON.stringify(s.ctl),
    ].join("|"),
  read: takeAhReading,
  readKey: () => null,
  same: sameAhReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.disconnect, c.run, c.reset, [...c.lifted].sort(), c.oatF, c.load, c.startZoneF, c.overrides ?? null, c.overrideUntil ?? null, c.alarmResets ?? 0, c.satSp ?? null, c.staticSp ?? null, c.minOa ?? null]),
  scenarios: (controls) => {
    const on: AhControls = { ...controls, disconnect: true };
    if (controls.disconnect) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: on, seconds: 600, then: controls, more: 30, noteFirst: false }];
  },
  cases: AH_CASES,
  partsFor: (fault) => ahPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  // A fan alarm, the drive's fault or the freezestat latches until the reset.
  lockedOut: (s) => s.phase === "tripped",
  deadTests: AH_DEAD_TESTS,
  // Readings that only narrow it to a group of parts: the screen, the keypad, the air and water temperatures, the
  // static and the fan's amps. A walkthrough still ends on a reading of the part itself.
  pointsAtGroup: (t) => t.tool === "code" || t.tool === "temperature" || (t.tool === "pressure" && t.port !== "filter") || t.tool === "amps",
  // The disconnect open, the unit unoccupied, and the leads lifted off the part for an ohms reading.
  deadControls: (c, t) => ({ ...c, disconnect: false, run: false, lifted: t.tool === "ohms" ? ahWiresAt(t.a, t.b) : [] }),
};

export const AH_EVIDENCE = evidenceFor(AH_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): AhTest => ({ tool: "volts", a, b });
const D = (a: NodeId, b: NodeId): AhTest => ({ tool: "vdc", a, b });
export const AH_HINT_TESTS: readonly AhTest[] = [
  { tool: "code", item: "display" }, { tool: "code", item: "keypad" },
  V("ML1", "ML2"), V("ML1", "ML3"), V("ML2", "ML3"), V("DL1", "DL2"), V("DL1", "DL3"), V("DL2", "DL3"), V("T1", "T2"), V("H1", "H2"), V("X1", "X2"),
  V("BO1", "X2"), V("FP1", "FP2"), V("BI1", "X2"), V("R25", "R26"), V("BI4", "X2"), V("BI3", "X2"),
  D("D24", "DCOM"), D("BOC", "BON"), D("DI1", "DCOM"), D("FZ1", "FZ2"), D("SD1", "SD2"), D("DI4", "DCOM"),
  D("AO1", "AC"), D("AI1", "AGND"), D("AO2", "AC"), D("FB2", "AC"), D("AO3", "AC"), D("FB3", "AC"), D("AO4", "AC"), D("FB4", "AC"), D("SP", "AC"),
  { tool: "amps", wire: "fanMotor" },
  { tool: "pressure", port: "filter" }, { tool: "pressure", port: "static" }, { tool: "pressure", port: "fan" },
  ...(["oat", "mat", "pht", "sat", "rat", "chwIn", "chwOut", "hwIn", "hwOut"] as const).map((probe): AhTest => ({ tool: "temperature", probe })),
  ...(Object.keys(AH_LOOKS) as AhLookId[]).map((item): AhTest => ({ tool: "look", item })),
];

export const ahLiveAt = isAhLiveAt;
