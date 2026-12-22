/**
 * The walk-in as a lab unit: what a technician can see, look at, read and measure on it, plugged into the shared
 * grading engine. Tools: volts (208 single phase), ohms, capacitance, amps, refrigerant gauges, a thermometer (box air,
 * the coil, both lines, the kitchen), the controller's display, and a look.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { type NodeId, type WiClamp, WI_WIRES, isWiLiveAt, readWiAmps, readWiMicrofarads, readWiOhms, readWiVolts } from "@/shared/lib/hvac-lab/wi/circuit";
import { type WiDiagnosis, type WiFault, WI_FAULTS, wiPartsFor } from "@/shared/lib/hvac-lab/wi/faults";
import {
  type Alarm, type WiControls, type WiGauge, type WiParts, type WiProbe, type WiState, type WiWireId, SETPOINT, readGauge, readProbe, startWi, stepWi,
} from "@/shared/lib/hvac-lab/wi/unit";

// --------------------------------------------------------------- looking at it
export type WiLookId =
  | "breakerPanel" | "evapCoil" | "defrostProbe" | "drainLine" | "evapFan" | "condFan" | "condCoil" | "door" | "gasket" | "doorFrame"
  | "startCap" | "sightGlass" | "drier" | "contactor" | "probeWire" | "heaters";
type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: WiParts, s: WiState) => boolean };

/**
 * What a careful look shows: only what a person could see with the part in front of them. The engine reads a look as
 * the unit stands when the tech arrives, so a look depends on the parts and the day, never on a later moment.
 */
export const WI_LOOKS: Readonly<Record<WiLookId, Look>> = {
  breakerPanel: { label: "The walk-in's breaker", good: "The breaker is on.", bad: "The breaker's handle sits in the middle: tripped.", isBad: (p) => p.breakerTripped },
  evapCoil: { label: "Evaporator coil (through the fan guard)", good: "A light, even frost.", bad: "The coil is a solid block of ice.", isBad: (_p, s) => s.ice > 0.5 },
  defrostProbe: { label: "Defrost probe on the coil", good: "The probe is clipped tight to the coil.", bad: "The probe hangs loose by its wire, down beside the heaters.", isBad: (p) => p.defrostProbeLoose },
  drainLine: { label: "Drain pan and drain line", good: "The pan is clean and the line drains outside the box.", bad: "The drain line is frozen solid; water spills over the pan's edge and ice builds on the floor below.", isBad: (_p, s) => s.drainIce > 0.6 },
  evapFan: { label: "Evaporator fan", good: "The blade spins and air moves through the coil.", bad: "The blade sits still while the controller calls it; spun by hand it turns, and the motor is cold.", isBad: (p) => p.evapFanDead },
  condFan: { label: "Condenser fan", good: "The blade spins with the compressor.", bad: "The blade sits still with the compressor running; spun by hand it turns, and the motor is cold.", isBad: (p) => p.condFanDead },
  condCoil: { label: "Condenser coil", good: "You can see light through the coil.", bad: "The coil is felted over with kitchen grease and lint.", isBad: (p) => p.condCoil < 0.6 },
  door: { label: "The box's door", good: "The door swings shut and latches.", bad: "A case of product on the floor stops the door an inch short of latching.", isBad: (p) => p.doorAjar },
  gasket: { label: "Door gasket", good: "The gasket is soft and seals all the way round.", bad: "The gasket is torn along the bottom; frost has built up around the tear.", isBad: (p) => p.gasketTorn },
  doorFrame: { label: "Door frame", good: "The frame is dry and slightly warm to the touch.", bad: "Ice runs along the frame and the door sticks; the frame is cold to the touch.", isBad: (p, s) => p.doorHeaterOpen && s.box === "freezer" },
  heaters: { label: "Defrost heater elements (power off)", good: "The three heater elements are whole along their length.", bad: "Two of the three heater elements are burned through, their sheaths split open.", isBad: (p) => p.heatersOpen >= 2 },
  contactor: { label: "Compressor contactor (power off)", good: "The contactor's coil is clean and whole.", bad: "The contactor's coil is scorched brown and cracked across its face.", isBad: (p) => p.contactorCoilOpen },
  probeWire: { label: "Defrost probe's wire", good: "The wire runs clean to the controller.", bad: "The wire is crushed flat where the cover closes on it, the jacket split.", isBad: (p) => p.defrostProbeOpen },
  startCap: { label: "Start capacitor (power off)", good: "The capacitor is whole.", bad: "The capacitor's vent has blown open at the top.", isBad: (p) => p.startCapFailed },
  sightGlass: { label: "Liquid line sight glass", good: "Clear, full of liquid.", bad: "Bubbles stream through the glass.", isBad: (p) => p.charge < 0.9 || p.drierFlow < 0.7 },
  drier: { label: "Filter drier", good: "The same temperature on both ends.", bad: "The outlet end is cold and sweating; the inlet end is warm.", isBad: (p) => p.drierFlow < 0.7 },
};
export const wiLook = (s: WiState, id: WiLookId) => (WI_LOOKS[id].isBad(s.parts, s) ? WI_LOOKS[id].bad : WI_LOOKS[id].good);

