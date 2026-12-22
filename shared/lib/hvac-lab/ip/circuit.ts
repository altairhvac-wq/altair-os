/**
 * The IntelliPak's humidity loops as a circuit, solved for every meter reading (unit.ts runs the controller).
 *
 * From wiring diagram 12134373 (air handler controls #3) [W]: power supply 6TA4 makes +24 V DC from 27 V AC. The
 * humidity LLID 6KF20 feeds each two-wire sensor from J5 "24VDC" and reads its current back on J4 "4-20mA":
 * - 6BM1, the outdoor air humidity sensor: + on blue 508 (508A board to plug, 508B plug to sensor), - on black 509
 *   (509B sensor to plug, 509A plug to J4-1); plug 6XP100 / 6XJ100 pins 2 (blue) and 1 (black). J5-2 feeds it.
 * - 6BM2, the return air humidity sensor: blue 510 from J5-3, black 511 back to J4-3 (its own plug, 6XP101).
 * The replacement outdoor sensor is a Dwyer RHPX [D]: in 4-20 mA mode a two-wire device between VIN+ and OUT 1, at
 * least 10 V across it, VIN- unused (Figure 1 of its guide).
 *
 * [T] for this training unit (none of the documents print them): J4's input resistance (250 ohms), the board's J5
 * output protection (20 ohms), the sensor wires (about 2 ohms a run), and an unpowered or reversed transmitter looking
 * like about a megohm. The RHPX's draw with its supply landed across VIN+ and VIN- is not printed either: here it is a
 * steady 2 mA, which is no signal at all.
 *
 * Nodes (DC, common to GND, the panel's DC common):
 * - PS24, PSG: 6TA4's +24 VDC and GND out. TA, TB, TG: 6TA4 J2's 27 V AC in (A, B) and its ground.
 * - J52, J53: 6KF20 J5 pins 2 and 3 (24 V out to the outdoor and return sensors). J41, J43: J4 pins 1 and 3 (the
 *   inputs). JG: the board's GND pin.
 * - PJ1, PJ2: the plug's board half (6XJ100) pins 1 and 2. PP1, PP2: its sensor half (6XP100).
 * - SVP, SVM, SO1: the RHPX's VIN+, VIN-, OUT 1. RP, RM: the return sensor's + and -.
 *
 * Pure module.
 */
import { type Branch, type Complex, abs, c, solveNet } from "@/shared/lib/hvac-lab/ac/phasor";
import type { IpControls, IpParts, IpWireId } from "@/shared/lib/hvac-lab/ip/unit";

export type NodeId = string;

/** The wires a tech can lift or find open, with where they land. The outdoor sensor's ends move with how it's landed. */
export const IP_WIRES: Readonly<Record<IpWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  w508a: { ends: ["J52", "PJ2"], colour: "blue", name: "508A, blue: J5-2 to the plug" },
  w509a: { ends: ["J41", "PJ1"], colour: "black", name: "509A, black: the plug to J4-1" },
  w508b: { ends: ["PP2", "SVP"], colour: "blue", name: "508B, blue: the plug to the outdoor sensor" },
  w509b: { ends: ["PP1", "SO1"], colour: "black", name: "509B, black: the outdoor sensor to the plug" },
  w510: { ends: ["J53", "RP"], colour: "blue", name: "510, blue: J5-3 to the return sensor" },
  w511: { ends: ["RM", "J43"], colour: "black", name: "511, black: the return sensor to J4-3" },
};

// [T] the training unit's values
export const PS_VOLTS = 24.2;
const PS_OHMS = 0.4;
export const J5_OHMS = 20;
export const INPUT_OHMS = 250;
const WIRE_OHMS = 1.1;
const OFF_OHMS = 1e6;
const METER_OHMS = 1e7;
/** Below this across it, a 4-20 mA transmitter can't regulate [D: 10-35 V DC]. */
export const MIN_VOLTS = 10;
/** What an RHPX draws with its supply across VIN+ and VIN- and nothing on OUT 1 [T]. */
export const QUIESCENT_MA = 2;
export const VAC_27 = 27.4;

/** Where each of the outdoor sensor's wires lands (the blue on VIN+ and the black on OUT 1 when it's right). */
export function landingOf(p: IpParts): { readonly blue: NodeId | null; readonly black: NodeId | null } {
  switch (p.landing) {
    case "right":
      return { blue: "SVP", black: "SO1" };
    case "blackOnVinMinus":
      return { blue: "SVP", black: "SVM" };
    case "blackLoose":
      return { blue: "SVP", black: null };
    case "swapped":
      return { blue: "SO1", black: "SVP" };
  }
}

type Edge = { readonly a: NodeId; readonly b: NodeId; readonly ohms: number; readonly tag?: string };

