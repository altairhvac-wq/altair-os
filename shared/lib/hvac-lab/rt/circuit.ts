/**
 * What a meter reads on the rooftop (unit.ts runs the controller). Every AC terminal carries a phasor; a meter reads
 * the difference between two. The supply is 208 V three-phase wye: each leg 120 V to ground, 208 between legs (L1 at 0,
 * L2 at -120, L3 at +120 degrees; reversed rotation swaps L2 and L3, which a voltmeter can't see). The 24 V control
 * circuit's common is bonded to the cabinet. The economizer actuator's command and feedback are 2-10 V DC. The
 * ohmmeter reads the parts themselves, power off.
 *
 * Nodes:
 * - DL1-3 the disconnect's line side, DT1-3 its load side (the unit's power block); GND the cabinet.
 * - XP1/XP2 the transformer's primary (on L1 and L2), XR its 24 V, XB after its breaker (the controller's 24 V), XC common.
 * - ES1/ES2 the controller's shutdown input, out to the fire alarm panel's relay and back.
 * - OUT1-3 the controller's compressor outputs, HP1-3 the far side of each high pressure switch (the contactor coil).
 * - C{n}L1-3 the contactors' line side (bus), C{n}T1-3 their load side, K{n}T1-3 the compressor terminals.
 * - F1T1-3 and F2T1-3 condenser fans 1 and 2 at their motors.
 * - VU/VV/VW the drive's output, MU/MV/MW the supply fan motor's leads.
 * - OA1/OA2 and DA1/DA2 the outdoor and discharge air sensors; CS1/CS2 the condensate overflow switch.
 * - A24/ACOM the economizer actuator's power, AY its 2-10 V command, AU its 2-10 V feedback.
 *
 * Pure module.
 */
import { type Complex, abs, c, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";
import { type Comp, type RtState, type RtWireId, COND_FAN_FLA, LRA, RLA, SUPPLY_FAN_FLA, powerOf } from "@/shared/lib/hvac-lab/rt/unit";

export type NodeId = string;

export const RT_WIRES: Readonly<Record<RtWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  estop: { ends: ["ES2", "FAR"], colour: "red", name: "Shutdown loop from the fire alarm panel" },
  comp3T1: { ends: ["C3T1", "K3T1"], colour: "black", name: "Compressor 3's T1 lead" },
  econHarness: { ends: ["XB", "A24"], colour: "red", name: "Economizer harness, 24 V" },
};

export const LEG = 120.1;
const ZERO = c(0);
/** [T] The transformer's secondary, loaded. */
const LOW = c(24.3);

export function rtPots(s: RtState): ReadonlyMap<NodeId, Complex> {
  const parts = s.parts;
  const ctl = s.ctl;
  const p = powerOf(s, parts, ctl);
  const live = p.live;
  const m = new Map<NodeId, Complex>();
  const put = (n: NodeId, v: Complex) => m.set(n, v);
  const reversed = parts.phaseReversed;
  const L: Record<1 | 2 | 3, Complex | null> = {
    1: polar(LEG, 0),
    2: polar(LEG, reversed ? 120 : -120),
    3: parts.lostLeg ? null : polar(LEG, reversed ? -120 : 120),
  };
  put("GND", ZERO);
  for (const k of [1, 2, 3] as const) {
    const v = L[k];
    if (v) put(`DL${k}`, v);
  }
  // A lost leg floats: back-fed through the transformer and the idle windings it reads a little, not a line [T].
  if (parts.lostLeg) put("DL3", polar(18, 180));
  if (ctl.disconnect) for (const k of [1, 2, 3] as const) put(`DT${k}`, m.get(`DL${k}`) as Complex);
  const bus = (k: 1 | 2 | 3) => m.get(`DT${k}`);

  // ------------------------------------------------ the 24 V side
  if (ctl.disconnect) { put("XP1", bus(1) as Complex); put("XP2", bus(2) as Complex); }
  put("XC", ZERO);
  if (ctl.disconnect) put("XR", parts.lowShorted && ctl.xfmrBreaker && !ctl.lifted.includes("econHarness") ? c(0.4) : LOW);
  const low = s.control;
  put("XB", low ? LOW : ZERO);
  // The shutdown loop: the controller's 24 V out, through the fire alarm relay, back.
  put("ES1", low ? LOW : ZERO);
  put("FAR", low ? LOW : ZERO);
  put("ES2", low && live("estop") ? LOW : ZERO);
  // Compressor outputs, through each high pressure switch to its contactor's coil.
  for (const k of [1, 2, 3] as Comp[]) {
    const out = low && s.outputs[k];
    put(`OUT${k}`, out ? LOW : ZERO);
    put(`HP${k}`, out && !s.hpcOpen && parts.hpcFailedOpen !== k ? LOW : ZERO);
  }
  // The condensate switch: open (normal) it holds 24 V across; closed, both ends are at the input.
  put("CS1", low ? LOW : ZERO);
  put("CS2", low && s.panLevel >= 1 ? LOW : ZERO);
  // The economizer actuator.
  put("ACOM", ZERO);
  put("A24", low && live("econHarness") ? LOW : ZERO);

  // ------------------------------------------------ line voltage loads
  for (const k of [1, 2, 3] as Comp[]) {
    for (const leg of [1, 2, 3] as const) {
      const b = bus(leg);
      if (b) put(`C${k}L${leg}`, b);
    }
    const closed = s.contact[k];
    for (const leg of [1, 2, 3] as const) {
      const line = bus(leg);
      // All three poles open: the load side floats (nothing to read against).
      if (closed && line) put(`C${k}T${leg}`, line);
      const lead = k === 3 && leg === 1 ? live("comp3T1") : true;
      const at = m.get(`C${k}T${leg}`);
      if (at && lead) put(`K${k}T${leg}`, at);
    }
    // A burned lead floats at the compressor; with the other two legs on, it is back-fed through the windings.
    if (k === 3 && !live("comp3T1") && closed && bus(2) && bus(3)) put("K3T1", polar(60, 180));
  }
  for (const f of [1, 2] as const) {
    // The fan's contactor closed: its leads have line voltage whether the motor turns or not.
    for (const leg of [1, 2, 3] as const) {
      const line = bus(leg);
      if (line && s.fanOut[f - 1]) put(`F${f}T${leg}`, line);
    }
  }
  // The drive's output: volts per hertz [T].
  const vout = s.hz > 0 ? (208 * s.hz) / 60 / Math.sqrt(3) : 0;
  const drive: Record<"U" | "V" | "W", Complex> = { U: polar(vout, 0), V: polar(vout, -120), W: polar(vout, 120) };
  for (const ph of ["U", "V", "W"] as const) {
    if (ctl.disconnect) { put(`V${ph}`, drive[ph]); put(`M${ph}`, drive[ph]); }
  }
  // Sensors are DC devices: the ohmmeter is for them. The analog signals: readRtDcVolts.
  return m;
}

