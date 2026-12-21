/**
 * The mini split as a lab unit: what a technician can see, look at, read and measure on it, plugged into the shared
 * grading engine. Two kinds of test are new here: DC volts (the serial signal, the bus, the thermistors, the fan's
 * speed signal) and reading the codes (the head's lamp and the inverter board's LED), which change as the unit runs.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { MS_WIRES, type NodeId, isMsLiveAt, readMsAmps, readMsDc, readMsOhms, readMsVolts } from "@/shared/lib/hvac-lab/ms/circuit";
import { type MsDiagnosis, type MsFault, MS_FAULTS, msPartsFor } from "@/shared/lib/hvac-lab/ms/faults";
import { type MsControls, type MsParts, type MsProbe, type MsState, ledWords, lampWords, powerOf, readGauge, readProbe, startMs, stepMs } from "@/shared/lib/hvac-lab/ms/unit";

// --------------------------------------------------------------- looking at it
export type MsLookId = "breaker" | "disconnect" | "valves" | "flares" | "filters" | "outdoorCoil" | "louver" | "remote" | "headTerminals" | "drain";
type Look = { readonly label: string; readonly good: string; readonly bad: string; readonly isBad: (p: MsParts) => boolean };

export const MS_LOOKS: Readonly<Record<MsLookId, Look>> = {
  breaker: { label: "Breaker", good: "The handle is fully on.", bad: "The handle is in the middle: it's tripped.", isBad: (p) => p.breakerTripped },
  disconnect: { label: "Disconnect", good: "The pull-out is in.", bad: "The pull-out is out, sitting on top of the box.", isBad: (p) => p.disconnectOff },
  valves: { label: "Service valves", good: "Both stems are backed all the way out; caps on.", bad: "Caps on, but both stems are still seated: never opened.", isBad: (p) => p.valvesClosed },
  flares: { label: "Flare connections", good: "Clean and dry.", bad: "An oily, dusty film around the suction flare.", isBad: (p) => p.charge < 0.95 },
  filters: { label: "Filters", good: "The filters are clean.", bad: "The filters are matted with dust.", isBad: (p) => p.filterOpen < 0.6 },
  outdoorCoil: { label: "Outdoor coil", good: "You can see light through the fins.", bad: "The fins are packed with dirt and lint.", isBad: (p) => p.outdoorCoilOpen < 0.6 },
  louver: { label: "Louver vane", good: "The vane swings open when it runs.", bad: "The vane stays shut; the air comes straight down.", isBad: (p) => p.louverDead },
  remote: { label: "Remote screen", good: "Set to the mode you'd expect, at the set point.", bad: "The screen says DRY.", isBad: (p) => p.remoteMode !== "auto" },
  drain: { label: "Drain pan and line", good: "The pan drains freely.", bad: "The pan is brimming and the drain line is plugged with slime.", isBad: (p) => p.drainClogged },
  headTerminals: { label: "Wire colors at both terminal blocks", good: "S1, S2, S3 match end to end.", bad: "S2 and S3 colors are reversed at the head compared with outside.", isBad: (p) => p.s23Swapped },
};
export const msLook = (parts: MsParts, id: MsLookId) => (MS_LOOKS[id].isBad(parts) ? MS_LOOKS[id].bad : MS_LOOKS[id].good);

// ------------------------------------------------------------------- readings
export type MsTest =
  | { readonly tool: "volts" | "vdc" | "ohms"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: string }
  | { readonly tool: "pressure"; readonly port: "service" }
  | { readonly tool: "temperature"; readonly probe: MsProbe }
  | { readonly tool: "code"; readonly item: "lamp" | "led" }
  | { readonly tool: "look"; readonly item: MsLookId };

export function takeMsReading(s: MsState, parts: MsParts, test: MsTest): Value {
  switch (test.tool) {
    case "volts":
      return readMsVolts(s, parts, test.a, test.b);
    case "vdc":
      return readMsDc(s, parts, test.a, test.b);
    case "ohms":
      return readMsOhms(s, parts, test.a, test.b);
    case "amps":
      return readMsAmps(s, test.wire);
    case "pressure":
      return readGauge(s);
    case "temperature":
      return readProbe(s, test.probe);
    case "code":
      return test.item === "lamp" ? lampWords(s.lamp, powerOf(s, parts, s.ctl).indoorBoard) : ledWords(s.led);
    case "look":
      return msLook(parts, test.item);
  }
}

export const sameMsReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
      return Math.max(2, size * 0.04);
    // The serial signal jumps 10 to 20 V: DC readings are compared loosely.
    case "vdc":
      return Math.max(0.6, size * 0.35);
    case "ohms":
      return Math.max(0.3, size * 0.12);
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
export type MsSight = {
  readonly outdoorRunning: boolean;
  readonly outdoorFan: boolean;
  readonly indoorFan: boolean;
  /** The head's lamp: lit, blinking, or off. */
  readonly lamp: "lit" | "blinking" | "off";
  readonly dripping: boolean;
  readonly coldAir: boolean;
  readonly warmAir: boolean;
  readonly iced: boolean;
};

export function msSight(s: MsState, parts: MsParts): MsSight {
  const p = powerOf(s, parts, s.ctl);
  return {
    outdoorRunning: s.compRunning,
    outdoorFan: s.fanRpm > 200,
    indoorFan: s.indoorFanRpm > 200,
    lamp: s.lamp !== 0 ? "blinking" : p.indoorBoard && s.ctl.remoteOn ? "lit" : "off",
    dripping: s.water > 0.9,
    coldAir: s.indoorFanRpm > 200 && s.supplyAir < s.roomF - 8,
    warmAir: s.indoorFanRpm > 200 && s.supplyAir > s.roomF + 10,
    iced: s.frost > 0.6,
  };
}
const msSightKey = (x: MsSight) => `${+x.outdoorRunning}${+x.outdoorFan}${+x.indoorFan}${x.lamp[0]}${+x.dripping}${+x.coldAir}${+x.warmAir}${+x.iced}`;

