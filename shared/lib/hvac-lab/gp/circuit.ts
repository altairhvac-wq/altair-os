/**
 * What a meter reads on the gas pack (unit.ts runs the board). Every terminal carries an AC phasor; an AC meter reads
 * the difference between two terminals. The 230 V side is split-phase (L1 and L2 at 120.6 V each side of ground); the
 * 24 V side's C is bonded to the cabinet. The ohmmeter reads the parts themselves, power off; the flame sensor reads
 * in microamps DC.
 *
 * Nodes:
 * - BK1/BK2 breaker, DL/DT disconnect line and load, CL/CT contactor line and load (the whip lands on CL1 and CL2).
 * - COMPC/COMPR/COMPS compressor; CAPH/CAPF/CAPC the dual capacitor; FANC/FANR/FANS the condenser fan.
 * - XP1/XP2 transformer primary; XR transformer R, FU1/FU2 the board's 3 A fuse; BR/BC/BY/BW/BG the board's
 *   thermostat strip and STR/STC/STY/STW/STG the thermostat.
 * - RO1/RO2 rollout, LM1/LM2 primary limit (one string the board powers); PS1/PS2 pressure switch.
 * - GVM/GVH/GVC gas valve (main, high fire, common); IND1/IND2 inducer; BLW1/BLW2 blower.
 * - LP1/LP2, HP1/HP2 the loss-of-charge and high pressure switches, in series to CC1/CC2 the contactor coil.
 *
 * Pure module.
 */
import { type Complex, abs, add, c, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";
import { type GpParts, type GpState, type GpWireId, powerOf } from "@/shared/lib/hvac-lab/gp/unit";

export type NodeId = string;

export const GP_WIRES: Readonly<Record<GpWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  feed1: { ends: ["BK1", "DL1"], colour: "black", name: "L1 from the breaker to the disconnect" },
  feed2: { ends: ["BK2", "DL2"], colour: "red", name: "L2 from the breaker to the disconnect" },
  whip1: { ends: ["DT1", "CL1"], colour: "black", name: "L1 to the unit" },
  whip2: { ends: ["DT2", "CL2"], colour: "red", name: "L2 to the unit" },
  statR: { ends: ["BR", "STR"], colour: "red", name: "R to the thermostat" },
  statC: { ends: ["BC", "STC"], colour: "blue", name: "C to the thermostat" },
  statY: { ends: ["BY", "STY"], colour: "yellow", name: "Y from the thermostat" },
  statW: { ends: ["BW", "STW"], colour: "white", name: "W from the thermostat" },
  statG: { ends: ["BG", "STG"], colour: "green", name: "G from the thermostat" },
};

export const LEG = 120.6;
const L1 = polar(LEG, 0);
const L2 = polar(LEG, 180);
/** [T] The transformer's secondary, loaded. */
const LOW = c(24.6);
const ZERO = c(0);

