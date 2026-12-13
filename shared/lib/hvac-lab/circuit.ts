/**
 * The training furnace's wiring, as a circuit that is solved, never scripted.
 *
 * ============ WHY A CIRCUIT AND NOT A TABLE OF READINGS ============
 * The lab lets a technician put two leads on any two terminals at any moment
 * of the cycle. A table of "expected readings" would be wrong somewhere, and
 * a tech who finds one wrong reading stops trusting the rest. So every wire,
 * connector, switch, coil and winding is a part here, a fault changes one
 * part, and every reading follows from the same solution of the whole
 * network: Kirchhoff's laws decide what the meter says.
 *
 * ============ WHERE THE WIRING COMES FROM ============
 * The circuit follows the wiring diagram in Goodman service manual
 * RS6621008 (GM9S80 single-stage 80% furnace), page 54:
 *  - transformer secondary -> pin 3 -> 3 A fuse -> pin 6 -> both rollout
 *    switches -> pin 12 -> the R bus. An open rollout therefore takes R away.
 *  - R bus -> pin 1 -> auxiliary limit -> primary limit -> pin 8 and the
 *    pressure switch common; pressure switch NO -> pin 5.
 *  - pin 8 -> the board's gas valve relay -> pin 10 -> gas valve -> pin 11.
 *    The valve's 24 V runs through the limits, so an open limit drops it out.
 *  - the 24 V common is bonded to the cabinet (page 30: "the common side of
 *    the secondary voltage (24 V) is cabinet grounded").
 *
 * ============ WHERE THE NUMBERS COME FROM ============
 * [M] = printed in the manual or a part's data sheet. [T] = typical, chosen
 * for this training furnace. Resistances of wires and contacts are [T].
 *
 * Pure module: no imports, no DOM. Runs in the browser and under node.
 */

export type NodeId = string;

/** Wires a technician could lift off a terminal, or a fault could break. */
export type WireId =
  | "line" | "neutral" | "ground" | "doorIn" | "doorOut"
  | "xfmrHot" | "xfmrNeutral" | "secRed" | "secBlue"
  | "rollIn" | "rollLink" | "rollOut"
  | "statR" | "statW" | "statC"
  | "limitIn" | "limitLink" | "limitOut" | "psC" | "psNO"
  | "indHot" | "indNeutral" | "ignHot" | "ignNeutral"
  | "valveHot" | "valveC" | "flameWire"
  | "blowerHot" | "blowerNeutral" | "tapWire" | "tapCom";

/** Everything that decides which paths exist right now. */
export type CircuitState = {
  /** Breaker and the switch on the side of the furnace. */
  readonly serviceSwitch: boolean;
  readonly doorSwitch: boolean;
  /** Hot and neutral swapped where the house wiring joins the furnace. */
  readonly reversed: boolean;
  readonly fuse: boolean;
  readonly rollout1: boolean;
  readonly rollout2: boolean;
  readonly statContact: boolean;
  readonly auxLimit: boolean;
  readonly primaryLimit: boolean;
  readonly pressureSwitch: boolean;
  /** The control board's relays. */
  readonly relayInducer: boolean;
  readonly relayIgniter: boolean;
  readonly relayValve: boolean;
  readonly relayBlowerTap: boolean;
  readonly primaryOpen: boolean;
  readonly secondaryOpen: boolean;
  /** R shorted to C inside the thermostat cable. */
  readonly cableShort: boolean;
  readonly igniterOpen: boolean;
  /** 0 cold, 1 at full heat: its resistance climbs as it heats. */
  readonly igniterHeat: number;
  readonly inducerOpen: boolean;
  /** "stopped" draws locked-rotor current when powered. */
  readonly inducerTurning: boolean;
  readonly valveCoilOpen: boolean;
  readonly blowerRunning: boolean;
  readonly blowerDead: boolean;
  readonly boardDead: boolean;
  /** The flame rod touching the cabinet (cracked porcelain). */
  readonly rodGrounded: boolean;
  readonly openWires: readonly WireId[];
};

/** Supply voltage with nothing running, at the panel [T]: inside the manual's 115 V +/-10%. */
export const LINE_VOLTS = 120.4;
/** Open-circuit secondary [T]: a 40 VA transformer that gives 24 V at its full 1.67 A. */
const SECONDARY_RATIO = 26.7 / 120;
const SECONDARY_OHMS = 1.6;

