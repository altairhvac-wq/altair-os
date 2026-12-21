/**
 * The heat pump as a lab unit: what a technician can see, look at and measure on it, plugged into the shared grading
 * engine (engine/evidence.ts). Mirrors the AC's (ac/lab.ts).
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { HP_WIRES, type HpCircuitState, type HpWireId, type NodeId, isHpLiveAt, readHpAmps, readHpMicrofarads, readHpOhms, readHpVolts } from "@/shared/lib/hvac-lab/hp/circuit";
import { type HpDiagnosis, type HpFault, HP_FAULTS, hpPartsFor } from "@/shared/lib/hvac-lab/hp/faults";
import { type HpControls, type HpGauge, type HpParts, type HpProbe, type HpState, readGauge, readProbe, startHp, stepHp } from "@/shared/lib/hvac-lab/hp/unit";

// --------------------------------------------------------------- looking at it
export type HpLookId =
  | "breaker" | "ahBreaker" | "contacts" | "fanBlade" | "outdoorCoil" | "filter" | "statSetting" | "statMode" | "rWire" | "stripTerminals";

type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: HpParts) => boolean };

/** What a careful look shows: only what a person could see with the part in front of them. */
export const HP_LOOKS: Readonly<Record<HpLookId, Look>> = {
  breaker: { label: "Heat pump breaker", good: "The handle is fully on.", bad: "The handle is in the middle: it's tripped.", isBad: (p) => p.breakerTripped },
  ahBreaker: { label: "Air handler breaker", good: "The handle is fully on.", bad: "The handle is in the middle: it's tripped.", isBad: (p) => p.ahBreakerTripped },
  contacts: { label: "Contactor contacts", good: "The contacts are clean and bright.", bad: "The contacts are pitted and burned black.", isBad: (p) => p.contactOhms > 1 },
  fanBlade: { label: "Fan blade, spun by hand (power off)", good: "It spins freely and coasts.", bad: "It's stiff and stops dead.", isBad: (p) => p.fanSeized },
  outdoorCoil: { label: "Outdoor coil, from outside", good: "The fins are clear. Any frost is thin and even.", bad: "Leaves are packed in the fins, and a downspout drips onto the coil.", isBad: (p) => p.outdoorCoilOpen < 0.6 },
  filter: { label: "Air filter", good: "The filter is clean.", bad: "The filter is packed with dust.", isBad: (p) => p.filterOpen < 0.6 },
  statSetting: { label: "Thermostat installer setting", good: "Changeover valve: O (energized in cooling).", bad: "Changeover valve: B (energized in heating).", isBad: (p) => p.statSetB },
  statMode: { label: "Thermostat screen", good: "It's set to the normal mode, not emergency heat.", bad: "The screen says EM HEAT.", isBad: (p) => p.statEmHeat },
  rWire: { label: "Thermostat cable at the heat pump", good: "The cable is whole where it enters the unit.", bad: "The insulation is rubbed through where it crosses the cabinet edge.", isBad: (p) => p.rGrounded },
  stripTerminals: { label: "Heat strip terminals", good: "Every wire is tight and clean.", bad: "Stage 1's return wire is burned off its terminal.", isBad: (p) => p.openWires.includes("h1Ret") },
};

export const hpLook = (parts: HpParts, id: HpLookId) => (HP_LOOKS[id].isBad(parts) ? HP_LOOKS[id].bad : HP_LOOKS[id].good);

// ------------------------------------------------------------------- readings
export type HpTest =
  | { readonly tool: "volts" | "ohms" | "microfarads"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: string }
  | { readonly tool: "pressure"; readonly port: HpGauge }
  | { readonly tool: "temperature"; readonly probe: HpProbe }
  | { readonly tool: "look"; readonly item: HpLookId };

export function takeHpReading(s: HpState, parts: HpParts, test: HpTest): Value {
  const c = s.circuit;
  switch (test.tool) {
    case "volts":
      return readHpVolts(c, test.a, test.b);
    case "ohms":
      return readHpOhms(c, test.a, test.b);
    case "microfarads":
      return readHpMicrofarads(c, test.a, test.b) ?? "Not a capacitor";
    case "amps":
      return readHpAmps(c, test.wire);
    case "pressure":
      return readGauge(s, test.port);
    case "temperature":
      return readProbe(s, test.probe);
    case "look":
      return hpLook(parts, test.item);
  }
}