/** Every terminal's voltage right now (a terminal connected to nothing is left out: it floats). */
export function gpPots(s: GpState): ReadonlyMap<NodeId, Complex> {
  const parts = s.parts;
  const ctl = s.ctl;
  const p = powerOf(s, parts, ctl);
  const live = p.live;
  const m = new Map<NodeId, Complex>();
  const put = (n: NodeId, v: Complex) => m.set(n, v);
  if (p.panel) {
    put("BK1", L1);
    put("BK2", L2);
    if (live("feed1")) put("DL1", L1);
    if (live("feed2")) put("DL2", L2);
  }
  const disc = p.panel && ctl.disconnect && !parts.disconnectOff;
  if (disc && live("feed1")) put("DT1", L1);
  if (disc && live("feed2")) put("DT2", L2);
  const l1 = disc && live("feed1") && live("whip1");
  const l2 = disc && live("feed2") && live("whip2");
  if (l1) put("CL1", L1);
  if (l2) put("CL2", L2);
  const line = l1 && l2;

  // ------------------------------------------------ the compressor side
  if (l1 || l2) {
    const pitDrop = parts.contactsPitted ? 34 : 0;
    if (s.contactClosed && l1) put("CT1", polar(LEG - pitDrop, 0));
    // Contacts open: T1 sits at L2 through the compressor's windings (and reads 240 across the open contacts).
    else if (l2) put("CT1", L2);
    if (l2) put("CT2", L2);
  }
  const t1 = m.get("CT1");
  const t2 = m.get("CT2");
  if (t1 && t2) {
    put("COMPC", t1);
    put("COMPR", t2);
    put("CAPC", t2);
    put("FANC", t1);
    put("FANR", t2);
    const across = sub(t1, t2);
    // Running, the start side of the capacitor rides above the line: about 1.3 times line across the capacitor [T].
    put("COMPS", s.compRunning ? add(t2, polar(1.32 * abs(across), 62)) : t1);
    put("CAPH", m.get("COMPS") as Complex);
    put("FANS", s.fanRunning ? add(t2, polar(1.25 * abs(across), 58)) : t1);
    put("CAPF", m.get("FANS") as Complex);
  }

  // ------------------------------------------------ the transformer and the 24 V side
  if (line) {
    put("XP1", L1);
    put("XP2", L2);
  }
  const secondary = line && !parts.transformerOpen;
  put("XC", ZERO);
  put("BC", ZERO);
  if (live("statC")) put("STC", ZERO);
  if (secondary) put("XR", LOW);
  put("FU1", secondary ? LOW : ZERO);
  const low = secondary && !s.fuseBlown && !parts.fuseBlown;
  // A blown fuse: its far side drops to C through the board's load.
  put("FU2", low ? LOW : ZERO);
  put("BR", low ? LOW : ZERO);
  if (live("statR")) put("STR", low ? LOW : ZERO);
  const stat = (term: "Y" | "W" | "G", wire: GpWireId, on: boolean) => {
    // The thermostat's terminal follows its switch; the board's terminal follows the wire (or sits at C through the board's input).
    const at = low && live("statR") && on ? LOW : ZERO;
    put(`ST${term}`, at);
    put(`B${term}`, live(wire) ? at : ZERO);
  };
  stat("Y", "statY", ctl.call && ctl.mode === "cool");
  stat("W", "statW", ctl.call && ctl.mode === "heat");
  stat("G", "statG", (ctl.call && ctl.mode === "cool") || ctl.fanOn);

  const board = p.board && low;
  // The limit string: the board powers it whenever it's on; the far end of an open switch falls to C through the board's sense.
  put("RO1", board ? LOW : ZERO);
  put("RO2", board && !parts.rolloutTripped ? LOW : ZERO);
  put("LM1", m.get("RO2") as Complex);
  put("LM2", board && !parts.rolloutTripped && !parts.primaryLimitFailed && !s.limitOpen ? LOW : ZERO);
  // The pressure switch, fed from the board while the inducer runs.
  put("PS1", board && s.inducerOn ? LOW : ZERO);
  put("PS2", board && s.inducerOn && s.psClosed ? LOW : ZERO);
  // The gas valve: main and high fire, with the valve's common on C.
  put("GVC", ZERO);
  put("GVM", board && s.valveOn ? LOW : ZERO);
  put("GVH", board && s.valveOn && s.highFire ? LOW : ZERO);
  // The inducer and the blower: the board's relays switch L1; their other leg is on L2.
  if (line) {
    const relayInducer = s.inducerOn && !parts.inducerRelayFailed;
    put("IND1", relayInducer ? L1 : L2);
    put("IND2", L2);
    put("BLW1", s.blowerOut !== "off" ? L1 : L2);
    put("BLW2", L2);
  }
  // The cooling call: the board's Y out through the two pressure switches to the contactor's coil.
  put("CC2", ZERO);
  put("LP1", board && s.ccOut ? LOW : ZERO);
  put("LP2", board && s.ccOut && !s.lpsOpen ? LOW : ZERO);
  put("HP1", m.get("LP2") as Complex);
  put("HP2", board && s.ccOut && !s.lpsOpen && !s.hpsOpen ? LOW : ZERO);
  put("CC1", m.get("HP2") as Complex);
  return m;
}

/** AC volts (true RMS) between two terminals; a floating terminal reads nothing. */
export function readGpVolts(s: GpState, a: NodeId, b: NodeId): number {
  const m = gpPots(s);
  const x = m.get(a);
  const y = m.get(b);
  return x && y ? abs(sub(x, y)) : 0;
}

// ------------------------------------------------ the ohmmeter
/** [T] Resistances of this training unit's parts. */
export const OHMS = {
  compCR: 0.8, compCS: 2.1, transformerPrimary: 32, transformerSecondary: 1.2, valveMain: 42, valveHigh: 58,
  inducer: 26, blower: 4.6, contactorCoil: 12, fanCR: 17, fanCS: 29,
} as const;

