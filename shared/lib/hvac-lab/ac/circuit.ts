/**
 * The training air conditioner's wiring, solved as a real alternating-current circuit (phasor.ts).
 *
 * ============ THE WIRING ============
 * A standard residential split system, single phase 208/230 V, as drawn on the wiring diagram inside every
 * single-pole-contactor condenser [M: the typical "COMP / FAN / CAP / CONT" diagram, e.g. Goodman GSX13 series]:
 *  - Panel: L1 and L2, 120 V each to ground and 240 V apart, through a 2-pole breaker to the disconnect at the
 *    house, through its two fuses, and down the whip to the contactor's line side.
 *  - Single-pole contactor: L1 is switched (L1 -> T1); L2 runs straight through the shunt bar, so L2 is live at
 *    the unit whenever the disconnect is in. A technician has to know that.
 *  - T1 -> compressor C and the fan's common lead. L2 -> the capacitor's C terminal -> compressor R and the fan's
 *    run lead. Capacitor HERM -> compressor S. Capacitor FAN -> the fan's start lead.
 *  - Inside the compressor: C -> internal overload -> the run winding to R and the start winding to S.
 *  - 24 V: the furnace's transformer -> its 3 A fuse -> R -> thermostat -> Y and G. G runs the indoor blower.
 *    Y goes through the drain pan's float switch, out to the condenser, through the low and the high pressure
 *    switches to the contactor coil, and back on C. C is bonded to the cabinets.
 *
 * ============ WHERE THE NUMBERS COME FROM ============
 * [M] printed on the nameplate or a part (RLA 16, LRA 82, fan FLA 1.2, capacitor 45 + 5 uF, 3 A fuse).
 * [T] typical for this size of equipment, chosen for this training unit.
 *
 * Pure module.
 */
import { type Branch, type Complex, type Net, type NodeId, abs, branchCurrent, c, capacitor, mul, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";

export type { NodeId } from "@/shared/lib/hvac-lab/ac/phasor";

/** Wires a fault can break or a technician can lift. */
export type AcWireId =
  | "feed1" | "feed2" | "whip1" | "whip2" | "ground"
  | "compC" | "compR" | "compS" | "capC" | "fanCom" | "fanRun" | "fanStart"
  | "statR" | "statY" | "statG" | "statC" | "floatIn" | "outY" | "outC" | "lpsOut" | "hpsOut"
  | "blowerHot";

export const AC_WIRES: Readonly<Record<AcWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  feed1: { ends: ["BK1", "DL1"], colour: "black", name: "L1 from the breaker to the disconnect" },
  feed2: { ends: ["BK2", "DL2"], colour: "red", name: "L2 from the breaker to the disconnect" },
  whip1: { ends: ["DT1", "CL1"], colour: "black", name: "L1 down the whip to the contactor" },
  whip2: { ends: ["DT2", "CL2"], colour: "red", name: "L2 down the whip to the contactor" },
  ground: { ends: ["OCHASSIS", "EARTH"], colour: "green", name: "Equipment ground" },
  compC: { ends: ["CT1", "COMPC"], colour: "black", name: "Contactor T1 to compressor C" },
  compR: { ends: ["CAPC", "COMPR"], colour: "red", name: "Capacitor C to compressor R" },
  compS: { ends: ["CAPH", "COMPS"], colour: "yellow", name: "Capacitor HERM to compressor S" },
  capC: { ends: ["CT2", "CAPC"], colour: "red", name: "Contactor L2 to capacitor C" },
  fanCom: { ends: ["CT1", "FANCOM"], colour: "black", name: "Contactor T1 to the fan's common" },
  fanRun: { ends: ["CAPC", "FANRUN"], colour: "white", name: "Capacitor C to the fan's run lead" },
  fanStart: { ends: ["CAPF", "FANSTART"], colour: "brown", name: "Capacitor FAN to the fan's start lead" },
  statR: { ends: ["RBUS", "STR"], colour: "red", name: "Thermostat R" },
  statY: { ends: ["STY", "FY"], colour: "yellow", name: "Thermostat Y to the furnace" },
  statG: { ends: ["STG", "FG"], colour: "green", name: "Thermostat G to the furnace" },
  statC: { ends: ["STC", "EARTH"], colour: "blue", name: "Thermostat C" },
  floatIn: { ends: ["FY", "FS1"], colour: "yellow", name: "Y to the float switch" },
  outY: { ends: ["FS2", "OY"], colour: "yellow", name: "Y out to the condenser" },
  outC: { ends: ["OC", "EARTH"], colour: "blue", name: "C back from the condenser" },
  lpsOut: { ends: ["LP2", "HP1"], colour: "yellow", name: "Low pressure switch to high pressure switch" },
  hpsOut: { ends: ["HP2", "CC1"], colour: "yellow", name: "High pressure switch to the contactor coil" },
  blowerHot: { ends: ["BRLY", "BLWC"], colour: "blue", name: "Blower relay to the blower's cooling tap" },
};