export const hpLiveAt = (c: HpCircuitState, a: NodeId, b: NodeId) => isHpLiveAt(c, a, b);

export const sameHpReading = sameBy((tool, size) => {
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

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type HpSight = {
  readonly comp: boolean;
  readonly fan: boolean;
  readonly blower: boolean;
  readonly contactor: boolean;
  readonly hum: boolean;
  /** Ice on the outdoor coil. */
  readonly ice: boolean;
  /** In defrost: the fan stops and steam rises off the coil. */
  readonly defrost: boolean;
  /** At the vents: clearly warm, or clearly cool. */
  readonly warmAir: boolean;
  readonly coolAir: boolean;
};

export function hpSight(s: HpState): HpSight {
  return {
    comp: s.compRunning,
    fan: s.fanRunning,
    blower: s.blowerRunning,
    contactor: s.contactClosed,
    hum: (!s.compRunning && s.compStalled > 0.3) || (!s.fanRunning && !s.fanProtectorOpen && s.fanHeat > 0.02 && s.contactClosed),
    ice: s.frost > 0.6,
    defrost: s.defrosting,
    warmAir: s.blowerRunning && s.supplyAir > s.insideF + 12,
    coolAir: s.blowerRunning && s.supplyAir < s.insideF - 8,
  };
}
export const hpSightKey = (x: HpSight) => `${+x.comp}${+x.fan}${+x.blower}${+x.contactor}${+x.hum}${+x.ice}${+x.defrost}${+x.warmAir}${+x.coolAir}`;

// ------------------------------------------------------------------ the unit for the engine
export type HpCase = Case<HpFault>;
export const HP_CASES: readonly HpCase[] = HP_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(HP_CASES.map((c) => [c.id, c]));

const RUN_SECONDS = 420;

/** Wires touching either terminal: lifted for an ohms reading. */
export const hpWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(HP_WIRES) as HpWireId[]).filter((w) => HP_WIRES[w].ends.some((n) => nodes.includes(n)));

/** What a tech checks with the power off. */
const HP_DEAD_TESTS: readonly HpTest[] = [
  { tool: "microfarads", a: "CAPH", b: "CAPC" }, { tool: "microfarads", a: "CAPF", b: "CAPC" },
  { tool: "ohms", a: "COMPC", b: "COMPR" }, { tool: "ohms", a: "COMPC", b: "COMPS" }, { tool: "ohms", a: "COMPR", b: "COMPS" },
  { tool: "ohms", a: "CC1", b: "CC2" }, { tool: "ohms", a: "FANCOM", b: "FANRUN" }, { tool: "ohms", a: "RV1", b: "RV2" }, { tool: "ohms", a: "DS1", b: "DS2" },
  { tool: "ohms", a: "EL1A", b: "EL1B" }, { tool: "ohms", a: "EL2A", b: "EL2B" }, { tool: "ohms", a: "LM1A", b: "LM1B" }, { tool: "ohms", a: "LM2B", b: "EL2A" },
  { tool: "ohms", a: "OR", b: "OCHASSIS" },
];

export const HP_UNIT: LabUnit<HpState, HpParts, HpControls, HpTest, HpSight, HpFault, HpDiagnosis> = {
  start: (parts, controls) => startHp(parts, controls),
  step: (s, parts, controls, dt) => stepHp(s, parts, controls, dt),
  time: (s) => s.time,
  sight: hpSight,
  sightKey: hpSightKey,
  // Held against a healthy unit, ice and the feel of the air don't count: a healthy unit never ices up.
  normalKey: (x) => `${+x.comp}${+x.fan}${+x.blower}${+x.contactor}${+x.hum}${+x.defrost}`,
  mark: (s, age) =>
    [
      JSON.stringify(s.circuit), age < 40 ? Math.floor(age / 2) : 20 + Math.floor(age / 20), Math.round(readGauge(s, "suction") / 6), Math.round(readGauge(s, "vapor") / 10),
      Math.round(s.superheat / 3), Math.round(s.subcooling / 3), Math.round(s.supplyAir / 3), Math.round(s.coilTemp / 4), Math.round(s.frost * 10),
      s.overloadOpen, s.hpsOpen, s.lpsOpen, s.tripped, s.ahTripped, s.lowFuse, s.defrosting, s.kitLimitOpen,
    ].join("|"),
  read: takeHpReading,
  readKey: (s, test) => (test.tool === "volts" || test.tool === "ohms" || test.tool === "amps" || test.tool === "microfarads" ? `${JSON.stringify(s.circuit)}${JSON.stringify(test)}` : null),
  same: sameHpReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.breaker, c.disconnect, c.ahBreaker, c.mode, c.call, c.emHeat, c.testPins, [...c.lifted].sort(), c.outdoorF, c.insideF, c.setF]),
  scenarios: (controls) => {
    const running: HpControls = { ...controls, breaker: true, disconnect: true, ahBreaker: true, call: true };
    const on = controls.breaker && controls.disconnect && controls.ahBreaker;
    if (on && controls.call) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (on) return [{ first: controls, seconds: 20, noteFirst: true }, { first: running, seconds: 150, then: controls, more: 200, noteFirst: false }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 90, then: controls, more: 30, noteFirst: false }];
  },
  cases: HP_CASES,
  partsFor: (fault) => hpPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  lockedOut: (s) => s.overloadOpen || s.hpsOpen || s.fanProtectorOpen || s.tripped || s.ahTripped,
  deadTests: HP_DEAD_TESTS,
  // Both breakers off (the disconnect pulled), thermostat off, and the wires lifted off the part for an ohms reading.
  deadControls: (c, t) => ({ ...c, disconnect: false, ahBreaker: false, call: false, testPins: false, lifted: t.tool === "ohms" ? hpWiresAt(t.a, t.b) : [] }),
};

