/**
 * The IntelliPak as a lab unit: what a technician can see, look at, read and measure on its humidity loops, plugged
 * into the shared grading engine. Tools: AC volts (the 27 V into the power supply; DC reads almost nothing on it), DC
 * volts, a milliamp clamp for the 4-20 mA loops (a process clamp reads loop current without breaking the loop), ohms
 * with the power off, a hygrometer for the real outdoor and return humidity, the TD7's screens, and a look.
 *
 * Pure module.
 */
import { type Case, type LabUnit, type Value, evidenceFor, sameBy } from "@/shared/lib/hvac-lab/engine/evidence";
import { type NodeId, IP_WIRES, acBetween, branchMa, isAcNode, ohmsBetween } from "@/shared/lib/hvac-lab/ip/circuit";
import { type IpDiagnosis, type IpFault, IP_FAULTS, ipPartsFor } from "@/shared/lib/hvac-lab/ip/faults";
import { type Diag, type IpControls, type IpParts, type IpState, type IpWireId, circuitOf, startIp, stepIp } from "@/shared/lib/hvac-lab/ip/unit";

// --------------------------------------------------------------- looking at it
export type IpLookId = "terminals" | "switches" | "plug" | "conduit" | "board";
type Look = { readonly label: string; readonly isBad: (p: IpParts) => boolean; readonly good: string; readonly bad: (p: IpParts) => string };

const TERMINALS: Record<IpParts["landing"], string> = {
  right: "Blue on VIN+ (2), black on OUT 1 (3). VIN-, OUT 2 and the TEMP terminals are empty.",
  blackOnVinMinus: "Blue on VIN+ (2), black on VIN- (1). OUT 1 (3) is empty.",
  blackLoose: "Blue on VIN+ (2). OUT 1 is empty: the black is folded back in the box, its end stripped.",
  swapped: "Black on VIN+ (2), blue on OUT 1 (3).",
};
/** What a careful look shows: only what a person could see with the part in front of them. */
export const IP_LOOKS: Readonly<Record<IpLookId, Look>> = {
  terminals: { label: "The RHPX's terminal block", isBad: (p) => p.landing !== "right", good: TERMINALS.right, bad: (p) => TERMINALS[p.landing] },
  switches: {
    label: "The RHPX's DIP switches",
    isBad: (p) => p.voltageMode,
    good: "Switches 1 to 5 all OFF: imperial units, 4-20 mA output, % RH (the factory setting).",
    bad: () => "Switch 3 is ON (voltage output). 1, 2, 4 and 5 are OFF.",
  },
  plug: {
    label: "Plug 6XP100 / 6XJ100 (power off, unplugged)",
    isBad: (p) => p.pinOut,
    good: "Both pins sit flush and locked in each half.",
    bad: () => "Pin 1 (black 509) on the sensor's half has pushed back out of its cavity; it doesn't meet its socket.",
  },
  conduit: {
    label: "The sensor's wires where they leave the conduit",
    isBad: (p) => p.loopShorted,
    good: "The cable jacket is whole where it leaves the conduit.",
    bad: () => "The jacket is rubbed through on the conduit's cut end; bare copper on both wires shows.",
  },
  board: {
    label: "The humidity LLID 6KF20",
    isBad: () => false,
    good: "Its LED blinks steadily, and the plugs are seated. Nothing looks burned.",
    bad: () => "",
  },
};
export const ipLook = (s: IpState, id: IpLookId) => (IP_LOOKS[id].isBad(s.parts) ? IP_LOOKS[id].bad(s.parts) : IP_LOOKS[id].good);

// --------------------------------------------------------------- the TD7
/** The TD7's alarm text. [F] the outdoor one is what the owner's TD7 showed; [T] the return one follows its pattern. */
export const DIAG_NAMES: Readonly<Record<Diag, string>> = {
  oaHumidity: "Outdoor Air Humidity Source Failure",
  raHumidity: "Return Air Humidity Source Failure",
};
const CHANGEOVER: Record<IpState["changeover"], string> = { comparative: "comparative enthalpy", reference: "reference enthalpy", dryBulb: "dry bulb" };