function ohmsEdges(s: GpState): { a: NodeId; b: NodeId; ohms: number }[] {
  const parts = s.parts;
  const e: { a: NodeId; b: NodeId; ohms: number }[] = [];
  const add2 = (a: NodeId, b: NodeId, ohms: number) => { if (Number.isFinite(ohms)) e.push({ a, b, ohms }); };
  const live = (w: GpWireId) => !parts.openWires.includes(w) && !s.ctl.lifted.includes(w);
  for (const w of Object.keys(GP_WIRES) as GpWireId[]) if (live(w)) add2(GP_WIRES[w].ends[0], GP_WIRES[w].ends[1], 0.1);
  if (s.ctl.disconnect && !parts.disconnectOff) { add2("DL1", "DT1", 0.02); add2("DL2", "DT2", 0.02); }
  // The contacts are open with the coil dead (power off).
  add2("COMPC", "COMPR", OHMS.compCR);
  add2("COMPC", "COMPS", OHMS.compCS);
  add2("CAPC", "COMPR", 0.05);
  add2("CAPH", "COMPS", 0.05);
  add2("FANC", "FANR", parts.condFanDead ? Infinity : OHMS.fanCR);
  add2("FANC", "FANS", parts.condFanDead ? Infinity : OHMS.fanCS);
  add2("CAPF", "FANS", 0.05);
  add2("CAPC", "FANR", 0.05);
  add2("CT1", "COMPC", 0.05);
  add2("CT1", "FANC", 0.05);
  add2("CT2", "COMPR", 0.05);
  add2("XP1", "XP2", OHMS.transformerPrimary);
  add2("XR", "XC", parts.transformerOpen ? Infinity : OHMS.transformerSecondary);
  add2("XR", "FU1", 0.05);
  add2("FU1", "FU2", parts.fuseBlown || s.fuseBlown ? Infinity : 0.05);
  add2("FU2", "BR", 0.05);
  add2("XC", "BC", 0.05);
  add2("RO1", "RO2", parts.rolloutTripped ? Infinity : 0.05);
  add2("RO2", "LM1", 0.05);
  add2("LM1", "LM2", parts.primaryLimitFailed || s.limitOpen ? Infinity : 0.05);
  add2("PS1", "PS2", parts.pressureSwitchStuckClosed || s.psClosed ? 0.05 : Infinity);
  add2("GVM", "GVC", parts.valveCoilOpen ? Infinity : OHMS.valveMain);
  add2("GVH", "GVC", parts.valveCoilOpen ? Infinity : OHMS.valveHigh);
  add2("IND1", "IND2", parts.inducerDead ? Infinity : OHMS.inducer);
  add2("BLW1", "BLW2", parts.blowerDead ? Infinity : OHMS.blower);
  add2("CC1", "CC2", parts.contactorCoilOpen ? Infinity : OHMS.contactorCoil);
  add2("LP1", "LP2", s.lpsOpen ? Infinity : 0.05);
  add2("HP1", "HP2", s.hpsOpen ? Infinity : 0.05);
  return e;
}

export function readGpOhms(s: GpState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const edges = ohmsEdges(s);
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
  const v = solveNet({ branches: edges.map((x) => ({ a: x.a, b: x.b, z: c(x.ohms) })), supplies: [] }, b, [{ a, b, z: c(1e9), emf: c(1e6) }]);
  const ohms = abs(v.get(a) ?? c(0)) / 1e-3;
  return ohms > 4e6 ? Infinity : ohms;
}

/** Capacitance, power off: the dual capacitor's two sides. */
export function readGpMicrofarads(s: GpState, a: NodeId, b: NodeId): number | null {
  const pair = [a, b].sort().join("-");
  if (pair === "CAPC-CAPH") return s.parts.hermUf;
  if (pair === "CAPC-CAPF") return 5;
  return null;
}

/** Clamp meter. [T] A 3-ton compressor about 13 A running, 72 A locked; fan 1.3, inducer 0.7, blower 4.2 (heat) or 5.1 (cool). */
export function readGpAmps(s: GpState, wire: "compC" | "fanC" | "inducer" | "blower" | "whip1"): number {
  const comp = s.compRunning ? 12.4 + Math.max(0, (s.tc - 115) * 0.09) : s.compStalled > 0 ? 72 : 0;
  const fan = s.fanRunning ? 1.3 : 0;
  const inducer = s.inducerSpeed > 0.2 ? 0.7 : 0;
  const blower = s.blowerRunning ? (s.blowerOut === "cool" ? 5.1 : 4.2) * (0.8 + 0.2 * s.parts.filterOpen) : 0;
  switch (wire) {
    case "compC":
      return comp;
    case "fanC":
      return fan;
    case "inducer":
      return inducer;
    case "blower":
      return blower;
    case "whip1":
      return comp + fan + inducer + blower + (s.line ? 0.2 : 0);
  }
}

/** The flame sensor, in microamps DC (a meter in series with the sensor lead). */
export const readGpMicroamps = (s: GpState) => (s.flame ? s.flameUa : 0);

/** Is anything energized where an ohmmeter is about to go? */
export function isGpLiveAt(s: GpState, a: NodeId, b: NodeId): boolean {
  const m = gpPots(s);
  return abs(m.get(a) ?? ZERO) > 3 || abs(m.get(b) ?? ZERO) > 3;
}
