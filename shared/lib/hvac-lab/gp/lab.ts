/**
 * The gas pack as a lab unit: what a technician can see, look at, read and measure on it, plugged into the shared
 * grading engine. Tools: volts, ohms, microfarads, amps, refrigerant gauges, a thermometer, a manometer on the gas
 * valve's taps and the pressure switch tube, microamps on the flame sensor, the board's lights, and a careful look.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { GP_WIRES, type NodeId, isGpLiveAt, readGpAmps, readGpMicroamps, readGpMicrofarads, readGpOhms, readGpVolts } from "@/shared/lib/hvac-lab/gp/circuit";
import { type GpDiagnosis, type GpFault, GP_FAULTS, gpPartsFor } from "@/shared/lib/hvac-lab/gp/faults";
import {
  type GpControls, type GpGauge, type GpParts, type GpProbe, type GpState, type GpWireId, amberWords, readDraft, readGas, readGauge, readProbe, redWords, startGp, stepGp,
} from "@/shared/lib/hvac-lab/gp/unit";

// --------------------------------------------------------------- looking at it
export type GpLookId = "breaker" | "disconnect" | "flueHood" | "psHose" | "gasCock" | "filter" | "outdoorCoil" | "contacts" | "statCable" | "electrode" | "ductCurb" | "sensorRod";
type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: GpParts) => boolean };

/** What a careful look shows: only what a person could see with the part in front of them. */
export const GP_LOOKS: Readonly<Record<GpLookId, Look>> = {
  breaker: { label: "Breaker", good: "The handle is fully on.", bad: "The handle is in the middle: it's tripped.", isBad: (p) => p.breakerTripped },
  disconnect: { label: "Disconnect pull-out", good: "The pull-out is in.", bad: "The pull-out is out, sitting on top of the box.", isBad: (p) => p.disconnectOff },
  flueHood: { label: "Flue hood", good: "The screen is clear.", bad: "The hood is packed with a paper wasp nest.", isBad: (p) => p.flueOpen < 0.6 },
  psHose: { label: "Pressure switch hose", good: "The hose is on both ports and whole.", bad: "The hose has slipped off the inducer's port.", isBad: (p) => p.hoseSeal < 0.5 },
  gasCock: { label: "Gas cock outside the unit", good: "The handle is in line with the pipe: open.", bad: "The handle is across the pipe: closed.", isBad: (p) => p.gasCockClosed },
  filter: { label: "Return filter", good: "The filter is clean.", bad: "The filter is packed solid with dust.", isBad: (p) => p.filterOpen < 0.6 },
  outdoorCoil: { label: "Outdoor coil", good: "You can see light through the fins.", bad: "The fins are matted with cottonwood and dirt.", isBad: (p) => p.outdoorCoilOpen < 0.6 },
  contacts: { label: "Contactor contacts (power off)", good: "The contacts are clean and bright.", bad: "The contacts are pitted and burned black.", isBad: (p) => p.contactsPitted },
  statCable: { label: "Thermostat cable where it enters the unit", good: "The cable is whole.", bad: "The jacket is rubbed through on the cabinet edge; copper shows.", isBad: (p) => p.rGrounded },
  electrode: { label: "Spark electrode", good: "The porcelain is whole and the gap looks right.", bad: "The porcelain is cracked and the tip is bent away from the burner.", isBad: (p) => p.igniterDead },
  ductCurb: { label: "Supply duct where it leaves the unit (from the crawlspace)", good: "The duct is fastened and taped to the curb.", bad: "The supply duct has dropped off the unit's collar.", isBad: (p) => p.ductOff },
  sensorRod: { label: "Flame sensor rod", good: "The rod is clean.", bad: "The rod has a dull white coating.", isBad: (p) => p.rodClean < 0.5 },
};
export const gpLook = (parts: GpParts, id: GpLookId) => (GP_LOOKS[id].isBad(parts) ? GP_LOOKS[id].bad : GP_LOOKS[id].good);

// ------------------------------------------------------------------- readings
export type GpGasTap = "inlet" | "manifold" | "draft";
export type GpTest =
  | { readonly tool: "volts" | "ohms" | "microfarads"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: "compC" | "fanC" | "inducer" | "blower" | "whip1" }
  | { readonly tool: "pressure"; readonly port: GpGauge }
  | { readonly tool: "temperature"; readonly probe: GpProbe }
  | { readonly tool: "gas"; readonly tap: GpGasTap }
  | { readonly tool: "microamps" }
  | { readonly tool: "code"; readonly item: "red" | "amber" }
  | { readonly tool: "look"; readonly item: GpLookId };

