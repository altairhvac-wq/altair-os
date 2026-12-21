/**
 * What a meter reads on the mini split (unit.ts runs the boards). Each terminal carries an AC part (a phasor: an AC
 * meter reads the difference between two terminals' phasors) and a DC part (a DC meter reads the difference of
 * those). The boards set them from the unit's state; the ohmmeter reads the parts themselves, power off.
 *
 * Pure module.
 */
import { type Complex, abs, c, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";
import { type MsParts, type MsState, type MsWireId, powerOf, thermOhms } from "@/shared/lib/hvac-lab/ms/unit";

export type NodeId = string;
type Pot = { readonly ac: Complex; readonly dc: number };
const ZERO: Pot = { ac: c(0), dc: 0 };

export const MS_WIRES: Readonly<Record<MsWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  feed1: { ends: ["BK1", "DL1"], colour: "black", name: "L1 from the breaker to the disconnect" },
  feed2: { ends: ["BK2", "DL2"], colour: "red", name: "L2 from the breaker to the disconnect" },
  whip1: { ends: ["DT1", "OL1"], colour: "black", name: "L1 to the outdoor unit" },
  whip2: { ends: ["DT2", "OL2"], colour: "red", name: "L2 to the outdoor unit" },
  s1: { ends: ["OS1", "IS1"], colour: "black", name: "S1 between the units" },
  s2: { ends: ["OS2", "IS2"], colour: "white", name: "S2 between the units" },
  s3: { ends: ["OS3", "IS3"], colour: "red", name: "S3 between the units" },
};

const LEG = 120.6;
/** [T] 5 V through a 10 k pull-up for the 10 k thermistors, 100 k for the discharge thermistor. */
const thermVolts = (ohms: number, pull: number) => (Number.isFinite(ohms) ? (5 * ohms) / (ohms + pull) : 5);