// ------------------------------------------------------------------ the unit for the engine
export type MsCase = Case<MsFault>;
export const MS_CASES: readonly MsCase[] = MS_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(MS_CASES.map((c) => [c.id, c]));
const RUN_SECONDS = 420;

const MS_DEAD_TESTS: readonly MsTest[] = [
  { tool: "ohms", a: "CU", b: "CV" }, { tool: "ohms", a: "CV", b: "CW" }, { tool: "ohms", a: "CU", b: "CW" }, { tool: "ohms", a: "FU", b: "FV" },
  { tool: "ohms", a: "RV1", b: "RV2" }, { tool: "ohms", a: "LVR", b: "LVA" },
  { tool: "ohms", a: "TR1", b: "TR2" }, { tool: "ohms", a: "TI1", b: "TI2" }, { tool: "ohms", a: "TA1", b: "TA2" }, { tool: "ohms", a: "TD1", b: "TD2" }, { tool: "ohms", a: "TF1", b: "TF2" },
  { tool: "ohms", a: "IFU1", b: "IFU2" }, { tool: "ohms", a: "OFU1", b: "OFU2" },
  { tool: "ohms", a: "OS1", b: "IS1" }, { tool: "ohms", a: "OS2", b: "IS2" }, { tool: "ohms", a: "OS3", b: "IS3" },
];

export const MS_UNIT: LabUnit<MsState, MsParts, MsControls, MsTest, MsSight, MsFault, MsDiagnosis> = {
  start: (parts, controls) => startMs(parts, controls),
  step: (s, parts, controls, dt) => stepMs(s, parts, controls, dt),
  time: (s) => s.time,
  // The sight needs the parts (what's powered); the engine passes only the state, so the unit keeps them with it.
  sight: (s) => msSight(s, s.parts),
  sightKey: msSightKey,
  mark: (s, age) =>
    [
      age < 40 ? Math.floor(age / 2) : 20 + Math.floor(age / 20), s.compRunning, Math.round(s.compFreq / 10), Math.round(s.fanRpm / 200), Math.round(s.indoorFanRpm / 200),
      String(s.lamp), String(s.led), s.latched, Math.round(readGauge(s) / 6), Math.round(s.superheat / 3), Math.round(s.subcooling / 3), Math.round(s.supplyAir / 3),
      Math.round(s.dischargeF / 10), Math.round(s.bus / 20), Math.round(s.water * 5), Math.round(s.frost * 5), s.defrosting, JSON.stringify(s.ctl),
    ].join("|"),
  read: takeMsReading,
  readKey: () => null,
  same: sameMsReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.breaker, c.disconnect, c.remoteOn, c.mode, c.bridgeS2S3, [...c.lifted].sort(), c.outdoorF, c.roomF]),
  scenarios: (controls) => {
    const running: MsControls = { ...controls, breaker: true, disconnect: true, remoteOn: true };
    const on = controls.breaker && controls.disconnect;
    if (on && controls.remoteOn) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (on) return [{ first: controls, seconds: 20, noteFirst: true }, { first: running, seconds: 150, then: controls, more: 200, noteFirst: false }];
    // Power off: the bus takes a couple of minutes to bleed down before an ohmmeter can go on, so follow it that long.
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: 90, then: controls, more: 240, noteFirst: false }];
  },
  cases: MS_CASES,
  partsFor: (fault) => msPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  lockedOut: (s) => s.latched || s.tripped,
  deadTests: MS_DEAD_TESTS,
  // A blink code names a group of parts, never the part: a walkthrough still ends on a reading of the part itself.
  pointsAtGroup: (t) => t.tool === "code",
  // Disconnect pulled and the remote off; the part's connector off its board (the ohms model reads the part alone).
  deadControls: (c) => ({ ...c, disconnect: false, remoteOn: false, bridgeS2S3: false, lifted: [] }),
};

export const MS_EVIDENCE = evidenceFor(MS_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const V = (a: NodeId, b: NodeId): MsTest => ({ tool: "volts", a, b });
const D = (a: NodeId, b: NodeId): MsTest => ({ tool: "vdc", a, b });
export const MS_HINT_TESTS: readonly MsTest[] = [
  { tool: "code", item: "lamp" }, { tool: "code", item: "led" },
  V("DL1", "DL2"), V("DT1", "DT2"), V("OL1", "OL2"), V("OS1", "OS2"), V("IS1", "IS2"), V("IFU1", "IFU2"), V("OFU1", "OFU2"), V("RV1", "RV2"), V("CU", "CV"), V("FU", "FV"),
  D("OS3", "OS2"), D("IS3", "IS2"), D("BUSP", "BUSN"), D("IFV", "IFG"), D("IFS", "IFG"),
  D("TR1", "TR2"), D("TI1", "TI2"), D("TA1", "TA2"), D("TD1", "TD2"), D("TF1", "TF2"),
  { tool: "amps", wire: "compU" }, { tool: "amps", wire: "whip1" },
  { tool: "pressure", port: "service" },
  { tool: "temperature", probe: "vaporLine" }, { tool: "temperature", probe: "liquidLine" }, { tool: "temperature", probe: "supplyAir" }, { tool: "temperature", probe: "discharge" },
  ...(Object.keys(MS_LOOKS) as MsLookId[]).map((item): MsTest => ({ tool: "look", item })),
];

export { MS_WIRES };
export const msLiveAt = isMsLiveAt;