export function modeWords(s: IpState): string {
  if (!s.powered) return "Off";
  if (s.phase === "booting") return "Starting up";
  if (!s.ctl.occupied) return "Unoccupied";
  if (s.econ && s.compressors) return "Economizing, with compressors";
  if (s.econ) return "Economizing";
  return s.compressors ? "Cooling" : "Fan only";
}
const dark = (s: IpState) => (!s.powered ? "The TD7 is dark." : s.phase === "booting" ? "The TD7 shows the controller starting up." : null);
export function alarmWords(s: IpState): string {
  const d = dark(s);
  if (d) return d;
  return `Active alarms: ${s.diags.length ? s.diags.map((x) => DIAG_NAMES[x]).join("; ") : "none"}.`;
}
export function statusWords(s: IpState): string {
  const d = dark(s);
  if (d) return d;
  const rh = (x: number | null) => (x === null ? "--" : `${x.toFixed(1)}%`);
  return `Outdoor Air Temperature ${s.outdoorF.toFixed(1)} F. Outdoor Air Relative Humidity Local ${rh(s.oaRhLocal)}. Return Air Relative Humidity Local ${rh(s.raRhLocal)}. Economizer ${s.econ ? "enabled" : "disabled"} (${CHANGEOVER[s.changeover]}), damper ${Math.round(s.damper * 100)}%. ${modeWords(s)}.`;
}
export function historyWords(s: IpState): string {
  const d = dark(s);
  if (d) return d;
  return s.history.length ? `Alarm history since power-up: ${s.history.map((x) => DIAG_NAMES[x]).join("; ")}.` : "Alarm history since power-up: none.";
}

// ------------------------------------------------------------------- readings
export type IpClamp = "c508a" | "c509a" | "c508b" | "c509b" | "c510";
export type IpProbe = "outdoor" | "return";
export type IpCodeItem = "alarms" | "status" | "history";
export type IpTest =
  | { readonly tool: "volts" | "vdc" | "ohms"; readonly a: NodeId; readonly b: NodeId }
  | { readonly tool: "amps"; readonly wire: IpClamp }
  | { readonly tool: "rh"; readonly probe: IpProbe }
  | { readonly tool: "code"; readonly item: IpCodeItem }
  | { readonly tool: "look"; readonly item: IpLookId };

const CLAMP_WIRE: Record<IpClamp, IpWireId> = { c508a: "w508a", c509a: "w509a", c508b: "w508b", c509b: "w509b", c510: "w510" };

export function readIpDc(s: IpState, a: NodeId, b: NodeId): number {
  if (isAcNode(a) || isAcNode(b)) {
    // A DC meter across AC reads its average, which is nothing.
    if (isAcNode(a) && isAcNode(b)) return 0;
  }
  const op = circuitOf(s, [a, b]);
  const v = (n: NodeId) => (isAcNode(n) ? 0 : (op.volts.get(n) ?? 0));
  return v(a) - v(b);
}
export function readIpAc(s: IpState, a: NodeId, b: NodeId): number {
  // DC on the AC setting reads almost nothing (a true-RMS meter on AC volts blocks DC).
  return acBetween(s.powered, a, b);
}
export function readIpMa(s: IpState, wire: IpClamp): number {
  return Math.abs(branchMa(circuitOf(s), CLAMP_WIRE[wire]));
}

export function takeIpReading(s: IpState, _parts: IpParts, test: IpTest): Value {
  switch (test.tool) {
    case "volts":
      return readIpAc(s, test.a, test.b);
    case "vdc":
      return readIpDc(s, test.a, test.b);
    case "ohms":
      return ohmsBetween(s.parts, s.ctl, test.a, test.b);
    case "amps":
      return readIpMa(s, test.wire);
    case "rh":
      return Math.round(test.probe === "outdoor" ? s.outdoorRh : s.roomRh);
    case "code":
      return test.item === "alarms" ? alarmWords(s) : test.item === "status" ? statusWords(s) : historyWords(s);
    case "look":
      return ipLook(s, test.item);
  }
}

export const sameIpReading = sameBy((tool, size) => {
  switch (tool) {
    case "volts":
    case "vdc":
      return Math.max(0.4, size * 0.04);
    case "ohms":
      return Math.max(0.5, size * 0.1);
    case "amps":
      return Math.max(0.15, size * 0.04);
    case "rh":
      return 3;
    default:
      return 0;
  }
});

// ------------------------------------------------------------------ what anyone sees, hears and feels
export type IpSight = {
  readonly on: boolean;
  /** An alarm on the touchscreen and the building automation, and how many. */
  readonly alarms: number;
  readonly damperOpen: boolean;
  readonly compressors: number;
  /** The building feels damp. */
  readonly clammy: boolean;
};
export function ipSight(s: IpState): IpSight {
  return { on: s.powered && s.phase === "running", alarms: s.diags.length, damperOpen: s.damper > 0.3, compressors: s.compressors, clammy: s.roomRh > s.insideRh + 8 };
}
const ipSightKey = (x: IpSight) => `${+x.on}${x.alarms}${+x.damperOpen}${x.compressors}${+x.clammy}`;

// ------------------------------------------------------------------ the unit for the engine
export type IpCase = Case<IpFault>;
export const IP_CASES: readonly IpCase[] = IP_FAULTS.map((f) => ({ ...f, of: f }));
const casesById = new Map(IP_CASES.map((c) => [c.id, c]));
/** Start-up, a diagnostic 10 seconds later, a compressor stage a minute, and a foggy morning's damp air taking 20 minutes to show. */
export const RUN_SECONDS = 1500;