export const HP_EVIDENCE = evidenceFor(HP_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): HpTest => ({ tool: "volts", a, b });
export const HP_HINT_TESTS: readonly HpTest[] = [
  // 240 V: the heat pump's and the air handler's.
  V("DL1", "DL2"), V("DT1", "DT2"), V("CL1", "CL2"), V("CT1", "CT2"), V("CL1", "CT1"), V("COMPC", "COMPR"), V("CAPH", "CAPC"),
  V("OF1", "CAPC"), V("FANCOM", "FANRUN"), V("AL1", "AL2"),
  V("K1O", "AL2"), V("LM1B", "AL2"), V("EL1A", "EL1B"), V("K2O", "AL2"), V("LM2B", "AL2"), V("EL2A", "EL2B"), V("BLW1", "BLW2"),
  // 24 V: the thermostat, the air handler's strip, the heat pump's board.
  V("AR", "AC"), V("STR", "STC"), V("STY", "STC"), V("STO", "STC"), V("STW", "STC"), V("AY", "AC"), V("AO", "AC"), V("AW", "AC"), V("AG", "AC"),
  V("OY", "OC"), V("OO", "OC"), V("OR", "OC"), V("BW", "OC"), V("CC1", "CC2"), V("LP1", "LP2"), V("HP1", "HP2"), V("RV1", "RV2"), V("DS1", "DS2"),
  { tool: "amps", wire: "compC" }, { tool: "amps", wire: "fanCom" }, { tool: "amps", wire: "h1Feed" }, { tool: "amps", wire: "h2Feed" }, { tool: "amps", wire: "blowerHot" },
  { tool: "pressure", port: "suction" }, { tool: "pressure", port: "vapor" }, { tool: "pressure", port: "liquid" },
  { tool: "temperature", probe: "suctionLine" }, { tool: "temperature", probe: "vaporLine" }, { tool: "temperature", probe: "liquidLine" },
  { tool: "temperature", probe: "outdoorCoil" }, { tool: "temperature", probe: "supplyAir" },
  ...(Object.keys(HP_LOOKS) as HpLookId[]).map((item): HpTest => ({ tool: "look", item })),
];