/** Every terminal's AC and DC parts right now. */
export function msPots(s: MsState, parts: MsParts): ReadonlyMap<NodeId, Pot> {
  const ctl = s.ctl;
  const p = powerOf(s, parts, ctl);
  const live = (w: MsWireId) => !parts.openWires.includes(w) && !ctl.lifted.includes(w);
  const m = new Map<NodeId, Pot>();
  const put = (n: NodeId, ac: Complex, dc = 0) => m.set(n, { ac, dc });
  const L1 = polar(LEG, 0);
  const L2 = polar(LEG, 180);
  if (p.panel) {
    put("BK1", L1);
    put("BK2", L2);
  }
  if (p.panel && live("feed1")) put("DL1", L1);
  if (p.panel && live("feed2")) put("DL2", L2);
  const disc = p.atDisconnect && ctl.disconnect && !parts.disconnectOff;
  if (disc) {
    put("DT1", L1);
    put("DT2", L2);
  }
  if (disc && live("whip1")) put("OL1", L1);
  if (disc && live("whip2")) put("OL2", L2);
  const ol1 = m.get("OL1")?.ac ?? c(0);
  const ol2 = m.get("OL2")?.ac ?? c(0);
  // The inverter board's input fuse: its far side follows L1 when whole; blown, it is pulled to L2 through the load.
  put("OFU1", ol1);
  put("OFU2", parts.inverterFuseBlown ? ol2 : ol1);
  // The outdoor terminal block: S1 is L1, S2 is L2; S3 rides on S2 with the serial signal on top (DC, jumping 10 to 20 V).
  const transmitting = p.outdoorBoard && !parts.inverterNoComm;
  const serial = transmitting && !ctl.bridgeS2S3 ? 15 + 4.6 * Math.sin(s.time * 5.3) + 0.4 * Math.sin(s.time * 17.1) : 0;
  put("OS1", ol1);
  put("OS2", ol2);
  put("OS3", ol2, serial);
  // The connecting cable to the head (S2 and S3 swapped at the head is an install mistake).
  const os2 = m.get("OS2") as Pot;
  const os3 = m.get("OS3") as Pot;
  if (live("s1")) put("IS1", ol1);
  const toIS2 = parts.s23Swapped ? (live("s3") ? os3 : null) : live("s2") ? os2 : null;
  const toIS3 = parts.s23Swapped ? (live("s2") ? os2 : null) : live("s3") ? os3 : null;
  if (toIS2) m.set("IS2", toIS2);
  if (toIS3) m.set("IS3", toIS3);
  const is1 = m.get("IS1")?.ac ?? c(0);
  const is2 = m.get("IS2")?.ac ?? c(0);
  put("IFU1", is1);
  put("IFU2", parts.indoorFuseBlown ? is2 : is1);
  // The bus (DC, its own reference at BUSN), with the residual charge after power off.
  put("BUSP", c(0), s.bus);
  put("BUSN", c(0), 0);
  // Inverter outputs: three-phase, the voltage rising with the speed (volts per hertz).
  const three = (names: readonly [NodeId, NodeId, NodeId], vll: number) => names.forEach((n, i) => put(n, polar(vll / Math.sqrt(3), -120 * i)));
  three(["CU", "CV", "CW"], s.compRunning ? Math.min(230, 2.2 * s.compFreq) : 0);
  three(["FU", "FV", "FW"], s.fanRpm > 30 ? 0.15 * s.fanRpm : 0);
  // The reversing valve coil, 230 VAC from the board in heat (it can be read with the coil open).
  const rvOn = p.outdoorBoard && p.talking && ctl.mode === "heat" && !s.defrosting;
  put("RV1", rvOn ? ol1 : ol2);
  put("RV2", ol2);
  // The LEV's red common is +12 VDC; the phases sit at 12 between steps.
  const lev = p.outdoorBoard ? 12 : 0;
  put("LVR", c(0), lev);
  put("LVA", c(0), lev);
  put("LVB", c(0), lev);
  // Thermistors: the board's 5 V through its pull-up, read across the thermistor.
  const coilF = s.valve > 0.5 && !s.defrosting ? s.tc : s.te;
  const outdoorCoilF = s.valve > 0.5 && !s.defrosting ? s.te : s.tc;
  const therm = (a: NodeId, b: NodeId, alive: boolean, ohms: number, pull = 10_000) => {
    put(a, c(0), alive ? thermVolts(ohms, pull) : 0);
    put(b, c(0), 0);
  };
  therm("TR1", "TR2", p.indoorBoard, thermOhms(parts.roomTherm, s.roomF));
  therm("TI1", "TI2", p.indoorBoard, thermOhms(parts.coilTherm, coilF));
  therm("TA1", "TA2", p.outdoorBoard, thermOhms(parts.ambientTherm, s.outdoorF));
  therm("TD1", "TD2", p.outdoorBoard, thermOhms(parts.dischargeTherm, s.dischargeF, "discharge"), 100_000);
  therm("TF1", "TF2", p.outdoorBoard, thermOhms("ok", parts.defrostReadsWarm ? outdoorCoilF + 30 : outdoorCoilF));
  // The indoor DC fan motor's connector: about 300 VDC supply and the 0-6 V speed signal [T].
  const fanSignal = p.indoorBoard && s.indoorFanRpm > 100 ? 3.6 : p.indoorBoard && ctl.remoteOn && !parts.indoorFanDead ? 3.6 : 0;
  put("IFV", c(0), p.indoorBoard ? 300 : 0);
  put("IFS", c(0), fanSignal);
  put("IFG", c(0), 0);
  return m;
}

/** AC volts (true RMS, AC-coupled) between two terminals. */
export function readMsVolts(s: MsState, parts: MsParts, a: NodeId, b: NodeId): number {
  const m = msPots(s, parts);
  // A terminal connected to nothing (an open wire's far end, a dead circuit) floats: the meter reads nothing across it.
  const x = m.get(a);
  const y = m.get(b);
  return x && y ? abs(sub(x.ac, y.ac)) : 0;
}
/** DC volts, red lead minus black lead (a reversed pair reads negative). */
export function readMsDc(s: MsState, parts: MsParts, a: NodeId, b: NodeId): number {
  const m = msPots(s, parts);
  return (m.get(a) ?? ZERO).dc - (m.get(b) ?? ZERO).dc;
}

