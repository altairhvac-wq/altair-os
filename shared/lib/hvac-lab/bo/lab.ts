/**
 * The boiler as a lab unit: what a technician can see, look at, read and measure on it, plugged into the shared
 * grading engine. Tools: volts, ohms, amps, the boiler's pressure gauge, a thermometer on the pipes, a manometer on the
 * gas valve's taps, microamps on the flame rod, the control's display and the low-water cutoff's light, and a look.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { BO_WIRES, type NodeId, isBoLiveAt, readBoAmps, readBoMicroamps, readBoOhms, readBoVolts } from "@/shared/lib/hvac-lab/bo/circuit";
import { type BoDiagnosis, type BoFault, BO_FAULTS, boPartsFor } from "@/shared/lib/hvac-lab/bo/faults";
import { type BoControls, type BoParts, type BoProbe, type BoState, type BoWireId, readGas, readProbe, startBo, statusWords, stepBo } from "@/shared/lib/hvac-lab/bo/unit";

// --------------------------------------------------------------- looking at it
export type BoLookId = "serviceSwitch" | "gasCock" | "damperBlade" | "expansionTank" | "reliefValve" | "supplyValve" | "chimneyTop" | "pilotInsulator" | "flameRod" | "rolloutButton";
type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: BoParts, s: BoState) => boolean };

/** What a careful look shows: only what a person could see with the part in front of them. */
export const BO_LOOKS: Readonly<Record<BoLookId, Look>> = {
  serviceSwitch: { label: "Service switch", good: "The switch is up: on.", bad: "The switch is down: off.", isBad: (p) => p.switchOff },
  gasCock: { label: "Gas cock at the boiler", good: "The handle is in line with the pipe: open.", bad: "The handle is across the pipe: closed.", isBad: (p) => p.gasCockClosed },
  damperBlade: { label: "Vent damper blade", good: "The blade's indicator matches the call: open while it fires.", bad: "The blade is shut, and the indicator hasn't moved.", isBad: (p) => p.damperStuck },
  expansionTank: { label: "Expansion tank (tap it)", good: "Hollow at the top, solid at the bottom: it has its air.", bad: "Solid all the way up: full of water.", isBad: (p) => p.tankWaterlogged },
  reliefValve: { label: "Relief valve and its discharge pipe", good: "Dry.", bad: "Water dripping from the discharge pipe, a puddle under it.", isBad: (_p, s) => s.reliefDripping },
  supplyValve: { label: "Supply isolation valve", good: "The handle is in line with the pipe: open.", bad: "The handle is across the pipe: closed.", isBad: (p) => p.valveClosed },
  chimneyTop: { label: "Chimney and the draft hood", good: "Strong draft at the hood; the chimney is clear.", bad: "Soot at the draft hood, and the chimney liner has dropped and blocked the flue.", isBad: (p) => p.chimneyOpen < 0.5 },
  pilotInsulator: { label: "Pilot assembly", good: "The porcelain insulator is whole and the spark gap looks right.", bad: "The porcelain insulator is cracked through.", isBad: (p) => p.sparkDead },
  flameRod: { label: "Flame rod", good: "The rod is clean.", bad: "The rod has a dull white coating.", isBad: (p) => p.rodClean < 0.5 },
  rolloutButton: { label: "Rollout switch", good: "The reset button is down.", bad: "The reset button has popped up.", isBad: (p) => p.rolloutTripped },
};
export const boLook = (s: BoState, id: BoLookId) => (BO_LOOKS[id].isBad(s.parts, s) ? BO_LOOKS[id].bad : BO_LOOKS[id].good);

// ------------------------------------------------------------------- readings
export type BoTest =
  | { readonly tool: "volts" | "ohms"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: "circulator" | "line" }
  | { readonly tool: "pressure"; readonly port: "boiler" }
  | { readonly tool: "temperature"; readonly probe: BoProbe }
  | { readonly tool: "gas"; readonly tap: "inlet" | "manifold" }
  | { readonly tool: "microamps" }
  | { readonly tool: "code"; readonly item: "display" | "lwco" }
  | { readonly tool: "look"; readonly item: BoLookId };

export function takeBoReading(s: BoState, _parts: BoParts, test: BoTest): Value {
  switch (test.tool) {
    case "volts":
      return readBoVolts(s, test.a, test.b);
    case "ohms":
      return readBoOhms(s, test.a, test.b);
    case "amps":
      return readBoAmps(s, test.wire);
    case "pressure":
      return s.psi;
    case "temperature":
      return readProbe(s, test.probe);
    case "gas":
      return readGas(s, test.tap);
    case "microamps":
      return readBoMicroamps(s);
    case "code":
      return test.item === "display" ? statusWords(s) : s.lowWater ? "The low-water cutoff's red LOW WATER light is on." : "The low-water cutoff's green light is on: water OK.";
    case "look":
      return boLook(s, test.item);
  }
}