/** [M] Igniter part 0130F00008 reads 37 to 68 ohms at room temperature. */
export const IGNITER_COLD_OHMS = 52;
/** [T] About 0.75 A at full heat on 120 V. */
const IGNITER_HOT_OHMS = 160;
/** [M] White-Rodgers 36J: 0.28 A at 24 V, so about 86 ohms of impedance when energized. */
const VALVE_AC_OHMS = 86;
/** [T] The same coil on an ohmmeter. Coils read lower on DC than they act on AC. */
export const VALVE_DC_OHMS = 38;
const INDUCER_RUN_OHMS = 80; // [T] about 1.5 A running
const INDUCER_STALL_OHMS = 34; // [T] about 3.5 A stalled
export const INDUCER_DC_OHMS = 14; // [T]
const BLOWER_RUN_OHMS = 22; // [T] about 5.4 A on heat speed
const PRIMARY_DC_OHMS = 9; // [T]
export const SECONDARY_DC_OHMS = 0.9; // [T]

const WIRE = 0.03;
const CONTACT = 0.04;
const G: NodeId = "CHASSIS";

type Resistor = readonly [a: NodeId, b: NodeId, ohms: number, wire?: WireId];
type Source = { readonly a: NodeId; readonly b: NodeId; readonly volts?: number; readonly ohms: number; readonly from?: readonly [NodeId, NodeId, number] };
export type Network = { readonly resistors: readonly Resistor[]; readonly sources: readonly Source[] };

/**
 * The wire each terminal pair hangs on, with the colour the lab's furnace
 * uses. `ends` are the two terminals; lifting the wire opens it at both.
 */
export const WIRES: Readonly<Record<WireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  line: { ends: ["SW2", "JBL"], colour: "black", name: "Line wire to the junction box" },
  neutral: { ends: ["PANELN", "JBN"], colour: "white", name: "Neutral to the junction box" },
  ground: { ends: ["EARTH", G], colour: "green", name: "Equipment ground" },
  doorIn: { ends: ["JBL", "DS1"], colour: "black", name: "Junction box to door switch" },
  doorOut: { ends: ["DS2", "LINEH"], colour: "black", name: "Door switch to the board" },
  xfmrHot: { ends: ["XFMRH", "TP1"], colour: "black", name: "Transformer primary, hot" },
  xfmrNeutral: { ends: ["XFMRN", "TP2"], colour: "white", name: "Transformer primary, neutral" },
  secRed: { ends: ["TS1", "PIN3"], colour: "red", name: "Transformer 24 V to pin 3" },
  secBlue: { ends: ["TS2", "PIN7"], colour: "blue", name: "Transformer common to pin 7" },
  rollIn: { ends: ["PIN6", "RO1A"], colour: "purple", name: "Pin 6 to the rollout switches" },
  rollLink: { ends: ["RO1B", "RO2A"], colour: "pink", name: "Link between the rollout switches" },
  rollOut: { ends: ["RO2B", "PIN12"], colour: "purple", name: "Rollout switches to pin 12" },
  statR: { ends: ["R", "STR"], colour: "red", name: "Thermostat R wire" },
  statW: { ends: ["W", "STW"], colour: "white", name: "Thermostat W wire" },
  statC: { ends: ["C", "STC"], colour: "blue", name: "Thermostat C wire" },
  limitIn: { ends: ["PIN1", "AL1"], colour: "pink", name: "Pin 1 to the auxiliary limit" },
  limitLink: { ends: ["AL2", "PL1"], colour: "red", name: "Auxiliary limit to the primary limit" },
  limitOut: { ends: ["PL2", "PIN8"], colour: "red", name: "Primary limit to pin 8" },
  psC: { ends: ["PL2", "PSC"], colour: "gray", name: "Primary limit to pressure switch C" },
  psNO: { ends: ["PSNO", "PIN5"], colour: "yellow", name: "Pressure switch NO to pin 5" },
  indHot: { ends: ["INDH", "IM1"], colour: "black", name: "Inducer, hot" },
  indNeutral: { ends: ["IM2", "NEUT2"], colour: "white", name: "Inducer, neutral" },
  ignHot: { ends: ["IGNH", "IG1"], colour: "black", name: "Igniter, hot" },
  ignNeutral: { ends: ["IG2", "NEUT1"], colour: "white", name: "Igniter, neutral" },
  valveHot: { ends: ["PIN10", "GVH"], colour: "brown", name: "Pin 10 to the gas valve" },
  valveC: { ends: ["GVC", "PIN11"], colour: "gray", name: "Gas valve to pin 11" },
  flameWire: { ends: ["FSB", "FSR"], colour: "orange", name: "Flame sensor wire" },
  blowerHot: { ends: ["CIRCH", "BM1"], colour: "black", name: "Blower motor, hot" },
  blowerNeutral: { ends: ["BM2", "CIRCN"], colour: "white", name: "Blower motor, neutral" },
  tapWire: { ends: ["T5", "MT5"], colour: "yellow", name: "Blower speed tap wire" },
  tapCom: { ends: ["COM", "MTC"], colour: "red", name: "Blower tap common" },
};

