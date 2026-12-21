/**
 * The air conditioner as a lab unit: what a technician can see, look at and measure on it, plugged into the shared
 * grading engine (engine/evidence.ts).
 *
 * Pure module.
 */
import { AC_WIRES, type AcCircuitState, type NodeId, isAcLiveAt, readAcAmps, readAcOhms, readAcVolts, readMicrofarads } from "@/shared/lib/hvac-lab/ac/circuit";
import { type AcDiagnosis, type AcFault, AC_FAULTS, acPartsFor } from "@/shared/lib/hvac-lab/ac/faults";
import { type AcControls, type AcGauge, type AcParts, type AcProbe, type AcState, readGauge, readProbe, startAc, stepAc } from "@/shared/lib/hvac-lab/ac/unit";
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";

// --------------------------------------------------------------- looking at it
export type AcLookId =
  | "breaker" | "condenserCoil" | "capacitor" | "contacts" | "compTerminal" | "fanWire" | "fanBlade" | "compShell"
  | "drainPan" | "filter" | "txvBulb" | "yWire";

type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: AcParts) => boolean };

/** What a careful look shows: only what a person could see or feel with the part in front of them, power off. */
export const AC_LOOKS: Readonly<Record<AcLookId, Look>> = {
  breaker: { label: "Breaker in the panel", good: "The handle is fully on.", bad: "The handle is in the middle: it's tripped.", isBad: (p) => p.breakerTripped },
  condenserCoil: { label: "Condenser coil", good: "You can see light through the fins.", bad: "The fins are matted with dirt and cottonwood.", isBad: (p) => p.condenserClean < 0.7 },
  capacitor: { label: "Capacitor", good: "The top is flat and dry.", bad: "The top is domed and there's oil on the can.", isBad: (p) => p.capBulged },
  contacts: { label: "Contactor contacts", good: "The contacts are clean and bright.", bad: "The contacts are pitted and burned black.", isBad: (p) => p.contactOhms > 1 },
  compTerminal: { label: "Compressor terminals", good: "All three wires are tight on their pins.", bad: "The wire on C is burned and hanging off the pin.", isBad: (p) => p.openWires.includes("compC") },
  fanWire: { label: "Fan wires at the contactor", good: "The fan's wires are tight on the contactor.", bad: "The fan's black wire is burned off T1.", isBad: (p) => p.openWires.includes("fanCom") },
  fanBlade: { label: "Fan blade, spun by hand (power off)", good: "It spins freely and coasts.", bad: "It's stiff and stops dead.", isBad: (p) => p.fanSeized },
  compShell: { label: "Compressor shell (careful)", good: "Warm, like a running compressor.", bad: "Too hot to keep your hand on.", isBad: (p) => p.compHot },
  drainPan: { label: "Drain pan under the coil", good: "Dry, and the drain is clear.", bad: "The pan is full of water.", isBad: (p) => p.floatTripped },
  filter: { label: "Air filter", good: "The filter is clean.", bad: "The filter is packed with dust.", isBad: (p) => p.filterOpen < 0.6 },
  txvBulb: { label: "TXV sensing bulb", good: "Strapped tight to the suction line and insulated.", bad: "The strap is loose and the bulb is hanging off the line.", isBad: (p) => p.txvOverfeed },
  yWire: { label: "Thermostat wire at the condenser", good: "The wire is whole where it enters the unit.", bad: "The insulation is rubbed through where it crosses the cabinet edge.", isBad: (p) => p.yGrounded },
};

export const acLook = (parts: AcParts, id: AcLookId) => (AC_LOOKS[id].isBad(parts) ? AC_LOOKS[id].bad : AC_LOOKS[id].good);

// ------------------------------------------------------------------- readings
export type AcTest =
  | { readonly tool: "volts" | "ohms" | "microfarads"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: string }
  | { readonly tool: "pressure"; readonly port: AcGauge }
  | { readonly tool: "temperature"; readonly probe: AcProbe }
  | { readonly tool: "look"; readonly item: AcLookId };

export function takeAcReading(s: AcState, parts: AcParts, test: AcTest): Value {
  const c = s.circuit;
  switch (test.tool) {
    case "volts":
      return readAcVolts(c, test.a, test.b);
    case "ohms":
      return readAcOhms(c, test.a, test.b);
    case "microfarads":
      return readMicrofarads(c, test.a, test.b) ?? "Not a capacitor";
    case "amps":
      return readAcAmps(c, test.wire);
    case "pressure":
      return readGauge(s, test.port);
    case "temperature":
      return readProbe(s, parts, test.probe);
    case "look":
      return acLook(parts, test.item);
  }
}

/** Power has to be off (and the capacitor discharged) for ohms and microfarads. */
export const acLiveAt = (c: AcCircuitState, a: NodeId, b: NodeId) => isAcLiveAt(c, a, b);

export const sameAcReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(2, size * 0.04);
    case "ohms":
      return Math.max(0.3, size * 0.12);
    case "microfarads":
      return Math.max(0.5, size * 0.04);
    case "amps":
      return Math.max(0.2, size * 0.12);
    case "pressure":
      return Math.max(4, size * 0.04);
    case "temperature":
      return 3;
    default:
      return 0;
  }
});

// ------------------------------------------------------------------ what anyone sees and hears
export type AcSight = {
  readonly comp: boolean;
  readonly fan: boolean;
  readonly blower: boolean;
  readonly contactor: boolean;
  /** A compressor or fan humming without turning. */
  readonly hum: boolean;
  /** Frost on the suction line outside. */
  readonly frost: boolean;
};