export const sameBoReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(2, size * 0.04);
    case "ohms":
      return Math.max(0.5, size * 0.12);
    case "amps":
      return Math.max(0.15, size * 0.12);
    case "pressure":
      return 1.5;
    case "temperature":
      return 4;
    case "gas":
      return 0.25;
    case "microamps":
      return Math.max(0.3, size * 0.15);
    default:
      return 0;
  }
});

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type BoSight = {
  readonly display: boolean;
  readonly circulator: boolean;
  readonly hum: boolean;
  readonly burners: boolean;
  readonly pilot: boolean;
  readonly dripping: boolean;
  readonly gurgling: boolean;
  /** The pipes leaving the boiler are hot. */
  readonly hotSupply: boolean;
  /** The radiators are getting heat (hot water moving through them). */
  readonly heatAtRadiators: boolean;
};
export function boSight(s: BoState): BoSight {
  return {
    display: s.powered,
    circulator: s.circRunning,
    hum: s.circHumming,
    burners: s.mainLit,
    pilot: s.pilotLit,
    dripping: s.reliefDripping,
    gurgling: s.gurgling,
    hotSupply: s.waterF > s.insideF + 50,
    heatAtRadiators: s.flow > 3 && s.waterF > s.insideF + 30,
  };
}
const boSightKey = (x: BoSight) => `${+x.display}${+x.circulator}${+x.hum}${+x.burners}${+x.pilot}${+x.dripping}${+x.gurgling}${+x.hotSupply}${+x.heatAtRadiators}`;

// ------------------------------------------------------------------ the unit for the engine
export type BoCase = Case<BoFault>;
export const BO_CASES: readonly BoCase[] = BO_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(BO_CASES.map((c) => [c.id, c]));
const RUN_SECONDS = 900;

/** Wires touching either terminal: lifted for an ohms reading. */
export const boWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(BO_WIRES) as BoWireId[]).filter((w) => BO_WIRES[w].ends.some((n) => nodes.includes(n)));

const BO_DEAD_TESTS: readonly BoTest[] = [
  { tool: "ohms", a: "CIRC1", b: "CIRC2" }, { tool: "ohms", a: "XR", b: "XC" }, { tool: "ohms", a: "PV", b: "GVC" }, { tool: "ohms", a: "MV", b: "GVC" },
  { tool: "ohms", a: "DM5", b: "DC" }, { tool: "ohms", a: "SP1", b: "SP2" }, { tool: "ohms", a: "RO1", b: "RO2" }, { tool: "ohms", a: "AL1", b: "AL2" }, { tool: "ohms", a: "SEN1", b: "SEN2" },
];

export const BO_UNIT: LabUnit<BoState, BoParts, BoControls, BoTest, BoSight, BoFault, BoDiagnosis> = {
  start: (parts, controls) => startBo(parts, controls),
  step: (s, parts, controls, dt) => stepBo(s, parts, controls, dt),
  time: (s) => s.time,
  sight: boSight,
  sightKey: boSightKey,
  mark: (s, age) =>
    [
      age < 40 ? Math.floor(age / 2) : 20 + Math.floor(age / 20), s.phase, s.recycles, s.endSwitch, s.pilotLit, s.mainLit, Math.round(s.flameUa * 2), s.spillOpen,
      s.circOut, s.circRunning, Math.round(s.flow), Math.round(s.waterF / 4), Math.round(s.returnF / 4), Math.round(s.psi), s.lowWater, String(s.status), JSON.stringify(s.ctl),
    ].join("|"),
  read: takeBoReading,
  readKey: () => null,
  same: sameBoReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.serviceSwitch, c.call, [...c.lifted].sort(), c.outdoorF, c.insideF, c.startWaterF]),
  scenarios: (controls) => {
    const running: BoControls = { ...controls, serviceSwitch: true, call: true };
    if (controls.serviceSwitch && controls.call) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (controls.serviceSwitch) return [{ first: controls, seconds: 20, noteFirst: true }, { first: running, seconds: 240, then: controls, more: 200, noteFirst: false }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 240, then: controls, more: 30, noteFirst: false }];
  },
  cases: BO_CASES,
  partsFor: (fault) => boPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  lockedOut: (s) => s.phase === "softLockout",
  deadTests: BO_DEAD_TESTS,
  // A status number names a step or a group of parts, never the part: a walkthrough still ends on a reading of the part.
  pointsAtGroup: (t) => t.tool === "code",
  // The service switch off, the thermostat off, and the wires lifted off the part for an ohms reading.
  deadControls: (c, t) => ({ ...c, serviceSwitch: false, call: false, lifted: t.tool === "ohms" ? boWiresAt(t.a, t.b) : [] }),
};

export const BO_EVIDENCE = evidenceFor(BO_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): BoTest => ({ tool: "volts", a, b });
export const BO_HINT_TESTS: readonly BoTest[] = [
  { tool: "code", item: "display" }, { tool: "code", item: "lwco" },
  V("SWI", "JN"), V("SWO", "JN"), V("LWI", "JN"), V("LWO", "JN"), V("CL", "CN"), V("XR", "XC"), V("T1", "XC"), V("T2", "XC"), V("ST1", "ST2"), V("T1", "T2"),
  V("DP5", "DC"), V("DM2", "DC"), V("DP2", "DC"), V("SP1", "SP2"), V("RO1", "RO2"), V("AL1", "AL2"), V("AL2", "XC"), V("PV", "GVC"), V("MV", "GVC"), V("CIRC1", "CIRC2"),
  { tool: "amps", wire: "circulator" }, { tool: "amps", wire: "line" },
  { tool: "pressure", port: "boiler" }, { tool: "temperature", probe: "supplyPipe" }, { tool: "temperature", probe: "returnPipe" },
  { tool: "gas", tap: "inlet" }, { tool: "gas", tap: "manifold" }, { tool: "microamps" },
  ...(Object.keys(BO_LOOKS) as BoLookId[]).map((item): BoTest => ({ tool: "look", item })),
];

export const boLiveAt = isBoLiveAt;