/** Builds the network. `dc` swaps in what an ohmmeter sees instead of what 60 Hz sees. */
export function buildNetwork(s: CircuitState, dc: boolean): Network {
  const open = new Set<WireId>(s.openWires);
  const r: Resistor[] = [];
  const add = (a: NodeId, b: NodeId, ohms: number) => r.push([a, b, ohms]);
  const sw = (a: NodeId, b: NodeId, closed: boolean, ohms = CONTACT) => {
    if (closed) add(a, b, ohms);
  };
  const wire = (id: WireId, ohms = WIRE) => {
    if (!open.has(id)) r.push([WIRES[id].ends[0], WIRES[id].ends[1], ohms, id]);
  };

  // ---- 120 V: panel, service switch, junction box, door switch, board ----
  const hotIn = s.reversed ? "PANELN" : "PANELL";
  const neutralIn = s.reversed ? "PANELL" : "PANELN";
  sw(hotIn, "SW1", true, 0.05);
  sw("SW1", "SW2", s.serviceSwitch);
  wire("line");
  if (!open.has("neutral")) r.push([neutralIn, "JBN", WIRE, "neutral"]);
  wire("ground", 0.1);
  wire("doorIn");
  sw("DS1", "DS2", s.doorSwitch);
  wire("doorOut");
  add("JBN", "LINEN", WIRE);
  add("LINEH", "XFMRH", 0.005);
  add("LINEH", "CIRCH", 0.005);
  for (const n of ["XFMRN", "CIRCN", "NEUT1", "NEUT2"]) add("LINEN", n, 0.005);
  // Filter parts inside motors and the board tie both legs weakly to the
  // cabinet. With a good ground they do nothing; with the ground missing they
  // are why a meter finds a floating voltage on the cabinet.
  if (!dc) {
    add("LINEH", G, 1.2e6);
    add("LINEN", G, 1.2e6);
  }

  // ---- 120 V loads ----
  sw("LINEH", "INDH", s.relayInducer);
  wire("indHot");
  if (!s.inducerOpen) add("IM1", "IM2", dc ? INDUCER_DC_OHMS : s.inducerTurning ? INDUCER_RUN_OHMS : INDUCER_STALL_OHMS);
  wire("indNeutral");
  sw("LINEH", "IGNH", s.relayIgniter);
  wire("ignHot");
  if (!s.igniterOpen) add("IG1", "IG2", IGNITER_COLD_OHMS + (IGNITER_HOT_OHMS - IGNITER_COLD_OHMS) * s.igniterHeat);
  wire("ignNeutral");
  wire("blowerHot");
  // An ECM's electronics sit behind a rectifier: an ohmmeter sees nothing useful.
  if (!s.blowerDead) add("BM1", "BM2", dc ? 4.7e6 : s.blowerRunning ? BLOWER_RUN_OHMS : 2400);
  else add("BM1", "BM2", dc ? 4.7e6 : 2400);
  wire("blowerNeutral");

  // ---- Transformer ----
  wire("xfmrHot");
  wire("xfmrNeutral");
  if (!s.primaryOpen) add("TP1", "TP2", dc ? PRIMARY_DC_OHMS : 900);
  wire("secRed");
  wire("secBlue");
  const sources: Source[] = [{ a: "PANELL", b: "EARTH", volts: LINE_VOLTS, ohms: 0.12 }];
  add("PANELN", "EARTH", 0.02);
  if (!s.secondaryOpen) {
    if (dc) add("TS1", "TS2", SECONDARY_DC_OHMS);
    else if (!s.primaryOpen) sources.push({ a: "TS1", b: "TS2", ohms: SECONDARY_OHMS, from: ["TP1", "TP2", SECONDARY_RATIO] });
    else add("TS1", "TS2", SECONDARY_OHMS);
  }

  // ---- 24 V: fuse, rollouts, R ----
  add("PIN7", "C", 0.01);
  add("PIN11", "C", 0.01);
  add("COM", "C", 0.01);
  add("TS2", G, 0.05); // page 54: the green wire bonds the transformer's common to the cabinet
  if (!s.boardDead) add("PIN3", "C", dc ? 6800 : 120); // the board's own supply
  sw("PIN3", "PIN6", s.fuse, 0.02);
  wire("rollIn");
  sw("RO1A", "RO1B", s.rollout1);
  wire("rollLink");
  sw("RO2A", "RO2B", s.rollout2);
  wire("rollOut");
  add("PIN12", "R", 0.01);
  if (!s.boardDead) {
    // The board watches R through a resistor. It is why a blown fuse leaves
    // about 13 V between R and C instead of zero (manual page 40).
    add("PIN3", "R", 400);
    add("R", "C", 1500);
  }
  // Every input is tied to common through a resistor, and a resistor doesn't
  // care whether the board is alive: R to Y reads 24 volts on a dead one too.
  add("W", "C", 1500);
  add("PIN8", "C", 2700);
  add("PIN5", "C", 2700);
  add("Y", "C", 10000);
  add("G", "C", 10000);

  // ---- Thermostat ----
  wire("statR", 0.6);
  wire("statW", 0.6);
  wire("statC", 0.6);
  sw("STR", "STW", s.statContact, 0.08);
  add("STR", "STC", 1200); // what the thermostat itself uses
  add("Y", "STY", 0.6);
  add("G", "STG", 0.6);
  // The short is inside the cable, so it is still there with the wires lifted off the board.
  if (s.cableShort) add("STR", "STC", 0.7);

  // ---- Limits, pressure switch, gas valve ----
  sw("R", "PIN1", !s.boardDead);
  wire("limitIn");
  sw("AL1", "AL2", s.auxLimit);
  wire("limitLink");
  sw("PL1", "PL2", s.primaryLimit);
  wire("limitOut");
  wire("psC");
  sw("PSC", "PSNO", s.pressureSwitch);
  wire("psNO");
  sw("PIN8", "PIN10", s.relayValve);
  wire("valveHot");
  if (!s.valveCoilOpen) add("GVH", "GVC", dc ? VALVE_DC_OHMS : VALVE_AC_OHMS);
  wire("valveC");

  // ---- Flame rod and blower taps ----
  if (!s.boardDead && !dc) add("LINEH", "FSB", 2.2e6); // the sensing circuit is very weak on purpose
  wire("flameWire");
  if (s.rodGrounded) add("FSR", G, 0.4);
  // The manual draws the tap supply from R but also says the blower runs when
  // a rollout opens, which takes R away (page 34). What the furnace does wins.
  sw("PIN3", "T5", s.relayBlowerTap);
  wire("tapWire");
  wire("tapCom");
  add("MT5", "MTC", dc ? 5600 : 1800);
  return { resistors: r, sources };
}