/** What a motor is doing: decides the impedance it shows the circuit. */
export type Motion = "stopped" | "running";

/** Everything that decides which paths exist right now (from the unit's state and parts). */
export type AcCircuitState = {
  readonly breaker: boolean;
  /** Pull-out in, and each fuse whole. */
  readonly disconnect: boolean;
  readonly fuse1: boolean;
  readonly fuse2: boolean;
  /** The contactor's L1 contact, and its resistance (pitted contacts are not zero). */
  readonly contactClosed: boolean;
  readonly contactOhms: number;
  readonly coilOpen: boolean;
  readonly overloadClosed: boolean;
  readonly startWindingOpen: boolean;
  readonly compGrounded: boolean;
  readonly compMotion: Motion;
  /** 1 at the nameplate's design load; the running winding draws more as head pressure climbs. */
  readonly compLoad: number;
  readonly hermUf: number;
  readonly fanUf: number;
  readonly fanMotion: Motion;
  readonly fanWindingOpen: boolean;
  readonly lowFuse: boolean;
  readonly statY: boolean;
  readonly statG: boolean;
  readonly floatClosed: boolean;
  readonly lpsClosed: boolean;
  readonly hpsClosed: boolean;
  /** The Y wire's insulation rubbed through on the condenser's cabinet. */
  readonly yGrounded: boolean;
  readonly blowerRelay: boolean;
  readonly blowerOpen: boolean;
  readonly openWires: readonly AcWireId[];
};

/** [T] 120.6 V per leg at the panel: 241 V across. */
export const LEG_VOLTS = 120.6;
/** [T] The furnace transformer's open-circuit secondary. */
const SECONDARY_VOLTS = 26.7;
const SECONDARY_OHMS = 1.6;
const WIRE = 0.02;
const CONTACT = 0.015;
const METER_OHMS = 10e6;

/** [T] Windings on an ohmmeter (a 3-ton scroll and a 1/4 hp PSC fan). */
export const COMP_RUN_DC = 0.8;
export const COMP_START_DC = 2.1;
export const FAN_MAIN_DC = 17;
export const FAN_AUX_DC = 29;
export const COIL_DC = 12;
/** [M] 3 A low-voltage fuse; [T] blower relay coil, contactor coil and blower motor on AC. */
const COIL_Z = c(55, 65);
const BOARD_RELAY_Z = c(110, 40);
const BLOWER_Z = c(26, 14);
/** [T] Running and locked-rotor impedances. LRA 82 [M] at 241 V is about 2.9 ohms. */
const COMP_RUN_Z = c(18, 8.8);
const COMP_LOCKED_Z = c(1.45, 2.55);
const COMP_AUX_RUN_Z = c(4.5, 5.5);
const COMP_AUX_LOCKED_Z = c(2.6, 2.4);
const FAN_RUN_Z = c(205, 135);
const FAN_LOCKED_Z = c(62, 58);
const FAN_AUX_RUN_Z = c(70, 60);
const FAN_AUX_LOCKED_Z = c(40, 35);
/**
 * [T] A running PSC motor induces a voltage in its start winding: about this times the run winding's voltage, a
 * quarter cycle behind. It is what puts about 1.3 to 1.4 times line voltage across a run capacitor while the motor runs.
 */
const COMP_TURNS = -0.75;
const FAN_TURNS = -0.6;
/** [T] A grounded winding to the shell. */
const GROUND_FAULT_OHMS = 1.2;

const live = (s: AcCircuitState, w: AcWireId) => !s.openWires.includes(w);