// --------------------------------------------------------------- the display
/** [M] What each alarm code means, in the controller manual's words. */
export const ALARM_NAMES: Readonly<Record<Alarm, string>> = {
  E0: "control probe error", E1: "defrost probe error", HI: "high temperature alarm", LO: "low temperature alarm",
  Ed: "defrost ended by timeout", dF: "defrost running",
};
/** [M] The display shows the box temperature (or E0 without a box probe), flashes any alarm codes, and lights icons. */
export function displayWords(s: WiState): string {
  if (!s.line) return "The controller's display is dark.";
  const shown = s.alarms.includes("E0") ? "E0" : `${Math.round(s.boxF)}\u00b0F`;
  const codes = s.alarms.filter((a) => a !== "E0");
  const icons = [s.compOut ? "compressor" : "", s.fanOut ? "fan" : "", s.defrostOut ? "defrost" : ""].filter(Boolean);
  const waiting = !s.compOut && (s.phase === "satisfied" || s.phase === "drip") ? " The compressor icon blinks: waiting." : "";
  return `The display reads ${shown}${codes.length ? `, flashing ${codes.join(" and ")}` : ""}. Lit: ${icons.length ? icons.join(", ") : "nothing"}.${waiting}`;
}

// ------------------------------------------------------------------- readings
export type WiTest =
  | { readonly tool: "volts" | "ohms" | "microfarads"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: WiClamp }
  | { readonly tool: "pressure"; readonly port: WiGauge }
  | { readonly tool: "temperature"; readonly probe: WiProbe }
  | { readonly tool: "code"; readonly item: "display" }
  | { readonly tool: "look"; readonly item: WiLookId };

export function takeWiReading(s: WiState, _parts: WiParts, test: WiTest): Value {
  switch (test.tool) {
    case "volts":
      return readWiVolts(s, test.a, test.b);
    case "ohms":
      return readWiOhms(s, test.a, test.b);
    case "microfarads":
      return readWiMicrofarads(s, test.a, test.b);
    case "amps":
      return readWiAmps(s, test.wire);
    case "pressure":
      return readGauge(s, test.port);
    case "temperature":
      return readProbe(s, test.probe);
    case "code":
      return displayWords(s);
    case "look":
      return wiLook(s, test.item);
  }
}

export const sameWiReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(3, size * 0.04);
    case "ohms":
      return Math.max(0.5, size * 0.12);
    case "microfarads":
      return Math.max(1, size * 0.06);
    case "amps":
      return Math.max(0.3, size * 0.12);
    case "pressure":
      return Math.max(3, size * 0.06);
    case "temperature":
      return 3;
    default:
      return 0;
  }
});

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type WiSight = {
  readonly display: boolean;
  readonly compressor: boolean;
  /** The compressor hums and clicks off on its overload. */
  readonly hum: boolean;
  readonly condFan: boolean;
  readonly evapFan: boolean;
  /** Warm inside: the product is thawing (freezer) or the box is above food-safe 41 F (cooler). */
  readonly warm: boolean;
  readonly waterOnFloor: boolean;
};
export function wiSight(s: WiState): WiSight {
  return {
    display: s.line,
    compressor: s.compRunning,
    hum: s.stalled > 0,
    condFan: s.condFan,
    evapFan: s.evapFans,
    warm: s.boxF > SETPOINT[s.box] + 6,
    waterOnFloor: s.drainIce > 0.6,
  };
}
const wiSightKey = (x: WiSight) => `${+x.display}${+x.compressor}${+x.hum}${+x.condFan}${+x.evapFan}${+x.warm}${+x.waterOnFloor}`;

// ------------------------------------------------------------------ the unit for the engine
export type WiCase = Case<WiFault>;
export const WI_CASES: readonly WiCase[] = WI_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(WI_CASES.map((c) => [c.id, c]));
export const RUN_SECONDS = 1200;

/** Wires touching either terminal: lifted for an ohms reading. */
export const wiWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(WI_WIRES) as WiWireId[]).filter((w) => WI_WIRES[w].ends.some((n) => nodes.includes(n)));