/** The fixed part of the network: the supply, the board, the wires and the plug, as the parts and the controls leave them. */
function wiring(parts: IpParts, ctl: IpControls, live: boolean): Edge[] {
  const e: Edge[] = [];
  const wire = (w: IpWireId, a: NodeId | null, b: NodeId | null) => {
    if (!a || !b || parts.openWires.includes(w) || ctl.lifted.includes(w)) return;
    e.push({ a, b, ohms: WIRE_OHMS, tag: w });
  };
  e.push({ a: "PSG", b: "GND", ohms: 0.01 }, { a: "JG", b: "GND", ohms: 0.01 }, { a: "TG", b: "GND", ohms: 0.01 });
  // The board: each J5 pin through its protection from the 24 V bus; each J4 input to GND.
  if (!parts.board24Dead) {
    e.push({ a: "PS24", b: "J52", ohms: J5_OHMS, tag: "j52" }, { a: "PS24", b: "J53", ohms: J5_OHMS, tag: "j53" });
  }
  e.push({ a: "J41", b: "GND", ohms: INPUT_OHMS, tag: "in1" }, { a: "J43", b: "GND", ohms: INPUT_OHMS, tag: "in3" });
  // The outdoor sensor's run, through the plug.
  const land = landingOf(parts);
  wire("w508a", "J52", "PJ2");
  wire("w509a", "J41", "PJ1");
  e.push({ a: "PJ2", b: "PP2", ohms: 0.01, tag: "pin2" });
  if (!parts.pinOut) e.push({ a: "PJ1", b: "PP1", ohms: 0.01, tag: "pin1" });
  wire("w508b", "PP2", land.blue);
  wire("w509b", "PP1", land.black);
  // The two wires rubbed through to each other in the conduit, on the sensor side of the plug.
  if (parts.loopShorted) e.push({ a: "PP2", b: "PP1", ohms: 0.3, tag: "short" });
  wire("w510", "J53", "RP");
  wire("w511", "RM", "J43");
  void live;
  return e;
}

const toBranches = (edges: readonly Edge[]): Branch[] => edges.map((x) => ({ a: x.a, b: x.b, z: c(x.ohms), tag: x.tag }));
const supplyOn = (on: boolean) => (on ? [{ node: "PS24", volts: c(PS_VOLTS), ohms: PS_OHMS }] : []);

/** What a two-wire transmitter does between two nodes: a current it holds when it has the volts, or a megohm when it can't. */
type Draw = { readonly a: NodeId; readonly b: NodeId; readonly ma: number | null };

/**
 * The operating point: each transmitter's resistance, found from the rest of the circuit's Thevenin equivalent at its
 * terminals (it holds its current when it has at least MIN_VOLTS left; otherwise it's off). Two passes, since the two
 * sensors share the 24 V supply.
 */
function devices(edges: readonly Edge[], on: boolean, draws: readonly Draw[]): Edge[] {
  let fixed: Edge[] = draws.map((d) => ({ a: d.a, b: d.b, ohms: d.ma === null ? OFF_OHMS : 1000 }));
  for (let pass = 0; pass < 2; pass += 1) {
    fixed = draws.map((d, i) => {
      if (d.ma === null) return { a: d.a, b: d.b, ohms: OFF_OHMS };
      const others = fixed.filter((_, j) => j !== i);
      const net = { branches: toBranches([...edges, ...others]), supplies: supplyOn(on) };
      const v = (load: number) => {
        const m = solveNet(net, "GND", [{ a: d.a, b: d.b, z: c(load) }]);
        return (m.get(d.a)?.re ?? 0) - (m.get(d.b)?.re ?? 0);
      };
      const open = v(1e9);
      const loaded = v(1000);
      const rth = loaded > 1e-6 ? 1000 * (open / loaded - 1) : Infinity;
      const amps = d.ma / 1000;
      const left = open - amps * rth;
      return { a: d.a, b: d.b, ohms: Number.isFinite(rth) && left >= MIN_VOLTS ? left / amps : OFF_OHMS };
    });
  }
  return fixed;
}

/** The transmitters as these parts make them: what each one holds when it has the volts. */
function draws(parts: IpParts, outdoorMa: number, returnMa: number): Draw[] {
  const out: Draw[] = [];
  // The RHPX: a 4-20 mA transmitter from VIN+ to OUT 1 when its switch 3 is off [D]; reversed, in voltage mode or
  // dead, it passes nothing. With its supply across VIN+ and VIN- it draws a little to run itself [T].
  const working = parts.oaSensor !== "dead" && !parts.voltageMode;
  out.push({ a: "SVP", b: "SO1", ma: working ? outdoorMa : null });
  out.push({ a: "SVP", b: "SVM", ma: parts.oaSensor !== "dead" ? QUIESCENT_MA : null });
  out.push({ a: "RP", b: "RM", ma: parts.raDead ? null : returnMa });
  return out;
}

export type IpOperating = { readonly volts: ReadonlyMap<NodeId, number>; readonly edges: readonly Edge[] };