/** The network: dc = an ohmmeter's view (no sources, capacitors open, windings at their resistance). */
function buildNet(s: AcCircuitState, dc: boolean, emf: { readonly comp: Complex; readonly fan: Complex } | null): Net {
  const br: Branch[] = [];
  const r = (a: NodeId, b: NodeId, ohms: number, tag?: string) => br.push({ a, b, z: c(ohms), tag });
  const wire = (w: AcWireId) => {
    if (live(s, w)) r(AC_WIRES[w].ends[0], AC_WIRES[w].ends[1], WIRE, w);
  };
  for (const w of Object.keys(AC_WIRES) as AcWireId[]) wire(w);

  // The panel and the disconnect.
  if (s.breaker) {
    r("P1", "BK1", CONTACT, "breaker1");
    r("P2", "BK2", CONTACT, "breaker2");
  }
  if (s.disconnect && s.fuse1) r("DL1", "DT1", CONTACT, "fuse1");
  if (s.disconnect && s.fuse2) r("DL2", "DT2", CONTACT, "fuse2");
  // The cabinet's metal ties the disconnect box, whip conduit and condenser together.
  r("DCHASSIS", "OCHASSIS", WIRE);

  // The contactor: L1 switched, L2 straight through on the shunt bar.
  if (s.contactClosed) r("CL1", "CT1", s.contactOhms, "contact");
  r("CL2", "CT2", CONTACT, "bar");

  // The capacitor: two sections sharing C. On an ohmmeter a capacitor charges and then reads open.
  if (!dc) {
    if (s.hermUf > 0.05) br.push({ a: "CAPH", b: "CAPC", z: capacitor(s.hermUf), tag: "herm" });
    if (s.fanUf > 0.05) br.push({ a: "CAPF", b: "CAPC", z: capacitor(s.fanUf), tag: "fanCap" });
  }

  // The compressor: C through the internal overload to the windings.
  if (s.overloadClosed) r("COMPC", "CINT", CONTACT, "overload");
  const compRun = s.compMotion === "running";
  br.push({ a: "CINT", b: "COMPR", z: dc ? c(COMP_RUN_DC) : compRun ? mul(COMP_RUN_Z, c(1 / Math.max(0.3, loadStep(s.compLoad)))) : COMP_LOCKED_Z, tag: "compRun" });
  if (!s.startWindingOpen) {
    br.push({ a: "CINT", b: "COMPS", z: dc ? c(COMP_START_DC) : compRun ? COMP_AUX_RUN_Z : COMP_AUX_LOCKED_Z, emf: !dc && compRun && emf ? emf.comp : undefined, tag: "compStart" });
  }
  if (s.compGrounded) r("CINT", "OCHASSIS", GROUND_FAULT_OHMS, "groundFault");

  // The condenser fan (PSC): common to main and auxiliary windings.
  if (!s.fanWindingOpen) {
    const fanRun = s.fanMotion === "running";
    br.push({ a: "FANCOM", b: "FANRUN", z: dc ? c(FAN_MAIN_DC) : fanRun ? FAN_RUN_Z : FAN_LOCKED_Z, tag: "fanMain" });
    br.push({ a: "FANCOM", b: "FANSTART", z: dc ? c(FAN_AUX_DC) : fanRun ? FAN_AUX_RUN_Z : FAN_AUX_LOCKED_Z, emf: !dc && fanRun && emf ? emf.fan : undefined, tag: "fanAux" });
  }

  // 24 volts.
  if (s.lowFuse) r("XFR", "RBUS", 0.1, "lowFuse");
  if (s.statY) r("STR", "STY", CONTACT, "statY");
  if (s.statG) r("STR", "STG", CONTACT, "statG");
  br.push({ a: "FG", b: "EARTH", z: dc ? c(40) : BOARD_RELAY_Z, tag: "boardRelay" });
  if (s.floatClosed) r("FS1", "FS2", CONTACT, "float");
  r("OY", "LP1", WIRE, "lpsIn");
  if (s.lpsClosed) r("LP1", "LP2", CONTACT, "lps");
  if (s.hpsClosed) r("HP1", "HP2", CONTACT, "hps");
  if (!s.coilOpen) br.push({ a: "CC1", b: "CC2", z: dc ? c(COIL_DC) : COIL_Z, tag: "coil" });
  r("CC2", "OC", WIRE, "coilOut");
  if (s.yGrounded) r("OY", "OCHASSIS", 0.4, "yShort");
  // The thermostat's own electronics draw a trace from R to C.
  br.push({ a: "STR", b: "STC", z: dc ? c(4000) : c(2400), tag: "statLoad" });

  // The indoor blower on 120 V from the furnace (its own circuit; neutral = EARTH).
  if (s.blowerRelay) r("IN1", "BRLY", CONTACT, "blowerRelay");
  if (!s.blowerOpen) br.push({ a: "BLWC", b: "EARTH", z: dc ? c(4.5) : BLOWER_Z, tag: "blower" });

  const supplies = dc
    ? []
    : [
        { node: "P1", volts: polar(LEG_VOLTS, 0), ohms: 0.05 },
        { node: "P2", volts: polar(LEG_VOLTS, 180), ohms: 0.05 },
        { node: "IN1", volts: polar(LEG_VOLTS, 0), ohms: 0.1 },
        { node: "XFR", volts: polar(SECONDARY_VOLTS, 0), ohms: SECONDARY_OHMS },
      ];
  return { branches: br, supplies };
}

export type AcSolution = { readonly volts: ReadonlyMap<NodeId, Complex>; readonly net: Net };

/** The compressor's load in steps of 2 percent: finer than any meter shows, coarse enough to reuse solutions. */
const loadStep = (x: number) => Math.round(x * 50) / 50;