export function takeGpReading(s: GpState, parts: GpParts, test: GpTest): Value {
  switch (test.tool) {
    case "volts":
      return readGpVolts(s, test.a, test.b);
    case "ohms":
      return readGpOhms(s, test.a, test.b);
    case "microfarads":
      return readGpMicrofarads(s, test.a, test.b) ?? Infinity;
    case "amps":
      return readGpAmps(s, test.wire);
    case "pressure":
      return readGauge(s, test.port);
    case "temperature":
      return readProbe(s, test.probe);
    case "gas":
      return test.tap === "draft" ? readDraft(s) : readGas(s, test.tap);
    case "microamps":
      return readGpMicroamps(s);
    case "code":
      return test.item === "red" ? redWords(s.red) : amberWords(s.amber);
    case "look":
      return gpLook(parts, test.item);
  }
}

export const sameGpReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(2, size * 0.04);
    case "ohms":
      return Math.max(0.3, size * 0.12);
    case "microfarads":
      return Math.max(1, size * 0.06);
    case "amps":
      return Math.max(0.3, size * 0.12);
    case "pressure":
      return Math.max(4, size * 0.04);
    case "temperature":
      return 3;
    case "gas":
      return 0.25;
    case "microamps":
      return Math.max(0.3, size * 0.15);
    default:
      return 0;
  }
});

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type GpSight = {
  readonly inducer: boolean;
  readonly flame: boolean;
  readonly blower: boolean;
  readonly comp: boolean;
  readonly fan: boolean;
  readonly hum: boolean;
  /** A pitted contactor buzzes loudly while it's pulled in. */
  readonly buzz: boolean;
  readonly warmAir: boolean;
  readonly coolAir: boolean;
  readonly light: "steady" | "flashing" | "off";
};
export function gpSight(s: GpState): GpSight {
  return {
    inducer: s.inducerSpeed > 0.5,
    flame: s.flame,
    blower: s.blowerRunning,
    comp: s.compRunning,
    fan: s.fanRunning,
    hum: !s.compRunning && s.compStalled > 0.3,
    buzz: s.contactClosed && s.parts.contactsPitted,
    warmAir: s.blowerRunning && readProbe(s, "supplyAir") > s.insideF + 12,
    coolAir: s.blowerRunning && readProbe(s, "supplyAir") < s.insideF - 8,
    light: s.red === "off" ? "off" : s.red === 0 ? "steady" : "flashing",
  };
}
const gpSightKey = (x: GpSight) => `${+x.inducer}${+x.flame}${+x.blower}${+x.comp}${+x.fan}${+x.hum}${+x.buzz}${+x.warmAir}${+x.coolAir}${x.light[0]}`;

// ------------------------------------------------------------------ the unit for the engine
export type GpCase = Case<GpFault>;
export const GP_CASES: readonly GpCase[] = GP_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(GP_CASES.map((c) => [c.id, c]));
const RUN_SECONDS = 480;

/** Wires touching either terminal: lifted for an ohms reading. */
export const gpWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(GP_WIRES) as GpWireId[]).filter((w) => GP_WIRES[w].ends.some((n) => nodes.includes(n)));

const GP_DEAD_TESTS: readonly GpTest[] = [
  { tool: "microfarads", a: "CAPH", b: "CAPC" }, { tool: "microfarads", a: "CAPF", b: "CAPC" },
  { tool: "ohms", a: "COMPC", b: "COMPR" }, { tool: "ohms", a: "COMPC", b: "COMPS" }, { tool: "ohms", a: "COMPR", b: "COMPS" },
  { tool: "ohms", a: "CC1", b: "CC2" }, { tool: "ohms", a: "FANC", b: "FANR" }, { tool: "ohms", a: "GVM", b: "GVC" }, { tool: "ohms", a: "IND1", b: "IND2" },
  { tool: "ohms", a: "BLW1", b: "BLW2" }, { tool: "ohms", a: "XR", b: "XC" }, { tool: "ohms", a: "FU1", b: "FU2" }, { tool: "ohms", a: "RO1", b: "RO2" },
  { tool: "ohms", a: "LM1", b: "LM2" }, { tool: "ohms", a: "PS1", b: "PS2" },
];