export function readRtVolts(s: RtState, a: NodeId, b: NodeId): number {
  const m = rtPots(s);
  const x = m.get(a);
  const y = m.get(b);
  return x && y ? abs(sub(x, y)) : 0;
}

/** DC volts: the economizer actuator's 2-10 V command (AY) and feedback (AU) to its common. */
export function readRtDcVolts(s: RtState, a: NodeId, b: NodeId): number {
  const level = (n: NodeId) => {
    const powered = s.control && !s.parts.openWires.includes("econHarness") && !s.ctl.lifted.includes("econHarness");
    if (n === "AY") return s.control ? 2 + 8 * s.damperCommand : 0;
    if (n === "AU") return powered ? 2 + 8 * s.damper : 0;
    if (n === "ACOM" || n === "GND" || n === "XC") return 0;
    return null;
  };
  const x = level(a);
  const y = level(b);
  return x === null || y === null ? 0 : Math.abs(x - y);
}

// ------------------------------------------------ the ohmmeter
/** [T] Resistances of this training unit's parts (windings line to line). */
export const OHMS = {
  comp1: 0.62, comp13ton: 0.41, condFan: 11.8, fanMotor: 0.24, contactorCoil: 14, transformerPrimary: 9.5, transformerSecondary: 0.6, groundedMotor: 380,
} as const;
/** [T] The air sensors: 10 k NTC thermistors (10 k at 77 F). */
export const sensorOhms = (f: number) => 10000 * Math.exp(3950 * (1 / ((f - 32) / 1.8 + 273.15) - 1 / 298.15));