export function acSight(s: AcState): AcSight {
  return {
    comp: s.compRunning,
    fan: s.fanRunning,
    blower: s.blowerRunning,
    contactor: s.contactClosed,
    hum: (!s.compRunning && s.compStalled > 0.3) || (!s.fanRunning && !s.fanProtectorOpen && s.fanHeat > 0.02 && s.contactClosed),
    frost: s.ice > 0.5,
  };
}
export const acSightKey = (x: AcSight) => `${+x.comp}${+x.fan}${+x.blower}${+x.contactor}${+x.hum}${+x.frost}`;

// ------------------------------------------------------------------ the unit for the engine
export type AcCase = Case<AcFault>;
/** One amount of each problem for now; the engine allows several (a capacitor at 28 uF or at 32). */
export const AC_CASES: readonly AcCase[] = AC_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(AC_CASES.map((c) => [c.id, c]));

const RUN_SECONDS = 420;

/** What a tech checks with the power off: windings (wires lifted), a terminal to ground, the coil, the capacitor. */
const AC_DEAD_TESTS: readonly AcTest[] = [
  { tool: "microfarads", a: "CAPH", b: "CAPC" }, { tool: "microfarads", a: "CAPF", b: "CAPC" },
  { tool: "ohms", a: "COMPC", b: "COMPR" }, { tool: "ohms", a: "COMPC", b: "COMPS" }, { tool: "ohms", a: "COMPR", b: "COMPS" }, { tool: "ohms", a: "COMPC", b: "OCHASSIS" },
  { tool: "ohms", a: "CC1", b: "CC2" }, { tool: "ohms", a: "FANCOM", b: "FANRUN" }, { tool: "ohms", a: "LP1", b: "LP2" }, { tool: "ohms", a: "HP1", b: "HP2" },
];

export const AC_UNIT: LabUnit<AcState, AcParts, AcControls, AcTest, AcSight, AcFault, AcDiagnosis> = {
  start: (parts, controls) => startAc(parts, controls),
  step: (s, parts, controls, dt) => stepAc(s, parts, controls, dt),
  time: (s) => s.time,
  sight: acSight,
  sightKey: acSightKey,
  mark: (s, age) =>
    [
      JSON.stringify(s.circuit), age < 40 ? Math.floor(age / 2) : 20 + Math.floor(age / 20), Math.round(readGauge(s, "suction") / 6), Math.round(readGauge(s, "liquid") / 10),
      Math.round(s.superheat / 3), Math.round(s.subcooling / 3), Math.round(s.supplyAir / 3), s.overloadOpen, s.hpsOpen, s.lpsOpen, s.tripped, s.lowFuse,
    ].join("|"),
  read: takeAcReading,
  readKey: (s, test) => (test.tool === "volts" || test.tool === "ohms" || test.tool === "amps" || test.tool === "microfarads" ? `${JSON.stringify(s.circuit)}${JSON.stringify(test)}` : null),
  same: sameAcReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => `${c.breaker}|${c.disconnect}|${c.callCool}|${[...c.lifted].sort().join(",")}|${c.outdoorF ?? ""}|${c.returnF ?? ""}`,
  scenarios: (controls) => {
    const running: AcControls = { ...controls, breaker: true, disconnect: true, callCool: true };
    const on = controls.breaker && controls.disconnect;
    if (on && controls.callCool) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (on) return [{ first: controls, seconds: 20, noteFirst: true }, { first: running, seconds: 150, then: controls, more: 200, noteFirst: false }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 90, then: controls, more: 30, noteFirst: false }];
  },
  cases: AC_CASES,
  partsFor: (fault) => acPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  // A tripped overload, fan protector, high pressure switch or breaker waits; a call cycle (or a breaker reset) is the restart.
  lockedOut: (s) => s.overloadOpen || s.hpsOpen || s.fanProtectorOpen || s.tripped,
  deadTests: AC_DEAD_TESTS,
  // Pull the disconnect, thermostat off, and lift the wires off both terminals for an ohms reading.
  deadControls: (c, t) => ({ ...c, disconnect: false, callCool: false, lifted: t.tool === "ohms" ? (Object.keys(AC_WIRES) as (keyof typeof AC_WIRES)[]).filter((w) => AC_WIRES[w].ends.includes(t.a) || AC_WIRES[w].ends.includes(t.b)) : [] }),
};

export const AC_EVIDENCE = evidenceFor(AC_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): AcTest => ({ tool: "volts", a, b });
export const AC_HINT_TESTS: readonly AcTest[] = [
  V("DL1", "DL2"), V("DT1", "DT2"), V("DL1", "DT1"), V("DL2", "DT2"), V("CL1", "CL2"), V("CT1", "CT2"), V("CL1", "CT1"),
  V("CC1", "CC2"), V("COMPC", "COMPR"), V("FANCOM", "FANRUN"), V("CAPH", "CAPC"), V("CAPF", "CAPC"),
  V("LP1", "LP2"), V("HP1", "HP2"), V("OY", "CC2"), V("RBUS", "EARTH"), V("STR", "STC"), V("STY", "STC"), V("FS1", "EARTH"), V("FS2", "EARTH"), V("FG", "EARTH"),
  { tool: "amps", wire: "compC" }, { tool: "amps", wire: "fanCom" },
  { tool: "pressure", port: "suction" }, { tool: "pressure", port: "liquid" },
  { tool: "temperature", probe: "suctionLine" }, { tool: "temperature", probe: "liquidLine" }, { tool: "temperature", probe: "drierOut" }, { tool: "temperature", probe: "supplyAir" },
  ...(Object.keys(AC_LOOKS) as AcLookId[]).map((item): AcTest => ({ tool: "look", item })),
];