export const GP_UNIT: LabUnit<GpState, GpParts, GpControls, GpTest, GpSight, GpFault, GpDiagnosis> = {
  start: (parts, controls) => startGp(parts, controls),
  step: (s, parts, controls, dt) => stepGp(s, parts, controls, dt),
  time: (s) => s.time,
  sight: gpSight,
  sightKey: gpSightKey,
  mark: (s, age) =>
    [
      age < 40 ? Math.floor(age / 2) : 20 + Math.floor(age / 20), s.phase, s.tries, s.limitCount, s.highFire, s.inducerOn, s.psClosed, s.valveOn, s.flame,
      Math.round(s.flameUa * 2), s.limitOpen, s.ccOut, s.contactClosed, s.compRunning, s.overloadOpen, s.fanRunning, s.lpsOpen, s.hpsOpen, s.blowerOut, s.blowerRunning,
      Math.round(readGauge(s, "suction") / 6), Math.round(readGauge(s, "liquid") / 10), Math.round(s.superheat / 3), Math.round(s.subcooling / 3),
      Math.round(s.supplyAir / 3), Math.round(s.hx / 15), String(s.red), s.amber, s.tripped, s.fuseBlown, JSON.stringify(s.ctl),
    ].join("|"),
  read: takeGpReading,
  readKey: () => null,
  same: sameGpReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.breaker, c.disconnect, c.call, c.mode, c.fanOn, [...c.lifted].sort(), c.outdoorF, c.insideF]),
  scenarios: (controls) => {
    const running: GpControls = { ...controls, breaker: true, disconnect: true, call: true };
    const on = controls.breaker && controls.disconnect;
    if (on && controls.call) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (on) return [{ first: controls, seconds: 20, noteFirst: true }, { first: running, seconds: 240, then: controls, more: 200, noteFirst: false }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 240, then: controls, more: 30, noteFirst: false }];
  },
  cases: GP_CASES,
  partsFor: (fault) => gpPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  lockedOut: (s) => s.phase === "lockout" || s.overloadOpen || s.hpsOpen || s.tripped,
  deadTests: GP_DEAD_TESTS,
  // A blink code names a group of parts, never the part: a walkthrough still ends on a reading of the part itself.
  pointsAtGroup: (t) => t.tool === "code",
  // The disconnect pulled, the thermostat off, and the wires lifted off the part for an ohms reading.
  deadControls: (c, t) => ({ ...c, disconnect: false, call: false, fanOn: false, lifted: t.tool === "ohms" ? gpWiresAt(t.a, t.b) : [] }),
};

export const GP_EVIDENCE = evidenceFor(GP_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): GpTest => ({ tool: "volts", a, b });
export const GP_HINT_TESTS: readonly GpTest[] = [
  { tool: "code", item: "red" }, { tool: "code", item: "amber" },
  V("DL1", "DL2"), V("DT1", "DT2"), V("CL1", "CL2"), V("XP1", "XP2"), V("XR", "XC"), V("FU1", "FU2"), V("BR", "BC"), V("STR", "STC"),
  V("STY", "STC"), V("STW", "STC"), V("BY", "BC"), V("BW", "BC"), V("BG", "BC"),
  V("RO1", "RO2"), V("LM1", "LM2"), V("LM2", "BC"), V("PS1", "PS2"), V("GVM", "GVC"), V("GVH", "GVC"), V("IND1", "IND2"), V("BLW1", "BLW2"),
  V("CC1", "CC2"), V("LP1", "LP2"), V("HP1", "HP2"), V("CL1", "CT1"), V("CT1", "CT2"), V("COMPC", "COMPR"), V("CAPH", "CAPC"), V("FANC", "FANR"),
  { tool: "amps", wire: "compC" }, { tool: "amps", wire: "fanC" }, { tool: "amps", wire: "inducer" }, { tool: "amps", wire: "blower" },
  { tool: "gas", tap: "inlet" }, { tool: "gas", tap: "manifold" }, { tool: "gas", tap: "draft" }, { tool: "microamps" },
  { tool: "pressure", port: "suction" }, { tool: "pressure", port: "liquid" },
  { tool: "temperature", probe: "suctionLine" }, { tool: "temperature", probe: "liquidLine" }, { tool: "temperature", probe: "supplyAir" }, { tool: "temperature", probe: "returnAir" },
  ...(Object.keys(GP_LOOKS) as GpLookId[]).map((item): GpTest => ({ tool: "look", item })),
];

export const gpLiveAt = isGpLiveAt;
