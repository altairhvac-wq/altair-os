/**
 * What a meter reads on the boiler (unit.ts runs the control). Every terminal carries an AC phasor; a meter reads the
 * difference between two. The 120 V side runs from the service switch through the low-water cutoff to the control
 * (neutral is ground); the control's 24 V side feeds the thermostat, the vent damper, the limit string and the gas
 * valve. The ohmmeter reads the parts themselves, power off; the flame rod reads in microamps DC.
 *
 * Nodes:
 * - SWI/SWO the service switch, in and out; LWI/LWO the low-water cutoff, in and out; CL/CN the control's line and
 *   neutral; CIRC1/CIRC2 the circulator (CIRC1 is the control's circulator output).
 * - XR/XC the transformer's 24 V; T1/T2 the control's thermostat terminals, ST1/ST2 the thermostat's.
 * - DP5 the damper output (P6-5), DP2 the end switch's return (P6-2), DC the damper common.
 * - LS the control's limit-string output, SP1/SP2 the spill switch, RO1/RO2 the rollout, AL1/AL2 the aux limit.
 * - PV/MV/GVC the gas valve's pilot, main and common; SEN1/SEN2 the temperature sensor.
 *
 * Pure module.
 */
import { type Complex, abs, c, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";
import { type BoState, type BoWireId, powerOf } from "@/shared/lib/hvac-lab/bo/unit";

export type NodeId = string;

export const BO_WIRES: Readonly<Record<BoWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  line: { ends: ["SWO", "LWI"], colour: "black", name: "Line from the service switch to the low-water cutoff" },
  neutral: { ends: ["JN", "CN"], colour: "white", name: "Neutral to the control" },
  statT1: { ends: ["T1", "ST1"], colour: "red", name: "Thermostat wire, T1" },
  statT2: { ends: ["T2", "ST2"], colour: "white", name: "Thermostat wire, T2" },
  damperOut: { ends: ["DP5", "DM5"], colour: "yellow", name: "Damper drive from the control" },
  damperBack: { ends: ["DP2", "DM2"], colour: "orange", name: "Damper end switch back to the control" },
};

const LINE = polar(120.4, 0);
const LOW = c(24.4);
const ZERO = c(0);

/** Every terminal's voltage right now (a terminal connected to nothing is left out: it floats). */
export function boPots(s: BoState): ReadonlyMap<NodeId, Complex> {
  const parts = s.parts;
  const ctl = s.ctl;
  const p = powerOf(parts, ctl, s.lowWater);
  const live = p.live;
  const m = new Map<NodeId, Complex>();
  const put = (n: NodeId, v: Complex) => m.set(n, v);
  // 120 V: the panel feeds the service switch; neutral is bonded to ground.
  put("SWI", LINE);
  put("JN", ZERO);
  if (live("neutral")) put("CN", ZERO);
  if (p.atSwitch) put("SWO", LINE);
  if (p.atSwitch && live("line")) put("LWI", LINE);
  if (p.control) { put("LWO", LINE); put("CL", LINE); }
  else if (live("neutral")) { put("LWO", ZERO); put("CL", ZERO); }
  // The circulator: the control's relay output to the motor; open, the output sits at neutral through the motor.
  put("CIRC2", ZERO);
  put("CIRC1", s.circOut ? LINE : ZERO);
  // 24 V.
  if (p.control) {
    put("XC", ZERO);
    put("XR", p.low ? LOW : ZERO);
  }
  const low = p.low;
  put("T1", low ? LOW : ZERO);
  if (live("statT1")) put("ST1", low ? LOW : ZERO);
  // The thermostat's contact: closed, ST2 follows ST1; T2 sits at C through the control's input unless the call arrives.
  const stClosed = ctl.call;
  if (live("statT1")) put("ST2", stClosed ? (m.get("ST1") as Complex) : ZERO);
  else if (live("statT2")) put("ST2", ZERO);
  put("T2", low && stClosed && live("statT1") && live("statT2") ? LOW : ZERO);
  // The vent damper: the drive out, its end switch back.
  const driven = low && ["damper", "damperFailed", "prePurge", "trial", "running"].includes(s.phase);
  put("DP5", driven ? LOW : ZERO);
  put("DC", ZERO);
  if (live("damperOut")) put("DM5", driven ? LOW : ZERO);
  // At the damper the end switch passes the drive back once the blade is open; the control sees it through the harness.
  const atDamper = driven && live("damperOut") && s.damperPos > 0.95 && !parts.endSwitchFailed;
  put("DM2", atDamper ? LOW : ZERO);
  put("DP2", atDamper && live("damperBack") ? LOW : ZERO);
  // The limit string.
  put("LS", low ? LOW : ZERO);
  put("SP1", low ? LOW : ZERO);
  const afterSpill = low && !s.spillOpen;
  put("SP2", afterSpill ? LOW : ZERO);
  put("RO1", m.get("SP2") as Complex);
  const afterRollout = afterSpill && !parts.rolloutTripped;
  put("RO2", afterRollout ? LOW : ZERO);
  put("AL1", m.get("RO2") as Complex);
  put("AL2", afterRollout && !parts.auxLimitFailed ? LOW : ZERO);
  // The gas valve.
  put("GVC", ZERO);
  put("PV", low && s.pilotValve ? LOW : ZERO);
  put("MV", low && s.phase === "running" ? LOW : ZERO);
  return m;
}