/**
 * Solutions already worked out. A call runs thousands of tenth-second steps, and grading replays every other problem
 * too, but the switches and motors change rarely, so the same circuit comes up again and again.
 */
const solved = new Map<string, AcSolution>();
const keyOf = (s: AcCircuitState) => JSON.stringify({ ...s, compLoad: loadStep(s.compLoad) });

/** The circuit with no meter on it. A running motor's start-winding voltage depends on its run winding's, so it is solved twice. */
export function solveAc(s: AcCircuitState, extra: readonly Branch[] = []): AcSolution {
  const key = keyOf(s) + JSON.stringify(extra.map((x) => [x.a, x.b, x.z.re]));
  const hit = solved.get(key);
  if (hit) return hit;
  const out = solveFresh(s, extra);
  if (solved.size > 20000) solved.clear();
  solved.set(key, out);
  return out;
}

function solveFresh(s: AcCircuitState, extra: readonly Branch[]): AcSolution {
  let net = buildNet(s, false, null);
  let volts = solveNet(net, "EARTH", extra);
  if (s.compMotion === "running" || s.fanMotion === "running") {
    const v = (n: NodeId) => volts.get(n) ?? c(0);
    // The induced voltage, a quarter cycle off the run winding's, scaled by the turns ratio.
    const comp = mul(c(0, COMP_TURNS), sub(v("COMPR"), v("CINT")));
    const fan = mul(c(0, FAN_TURNS), sub(v("FANRUN"), v("FANCOM")));
    net = buildNet(s, false, { comp, fan });
    volts = solveNet(net, "EARTH", extra);
  }
  return { volts, net };
}

/** True-RMS volts between two terminals, with the meter's 10 megohms across them. */
export function readAcVolts(s: AcCircuitState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const { volts } = solveAc(s, [{ a, b, z: c(METER_OHMS) }]);
  return abs(sub(volts.get(a) ?? c(0), volts.get(b) ?? c(0)));
}

/** Ohms on a dead circuit. Infinity reads OL. */
export function readAcOhms(s: AcCircuitState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const net = buildNet(s, true, null);
  const reached = new Set<NodeId>([a]);
  const next = [a];
  while (next.length) {
    const here = next.pop() as NodeId;
    for (const x of net.branches) {
      const other = x.a === here ? x.b : x.b === here ? x.a : null;
      if (other && !reached.has(other)) {
        reached.add(other);
        next.push(other);
      }
    }
  }
  if (!reached.has(b)) return Infinity;
  // Drive 1 mA in at a, out at b: a supply at a against b as the reference.
  const v = solveNet({ branches: net.branches, supplies: [] }, b, [{ a, b, z: c(1e9), emf: c(1e6) }]);
  const ohms = abs(v.get(a) ?? c(0)) / (1e6 / 1e9) ;
  return ohms > 4e6 ? Infinity : ohms;
}

/** A clamp meter around one wire (or a named branch). */
export function readAcAmps(s: AcCircuitState, tag: string): number {
  const { volts, net } = solveAc(s);
  const br = net.branches.find((x) => x.tag === tag);
  return br ? abs(branchCurrent(volts, br)) : 0;
}

/** Capacitance between two terminals, power off. Only a capacitor's own terminals give a real number. */
export function readMicrofarads(s: AcCircuitState, a: NodeId, b: NodeId): number | null {
  const pair = [a, b].sort().join("-");
  if (pair === "CAPC-CAPH") return s.hermUf;
  if (pair === "CAPC-CAPF") return s.fanUf;
  // HERM to FAN is the two sections in series.
  if (pair === "CAPF-CAPH") return s.hermUf > 0 && s.fanUf > 0 ? (s.hermUf * s.fanUf) / (s.hermUf + s.fanUf) : 0;
  return null;
}

/** Is there voltage where an ohmmeter or a capacitance meter is about to go? */
export function isAcLiveAt(s: AcCircuitState, a: NodeId, b: NodeId): boolean {
  const { volts } = solveAc(s);
  const x = volts.get(a) ?? c(0);
  const y = volts.get(b) ?? c(0);
  return abs(x) > 3 || abs(y) > 3 || abs(sub(x, y)) > 3;
}

/** Current in each named branch, for the unit's logic (overload heating, the breaker, the fuse). */
export function acCurrents(s: AcCircuitState): Readonly<Record<string, number>> {
  const { volts, net } = solveAc(s);
  const out: Record<string, number> = {};
  for (const br of net.branches) if (br.tag) out[br.tag] = abs(branchCurrent(volts, br));
  return out;
}

export function acVolts(s: AcCircuitState): ReadonlyMap<NodeId, Complex> {
  return solveAc(s).volts;
}