function ohmsEdges(s: RtState): { a: NodeId; b: NodeId; ohms: number }[] {
  const parts = s.parts;
  const e: { a: NodeId; b: NodeId; ohms: number }[] = [];
  const add2 = (a: NodeId, b: NodeId, ohms: number) => { if (Number.isFinite(ohms)) e.push({ a, b, ohms }); };
  const live = (w: RtWireId) => !parts.openWires.includes(w) && !s.ctl.lifted.includes(w);
  for (const w of Object.keys(RT_WIRES) as RtWireId[]) if (live(w)) add2(RT_WIRES[w].ends[0], RT_WIRES[w].ends[1], 0.1);
  if (s.ctl.disconnect) for (const k of [1, 2, 3]) add2(`DL${k}`, `DT${k}`, 0.01);
  add2("XP1", "XP2", OHMS.transformerPrimary);
  add2("XR", "XC", OHMS.transformerSecondary);
  if (s.ctl.xfmrBreaker && !s.xfmrTripped) add2("XR", "XB", 0.05);
  add2("XC", "GND", 0.02);
  // The shorted harness: the actuator's 24 V lead touches the cabinet.
  if (parts.lowShorted) add2("A24", "GND", 0.3);
  add2("ES1", "FAR", 0.2);
  add2("CS1", "CS2", s.panLevel >= 1 ? 0.05 : Infinity);
  for (const k of [1, 2, 3] as Comp[]) {
    add2(`OUT${k}`, `HP${k}`, parts.hpcFailedOpen === k || s.hpcOpen ? Infinity : 0.05);
    add2(`HP${k}`, "XC", parts.coilOpen === k ? Infinity : OHMS.contactorCoil);
    const w = k === 1 ? OHMS.comp1 : OHMS.comp13ton;
    for (const leg of [1, 2, 3] as const) {
      if (parts.welded === k) add2(`C${k}L${leg}`, `C${k}T${leg}`, 0.01);
      add2(`C${k}T${leg}`, `K${k}T${leg}`, k === 3 && leg === 1 && !live("comp3T1") ? Infinity : 0.02);
    }
    // Wye windings: each lead to the star point is half the line-to-line reading.
    for (const leg of [1, 2, 3] as const) add2(`K${k}T${leg}`, `K${k}N`, w / 2);
  }
  for (const f of [1, 2] as const) {
    const r = f === 1 && parts.fan1Dead ? Infinity : OHMS.condFan / 2;
    for (const leg of [1, 2, 3] as const) add2(`F${f}T${leg}`, `F${f}N`, r);
  }
  for (const ph of ["U", "V", "W"] as const) add2(`V${ph}`, `M${ph}`, 0.02);
  for (const ph of ["U", "V", "W"] as const) add2(`M${ph}`, "MN", OHMS.fanMotor / 2);
  if (parts.motorGrounded) add2("MV", "GND", OHMS.groundedMotor);
  add2("OA1", "OA2", parts.oatOpen ? Infinity : sensorOhms(s.outdoorF));
  add2("DA1", "DA2", parts.datOpen ? Infinity : sensorOhms(s.dischargeAir));
  return e;
}

export function readRtOhms(s: RtState, a: NodeId, b: NodeId): number {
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

// ------------------------------------------------ the clamp meter
export type RtClamp =
  | "c1T1" | "c1T2" | "c1T3" | "c2T1" | "c2T2" | "c2T3" | "c3T1" | "c3T2" | "c3T3"
  | "fan1" | "fan2" | "driveIn" | "motor" | "mainL1";

/** One compressor lead's amps: running by load, stalled at locked rotor; a single-phasing compressor pulls on two legs. */
function compLegAmps(s: RtState, k: Comp, leg: 1 | 2 | 3): number {
  if (s.running[k]) return RLA[k] * (0.72 + 0.0024 * Math.max(0, s.tc - 90));
  if (s.stalled[k] > 0) {
    const singlePhasing = k === 3 && (s.parts.openWires.includes("comp3T1") || s.ctl.lifted.includes("comp3T1"));
    if (singlePhasing) return leg === 1 ? 0 : LRA[k] * 0.87;
    return LRA[k];
  }
  return 0;
}

export function readRtAmps(s: RtState, wire: RtClamp): number {
  const leg = (w: string) => Number(w.slice(-1)) as 1 | 2 | 3;
  if (/^c[123]T[123]$/.test(wire)) return compLegAmps(s, Number(wire[1]) as Comp, leg(wire));
  const fanAmps = (i: number) => (s.fans[i] ? COND_FAN_FLA * 0.9 : 0);
  // [T] The supply fan's load goes with the cube of its speed; through the drive the line draws a little less than the motor.
  const motor = s.fanRunning ? SUPPLY_FAN_FLA * (0.32 + 0.6 * (s.hz / 60) ** 3 * Math.min(1.2, s.air / 0.8 + 0.2)) : s.hz > 1 ? SUPPLY_FAN_FLA * 0.28 : 0;
  switch (wire) {
    case "fan1":
      return fanAmps(0);
    case "fan2":
      return fanAmps(1);
    case "motor":
      return motor;
    case "driveIn":
      return motor * 0.88;
    case "mainL1": {
      const comps = ([1, 2, 3] as Comp[]).reduce((a, k) => a + compLegAmps(s, k, 1), 0);
      return comps + motor * 0.88 + s.fans.filter(Boolean).length * COND_FAN_FLA * 0.9 + (s.control ? 0.8 : 0);
    }
    default:
      return 0;
  }
}

/** Is anything energized where an ohmmeter is about to go? */
export function isRtLiveAt(s: RtState, a: NodeId, b: NodeId): boolean {
  const m = rtPots(s);
  return abs(m.get(a) ?? ZERO) > 3 || abs(m.get(b) ?? ZERO) > 3;
}