/** Wires touching either terminal: lifted for an ohms reading. */
export const ipWiresAt = (...nodes: readonly NodeId[]) => (Object.keys(IP_WIRES) as IpWireId[]).filter((w) => IP_WIRES[w].ends.some((n) => nodes.includes(n)));

/** End to end on each wire, and the plug's pins, power off with the wire lifted at both ends. */
const IP_DEAD_TESTS: readonly IpTest[] = [
  { tool: "ohms", a: "J52", b: "PJ2" }, { tool: "ohms", a: "J41", b: "PJ1" }, { tool: "ohms", a: "PJ1", b: "PP1" }, { tool: "ohms", a: "PJ2", b: "PP2" },
  { tool: "ohms", a: "PP2", b: "SVP" }, { tool: "ohms", a: "PP1", b: "SO1" }, { tool: "ohms", a: "PP1", b: "PP2" }, { tool: "ohms", a: "J53", b: "RP" }, { tool: "ohms", a: "RM", b: "J43" },
];
export const IP_UNIT: LabUnit<IpState, IpParts, IpControls, IpTest, IpSight, IpFault, IpDiagnosis> = {
  start: (parts, controls) => startIp(parts, controls),
  step: (s, parts, controls, dt) => stepIp(s, parts, controls, dt),
  time: (s) => s.time,
  sight: ipSight,
  sightKey: ipSightKey,
  mark: (s, age) =>
    [age < 60 ? Math.floor(age / 3) : 20 + Math.floor(age / 30), s.phase, s.diags.join(","), s.history.length, s.econ, s.compressors, Math.round(s.damper * 10), Math.round(s.oaMa), Math.round(s.raMa), Math.round(s.roomRh / 4), s.changeover, JSON.stringify(s.ctl)].join("|"),
  read: takeIpReading,
  readKey: () => null,
  same: sameIpReading,
  isLook: (t) => t.tool === "look",
  controlsKey: (c) => JSON.stringify([c.power, c.occupied, [...c.lifted].sort(), c.outdoorF, c.outdoorRh, c.insideF, c.insideRh]),
  scenarios: (controls) => {
    const running: IpControls = { ...controls, power: true, occupied: true };
    if (controls.power && controls.occupied) return [{ first: controls, seconds: RUN_SECONDS, noteFirst: true }];
    if (controls.power) return [{ first: controls, seconds: 90, noteFirst: true }, { first: running, seconds: RUN_SECONDS, then: controls, more: 60, noteFirst: false }];
    return [{ first: controls, seconds: 3, noteFirst: true }, { first: running, seconds: RUN_SECONDS, then: controls, more: 10, noteFirst: false }];
  },
  cases: IP_CASES,
  partsFor: (fault) => ipPartsFor(fault ? (casesById.get(fault.id) ?? fault) : null),
  lockedOut: () => false,
  deadTests: IP_DEAD_TESTS,
  // The TD7 names the sensor, not what's wrong with it: a walkthrough still ends on a reading of the loop itself.
  pointsAtGroup: (t) => t.tool === "code",
  // The control power off; an ohms reading across a wire or a pin reads it lifted off everything else (circuit.ts).
  deadControls: (c) => ({ ...c, power: false, lifted: [] }),
};

export const IP_EVIDENCE = evidenceFor(IP_UNIT);

// ------------------------------------------------------------------ the tests the hints may suggest
const D = (a: NodeId, b: NodeId): IpTest => ({ tool: "vdc", a, b });
export const IP_HINT_TESTS: readonly IpTest[] = [
  { tool: "code", item: "alarms" }, { tool: "code", item: "status" }, { tool: "code", item: "history" },
  { tool: "volts", a: "TA", b: "TB" },
  D("PS24", "PSG"), D("J52", "JG"), D("J53", "JG"), D("J41", "JG"), D("J43", "JG"),
  D("PJ2", "JG"), D("PJ1", "JG"), D("PP2", "JG"), D("PP1", "JG"),
  D("SVP", "SO1"), D("SVP", "SVM"), D("SVP", "JG"), D("SO1", "JG"), D("RP", "RM"), D("RM", "JG"),
  { tool: "amps", wire: "c508a" }, { tool: "amps", wire: "c509a" }, { tool: "amps", wire: "c508b" }, { tool: "amps", wire: "c509b" }, { tool: "amps", wire: "c510" },
  { tool: "rh", probe: "outdoor" }, { tool: "rh", probe: "return" },
  ...(Object.keys(IP_LOOKS) as IpLookId[]).map((item): IpTest => ({ tool: "look", item })),
];