const WI_DEAD_TESTS: readonly WiTest[] = [
  { tool: "ohms", a: "CMC", b: "CMR" }, { tool: "ohms", a: "CMC", b: "CMS" }, { tool: "ohms", a: "OL1", b: "OL2" }, { tool: "ohms", a: "CF1", b: "CF2" },
  { tool: "ohms", a: "EF1", b: "EF2" }, { tool: "ohms", a: "HL1", b: "HL2" }, { tool: "ohms", a: "HB", b: "DN" }, { tool: "ohms", a: "H1A", b: "DN" },
  { tool: "ohms", a: "DR1", b: "DR2" }, { tool: "ohms", a: "DF1", b: "DF2" }, { tool: "ohms", a: "S1", b: "GN" }, { tool: "ohms", a: "S2", b: "GN" },
  { tool: "ohms", a: "CCA", b: "CCB" }, { tool: "ohms", a: "HP1", b: "HP2" }, { tool: "ohms", a: "PB1", b: "GN" },
  { tool: "microfarads", a: "RCA", b: "RCB" }, { tool: "microfarads", a: "SCA", b: "SCB" },
];

export const WI_UNIT: LabUnit<WiState, WiParts, WiControls, WiTest, WiSight, WiFault, WiDiagnosis> = {
  start: (parts, controls) => startWi(parts, controls),
  step: (s, parts, controls, dt) => stepWi(s, parts, controls, dt),
  time: (s) => s.time,
  sight: wiSight,
  sightKey: wiSightKey,
  mark: (s, age) =>
    [
      age < 60 ? Math.floor(age / 3) : 20 + Math.floor(age / 30), s.phase, s.alarms.join(","), s.compOut, s.fanOut, s.defrostOut, s.compClosed, s.compRunning,
      s.stalled > 0, s.overload > 0, s.hpsOpen, s.condFan, s.evapFans, s.heaterCount, Math.round(s.boxF / 2), Math.round(s.coilF / 5), Math.round(s.ice * 10),
      s.drainIce > 0.6, Math.round(readGauge(s, "suction") / 3), Math.round(readGauge(s, "discharge") / 15), Math.round(s.superheat / 3), Math.round(s.subcooling / 3),
      JSON.stringify(s.ctl),
    ].join("|"),
  read: takeWiReading,
  readKey: () => null,
  same: sameWiReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.breaker, c.manualDefrost, [...c.lifted].sort(), c.box, c.roomF, c.startBoxF, c.startIce, c.nextDefrostMin, c.startDrainIce]),
  scenarios: (controls) => {
    const running: WiControls = { ...controls, breaker: true };
    if (controls.breaker) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 600, then: controls, more: 30, noteFirst: false }];
  },
  cases: WI_CASES,
  partsFor: (fault) => wiPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  // The compressor's overload resets on its own: waiting is the cure, like a soft lockout.
  lockedOut: (s) => s.overload > 0,
  deadTests: WI_DEAD_TESTS,
  // Readings that only narrow it to a group of parts, never the part: an alarm code (a probe, a defrost), an iced coil
  // (defrost or airflow), the box and coil temperatures, the unit's total amps. A walkthrough still ends on the part.
  pointsAtGroup: (t) =>
    t.tool === "code" || (t.tool === "look" && t.item === "evapCoil") || (t.tool === "temperature" && (t.probe === "boxAir" || t.probe === "coil" || t.probe === "kitchen")) ||
    (t.tool === "amps" && t.wire === "line"),
  // The breaker off, and the wires lifted off the part for an ohms reading.
  deadControls: (c, t) => ({ ...c, breaker: false, manualDefrost: false, lifted: t.tool === "ohms" ? wiWiresAt(t.a, t.b) : [] }),
};

export const WI_EVIDENCE = evidenceFor(WI_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): WiTest => ({ tool: "volts", a, b });
export const WI_HINT_TESTS: readonly WiTest[] = [
  { tool: "code", item: "display" },
  V("PL1", "PL2"), V("BL1", "BL2"), V("TB1", "TB2"), V("K1", "TB2"), V("HP2", "TB2"), V("CCA", "CCB"), V("CT1", "CT2"), V("CMC", "CMR"), V("OL1", "OL2"),
  V("CF1", "CF2"), V("K3", "TB2"), V("EF1", "EF2"), V("K2", "TB2"), V("DH", "DN"), V("HL1", "HL2"), V("HB", "DN"), V("DR1", "DR2"), V("DF1", "DF2"),
  { tool: "amps", wire: "common" }, { tool: "amps", wire: "condFan" }, { tool: "amps", wire: "evapFan" }, { tool: "amps", wire: "heaters" }, { tool: "amps", wire: "line" },
  { tool: "pressure", port: "suction" }, { tool: "pressure", port: "discharge" },
  { tool: "temperature", probe: "boxAir" }, { tool: "temperature", probe: "coil" }, { tool: "temperature", probe: "suctionLine" }, { tool: "temperature", probe: "liquidLine" },
  { tool: "temperature", probe: "kitchen" },
  ...(Object.keys(WI_LOOKS) as WiLookId[]).map((item): WiTest => ({ tool: "look", item })),
];

export const wiLiveAt = isWiLiveAt;