/** AC volts (true RMS) between two terminals; a floating terminal reads nothing. */
export function readBoVolts(s: BoState, a: NodeId, b: NodeId): number {
  const m = boPots(s);
  const x = m.get(a);
  const y = m.get(b);
  return x && y ? abs(sub(x, y)) : 0;
}

// ------------------------------------------------ the ohmmeter
/** [T] Resistances of this training boiler's parts. */
export const OHMS = { circulator: 58, transformer: 1.4, pilotCoil: 48, mainCoil: 33, damperMotor: 110 } as const;
/** [T] The boiler sensor: a 10 k NTC thermistor (B 3950). */
export const sensorOhms = (f: number) => 10000 * Math.exp(3950 * (1 / ((f - 32) / 1.8 + 273.15) - 1 / 298.15));

function ohmsEdges(s: BoState): { a: NodeId; b: NodeId; ohms: number }[] {
  const parts = s.parts;
  const e: { a: NodeId; b: NodeId; ohms: number }[] = [];
  const add = (a: NodeId, b: NodeId, ohms: number) => { if (Number.isFinite(ohms)) e.push({ a, b, ohms }); };
  const live = (w: BoWireId) => !parts.openWires.includes(w) && !s.ctl.lifted.includes(w);
  for (const w of Object.keys(BO_WIRES) as BoWireId[]) if (live(w)) add(BO_WIRES[w].ends[0], BO_WIRES[w].ends[1], 0.1);
  if (s.ctl.serviceSwitch && !parts.switchOff) add("SWI", "SWO", 0.02);
  add("CIRC1", "CIRC2", parts.circDead ? Infinity : OHMS.circulator);
  add("XR", "XC", parts.transformerOpen ? Infinity : OHMS.transformer);
  add("PV", "GVC", OHMS.pilotCoil);
  add("MV", "GVC", parts.mainCoilOpen ? Infinity : OHMS.mainCoil);
  add("DM5", "DC", parts.damperStuck ? Infinity : OHMS.damperMotor);
  add("SP1", "SP2", s.spillOpen ? Infinity : 0.05);
  add("RO1", "RO2", parts.rolloutTripped ? Infinity : 0.05);
  add("AL1", "AL2", parts.auxLimitFailed ? Infinity : 0.05);
  add("SEN1", "SEN2", parts.sensorOpen ? Infinity : sensorOhms(s.waterF));
  return e;
}

export function readBoOhms(s: BoState, a: NodeId, b: NodeId): number {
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

/** Clamp meter. [T] The circulator 0.8 A running, 1.6 A locked; the control about 0.3 A plus the circulator. */
export function readBoAmps(s: BoState, wire: "circulator" | "line"): number {
  // Running: 0.8 A; spinning in air it unloads (0.5 A); against a closed valve it churns with no flow (0.65 A).
  const p = s.parts;
  const circ = s.circRunning ? (p.valveClosed ? 0.65 : 0.8 * (0.5 + 0.5 * p.airFree)) : s.circHumming ? 1.6 : 0;
  return wire === "circulator" ? circ : s.powered ? circ + 0.3 : 0;
}

/** The flame rod, in microamps DC. */
export const readBoMicroamps = (s: BoState) => (s.pilotLit ? s.flameUa : 0);

/** Is anything energized where an ohmmeter is about to go? */
export function isBoLiveAt(s: BoState, a: NodeId, b: NodeId): boolean {
  const m = boPots(s);
  return abs(m.get(a) ?? ZERO) > 3 || abs(m.get(b) ?? ZERO) > 3;
}