/** Every terminal in the network, so a lead can sit on one that nothing feeds. */
const ALL_NODES: readonly NodeId[] = [
  ...new Set([
    ...Object.values(WIRES).flatMap((w) => w.ends),
    "PANELL", "PANELN", "EARTH", "SW1", "SW2", "LINEH", "LINEN", "XFMRH", "XFMRN", "CIRCH", "CIRCN", "NEUT1", "NEUT2",
    "INDH", "IGNH", "PIN3", "PIN6", "PIN7", "PIN10", "PIN11", "PIN12", "R", "W", "C", "Y", "G", "STY", "STG", "T5", "COM", "FSB", "FSR", G,
  ]),
];

/** Dense LU-free Gauss-Jordan. About 65 nodes, solved only when the circuit changes. */
function solveLinear(a: number[][], b: number[]): number[] {
  const n = b.length;
  for (let i = 0; i < n; i += 1) {
    let p = i;
    for (let k = i + 1; k < n; k += 1) if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k;
    if (p !== i) {
      [a[i], a[p]] = [a[p], a[i]];
      [b[i], b[p]] = [b[p], b[i]];
    }
    const d = a[i][i];
    for (let k = i + 1; k < n; k += 1) {
      const f = a[k][i] / d;
      if (f === 0) continue;
      for (let j = i; j < n; j += 1) a[k][j] -= f * a[i][j];
      b[k] -= f * b[i];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = b[i];
    for (let j = i + 1; j < n; j += 1) sum -= a[i][j] * x[j];
    x[i] = sum / a[i][i];
  }
  return x;
}

/** Meter input resistance: an ordinary field multimeter. */
const METER_OHMS = 10e6;

export type Solution = { readonly volts: Readonly<Record<NodeId, number>> };

function solve(net: Network, reference: NodeId, extra: readonly Resistor[], inject?: { readonly into: NodeId; readonly outOf: NodeId; readonly amps: number }): Record<NodeId, number> {
  const ids = ALL_NODES.filter((n) => n !== reference);
  const at = new Map(ids.map((n, i) => [n, i] as const));
  const n = ids.length;
  const a = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const b = new Array<number>(n).fill(0);
  // A trace of leakage keeps a terminal nothing feeds at a definite zero.
  for (let i = 0; i < n; i += 1) a[i][i] += 1e-10;
  const stamp = (p: NodeId, q: NodeId, g: number) => {
    const i = at.get(p);
    const j = at.get(q);
    if (i !== undefined) a[i][i] += g;
    if (j !== undefined) a[j][j] += g;
    if (i !== undefined && j !== undefined) {
      a[i][j] -= g;
      a[j][i] -= g;
    }
  };
  for (const [p, q, ohms] of net.resistors) stamp(p, q, 1 / ohms);
  for (const [p, q, ohms] of extra) stamp(p, q, 1 / ohms);
  for (const src of net.sources) {
    if (inject) continue; // an ohmmeter works on a dead circuit
    const g = 1 / src.ohms;
    stamp(src.a, src.b, g);
    const i = at.get(src.a);
    const j = at.get(src.b);
    if (src.volts !== undefined) {
      if (i !== undefined) b[i] += g * src.volts;
      if (j !== undefined) b[j] -= g * src.volts;
    } else if (src.from) {
      const [cp, cn, k] = src.from;
      const c = at.get(cp);
      const d = at.get(cn);
      const gk = g * k;
      if (i !== undefined) {
        if (c !== undefined) a[i][c] -= gk;
        if (d !== undefined) a[i][d] += gk;
      }
      if (j !== undefined) {
        if (c !== undefined) a[j][c] += gk;
        if (d !== undefined) a[j][d] -= gk;
      }
    }
  }
  if (inject) {
    const i = at.get(inject.into);
    const j = at.get(inject.outOf);
    if (i !== undefined) b[i] += inject.amps;
    if (j !== undefined) b[j] -= inject.amps;
  }
  const x = solveLinear(a, b);
  const out: Record<NodeId, number> = { [reference]: 0 };
  ids.forEach((id, i) => {
    out[id] = x[i];
  });
  return out;
}

/** The circuit with no meter on it: what the control board sees. */
export function solveCircuit(s: CircuitState): Solution {
  return { volts: solve(buildNetwork(s, false), "EARTH", []) };
}

/** AC volts between two terminals, with the meter's own 10 megohms in the circuit. */
export function readVolts(s: CircuitState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const v = solve(buildNetwork(s, false), "EARTH", [[a, b, METER_OHMS]]);
  return Math.abs(v[a] - v[b]);
}

/** Ohms between two terminals on a dead circuit. Infinity reads as OL. */
export function readOhms(s: CircuitState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const net = buildNetwork(s, true);
  const reached = new Set<NodeId>([a]);
  const next = [a];
  while (next.length) {
    const here = next.pop() as NodeId;
    for (const [p, q] of net.resistors) {
      const other = p === here ? q : q === here ? p : null;
      if (other && !reached.has(other)) {
        reached.add(other);
        next.push(other);
      }
    }
  }
  if (!reached.has(b)) return Infinity;
  const v = solve(net, b, [], { into: a, outOf: b, amps: 0.001 });
  const ohms = Math.abs(v[a] - v[b]) / 0.001;
  return ohms > 4e6 ? Infinity : ohms;
}

/** Amps through one wire, as a clamp meter around it would read. */
export function readAmps(s: CircuitState, wire: WireId): number {
  if (s.openWires.includes(wire)) return 0;
  const net = buildNetwork(s, false);
  const found = net.resistors.find((x) => x[3] === wire);
  if (!found) return 0;
  const v = solve(net, "EARTH", []);
  return Math.abs(v[found[0]] - v[found[1]]) / found[2];
}

/**
 * Is there voltage where an ohmmeter is about to go? Either lead to earth, or
 * between the two. The switch being off is not enough: the line side of the
 * switch stays hot, and with hot and neutral swapped so does the white wire.
 */
export function isLiveAt(s: CircuitState, a: NodeId, b: NodeId): boolean {
  const { volts } = solveCircuit(s);
  const x = volts[a] ?? 0;
  const y = volts[b] ?? 0;
  return Math.abs(x) > 3 || Math.abs(y) > 3 || Math.abs(x - y) > 3;
}