const cache = new Map<string, IpOperating>();
/** The whole network solved, with the meter's leads (if any) across two nodes. */
export function operate(parts: IpParts, ctl: IpControls, on: boolean, outdoorMa: number, returnMa: number, meter?: readonly [NodeId, NodeId]): IpOperating {
  const key = JSON.stringify([parts, ctl.lifted, on, Math.round(outdoorMa * 50), Math.round(returnMa * 50), meter ?? null]);
  const hit = cache.get(key);
  if (hit) return hit;
  const edges = wiring(parts, ctl, on);
  const all = [...edges, ...devices(edges, on, draws(parts, outdoorMa, returnMa))];
  const extra: Branch[] = meter ? [{ a: meter[0], b: meter[1], z: c(METER_OHMS) }] : [];
  const m = solveNet({ branches: toBranches(all), supplies: supplyOn(on) }, "GND", extra);
  const volts = new Map<NodeId, number>();
  for (const [k, v] of m) volts.set(k, v.re);
  const out = { volts, edges: all };
  if (cache.size > 4000) cache.clear();
  cache.set(key, out);
  return out;
}

/** Current through a tagged branch (mA), from its first end to its second. */
export function branchMa(op: IpOperating, tag: string): number {
  const e = op.edges.find((x) => x.tag === tag);
  if (!e) return 0;
  return (((op.volts.get(e.a) ?? 0) - (op.volts.get(e.b) ?? 0)) / e.ohms) * 1000;
}

/** The current each input reads (mA). */
export function inputMa(op: IpOperating): { readonly oa: number; readonly ra: number } {
  return { oa: ((op.volts.get("J41") ?? 0) / INPUT_OHMS) * 1000, ra: ((op.volts.get("J43") ?? 0) / INPUT_OHMS) * 1000 };
}

// ------------------------------------------------------------------ AC: the 27 V into the power supply
const AC_NODES = new Set(["TA", "TB"]);
export const isAcNode = (n: NodeId) => AC_NODES.has(n);
/** 27 V AC across J2's A and B when the control power is on [W]; each half to ground is half of it (centre-referenced [T]). */
export function acVolts(on: boolean, n: NodeId): Complex {
  if (!on) return c(0);
  if (n === "TA") return c(VAC_27 / 2);
  if (n === "TB") return c(-VAC_27 / 2);
  return c(0);
}
export const acBetween = (on: boolean, a: NodeId, b: NodeId) => abs({ re: acVolts(on, a).re - acVolts(on, b).re, im: 0 });

// ------------------------------------------------------------------ the ohmmeter (power off)
/** Power off, the transmitters are passive: their terminals read like a couple of megohms each way [T]. */
const PASSIVE: readonly Edge[] = [
  { a: "SVP", b: "SO1", ohms: 2.2e6 }, { a: "SVP", b: "SVM", ohms: 2.2e6 }, { a: "RP", b: "RM", ohms: 2.2e6 },
  // The supply's output, off (its filter and bleed), and 1T2's secondary through J2 [T].
  { a: "PS24", b: "PSG", ohms: 4700 }, { a: "TA", b: "TB", ohms: 1.8 },
];

/**
 * Ohms between two terminals, power off. Across one wire, a plug pin or the pair, it reads just that, the way a tech
 * reads it with the wire lifted off everything else at both ends. Between terminals nothing joins directly, it reads
 * the whole circuit as it's wired (with any lifted wires off).
 */
export function ohmsBetween(parts: IpParts, ctl: IpControls, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const joins = (x: Edge) => (x.a === a && x.b === b) || (x.a === b && x.b === a);
  const all = [...wiring(parts, { ...ctl, lifted: [] }, false), ...PASSIVE];
  const direct = all.filter(joins);
  // A wire or a pin that's open still "joins" its two ends on paper: whether it's there decides the reading.
  const onPaper = new Set(["J52|PJ2", "J41|PJ1", "PJ1|PP1", "PJ2|PP2", "PP1|PP2", "J53|RP", "RM|J43", "PP2|SVP", "PP1|SO1", "PP2|SO1", "PP1|SVP", "PP1|SVM"]);
  const isolated = direct.length > 0 || onPaper.has(`${a}|${b}`) || onPaper.has(`${b}|${a}`);
  const edges = isolated ? direct : [...wiring(parts, ctl, false), ...PASSIVE];
  const reached = new Set([a]);
  const next = [a];
  while (next.length) {
    const here = next.pop() as NodeId;
    for (const x of edges) {
      const other = x.a === here ? x.b : x.b === here ? x.a : null;
      if (other && !reached.has(other)) { reached.add(other); next.push(other); }
    }
  }
  if (!reached.has(b)) return Infinity;
  const v = solveNet({ branches: toBranches(edges), supplies: [] }, b, [{ a, b, z: c(1e9), emf: c(1e6) }]);
  const ohms = abs(v.get(a) ?? c(0)) / 1e-3;
  return ohms > 4e6 ? Infinity : ohms;
}

export const IP_NODES = ["PS24", "PSG", "TA", "TB", "TG", "J52", "J53", "J41", "J43", "JG", "PJ1", "PJ2", "PP1", "PP2", "SVP", "SVM", "SO1", "RP", "RM", "GND"] as const;