/** [M] Parts on an ohmmeter (power off, the part's connector off its board). */
function ohmsEdges(s: MsState, parts: MsParts): { a: NodeId; b: NodeId; ohms: number }[] {
  const e: { a: NodeId; b: NodeId; ohms: number }[] = [];
  const add = (a: NodeId, b: NodeId, ohms: number) => {
    if (Number.isFinite(ohms)) e.push({ a, b, ohms });
  };
  const live = (w: MsWireId) => !parts.openWires.includes(w) && !s.ctl.lifted.includes(w);
  for (const w of Object.keys(MS_WIRES) as MsWireId[]) if (live(w)) add(MS_WIRES[w].ends[0], MS_WIRES[w].ends[1], 0.1);
  if (s.ctl.disconnect) {
    add("DL1", "DT1", 0.02);
    add("DL2", "DT2", 0.02);
  }
  add("IFU1", "IFU2", parts.indoorFuseBlown ? Infinity : 0.05);
  add("OFU1", "OFU2", parts.inverterFuseBlown ? Infinity : 0.05);
  // Compressor U-V-W: 1.60-2.17 ohms between each pair, so about 0.95 per phase to the star point.
  add("CU", "CN", parts.compWindingOpen ? Infinity : 0.95);
  add("CV", "CN", 0.95);
  add("CW", "CN", 0.95);
  // Fan motor 29-40 ohms between leads: about 17 per phase.
  add("FU", "FN", 17);
  add("FV", "FN", 17);
  add("FW", "FN", 17);
  add("RV1", "RV2", parts.rvCoilOpen ? Infinity : 1170);
  // LEV: 37-54 ohms from the red common to each phase.
  add("LVR", "LVA", parts.levCoilOpen ? Infinity : 46);
  add("LVR", "LVB", parts.levCoilOpen ? Infinity : 46);
  const coilF = s.valve > 0.5 && !s.defrosting ? s.tc : s.te;
  const outdoorCoilF = s.valve > 0.5 && !s.defrosting ? s.te : s.tc;
  add("TR1", "TR2", thermOhms(parts.roomTherm, s.roomF));
  add("TI1", "TI2", thermOhms(parts.coilTherm, coilF));
  add("TA1", "TA2", thermOhms(parts.ambientTherm, s.outdoorF));
  add("TD1", "TD2", thermOhms(parts.dischargeTherm, s.dischargeF, "discharge"));
  add("TF1", "TF2", thermOhms("ok", parts.defrostReadsWarm ? outdoorCoilF + 30 : outdoorCoilF));
  return e;
}

export function readMsOhms(s: MsState, parts: MsParts, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const edges = ohmsEdges(s, parts);
  const reached = new Set([a]);
  const next = [a];
  while (next.length) {
    const here = next.pop() as NodeId;
    for (const x of edges) {
      const other = x.a === here ? x.b : x.b === here ? x.a : null;
      if (other && !reached.has(other)) {
        reached.add(other);
        next.push(other);
      }
    }
  }
  if (!reached.has(b)) return Infinity;
  const v = solveNet({ branches: edges.map((x) => ({ a: x.a, b: x.b, z: c(x.ohms) })), supplies: [] }, b, [{ a, b, z: c(1e9), emf: c(1e6) }]);
  const ohms = abs(v.get(a) ?? c(0)) / 1e-3;
  return ohms > 4e6 ? Infinity : ohms;
}

/** Clamp meter: the compressor's phase current, the outdoor unit's line current. */
export function readMsAmps(s: MsState, wire: string): number {
  const comp = s.compRunning ? (s.compFreq / 70) * 4.2 * (1 + Math.max(0, (s.tc - 115) / 60)) : 0;
  const fan = s.fanRpm > 30 ? 0.35 : 0;
  if (wire === "compU") return comp * 1.15;
  if (wire === "whip1") return comp + fan + (s.bus > 50 ? 0.15 : 0);
  return 0;
}

/** Is anything energized where an ohmmeter is about to go? (the bus counts while it holds a charge) */
export function isMsLiveAt(s: MsState, parts: MsParts, a: NodeId, b: NodeId): boolean {
  const m = msPots(s, parts);
  const x = m.get(a) ?? ZERO;
  const y = m.get(b) ?? ZERO;
  return abs(x.ac) > 3 || abs(y.ac) > 3 || Math.abs(x.dc - y.dc) > 3 || Math.abs(x.dc) > 30 || Math.abs(y.dc) > 30;
}
