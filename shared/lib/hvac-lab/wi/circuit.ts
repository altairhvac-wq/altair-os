/**
 * What a meter reads on the walk-in's packaged unit (unit.ts runs the controller). 208 V single phase: two legs of a
 * 208Y/120 restaurant service, 120 V each to ground and 208 V between them. Every terminal carries an AC phasor; a meter
 * reads the difference between two. The controller's relays switch line 1 out to the compressor contactor's coil
 * (through the high pressure switch), the evaporator fan and the defrost contactor's coil; each load's other side is
 * line 2. The ohmmeter reads the parts themselves, power off; the capacitance meter reads the run and start capacitors.
 *
 * Nodes:
 * - PL1/PL2 the breaker's line side, BL1/BL2 its load side, TB1/TB2 the unit's terminal block, G the chassis (ground).
 * - K1/K2/K3 the controller's compressor, defrost and fan outputs. HP1/HP2 the high pressure switch; CCA/CCB the
 *   compressor contactor's coil; DCA/DCB the defrost contactor's coil.
 * - CT1/CT2 the compressor contactor's load side; OL1/OL2 the overload on the common lead; CMC/CMR/CMS the
 *   compressor's common, run and start; RCA/RCB the run capacitor (run to start); SCA/SCB the start capacitor.
 * - CF1/CF2 the condenser fan (across the contactor's load side); EF1/EF2 the evaporator fan (EF1 on output K3).
 * - DH the defrost contactor's hot side out; HL1/HL2 the heater limit; HB the heater bus after it; H1A the first
 *   heater's lead end; DN the contactor's line 2 side out (every heater's other end).
 * - DR1/DR2 the drain line heater, DF1/DF2 the door frame heater (both on all the time).
 * - S1/S2/GN the controller's box probe, defrost probe and probe common inputs; PB1 the box probe's own lead end.
 *
 * Pure module.
 */
import { type Complex, abs, add, c, mul, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";
import { type WiState, type WiWireId, COND_FAN_A, EVAP_FANS_A, HEATER_OHMS, LRA, RLA, powerOf, readGauge } from "@/shared/lib/hvac-lab/wi/unit";

export type NodeId = string;

export const WI_WIRES: Readonly<Record<WiWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  heater1Lead: { ends: ["HB", "H1A"], colour: "black", name: "Defrost heater 1's lead" },
  fanLead: { ends: ["K3", "EF1"], colour: "brown", name: "Evaporator fan lead from the controller" },
  condFanLead: { ends: ["CT1", "CF1"], colour: "black", name: "Condenser fan lead at the contactor" },
  probeLead: { ends: ["S1", "PB1"], colour: "white", name: "Box probe lead at the controller" },
};

const L1 = polar(120.2, 0);
const L2 = polar(120.2, -120);
const ZERO = c(0);

/** Every terminal's voltage right now (a terminal connected to nothing is left out: it floats). */
export function wiPots(s: WiState): ReadonlyMap<NodeId, Complex> {
  const parts = s.parts;
  const p = powerOf(parts, s.ctl);
  const live = p.live;
  const m = new Map<NodeId, Complex>();
  const put = (n: NodeId, v: Complex) => m.set(n, v);
  const both = (a: NodeId, b: NodeId, va: Complex, vb: Complex) => { put(a, va); put(b, vb); };
  put("G", ZERO);
  both("PL1", "PL2", L1, L2);
  if (!p.line) return m;
  both("BL1", "BL2", L1, L2);
  both("TB1", "TB2", L1, L2);
  // The always-on heaters.
  both("DR1", "DR2", L1, L2);
  both("DF1", "DF2", L1, L2);
  // The controller's outputs: closed they carry line 1; open, each sits at line 2 through its load.
  // Closed: K1 and the switch carry line 1 to the coil. Open: they sit at line 2 through the coil, unless the switch is
  // open too, and then K1 connects to nothing.
  const k1 = s.compOut && !parts.compRelayFailed;
  if (k1 || !s.hpsOpen) { put("K1", k1 ? L1 : L2); put("HP1", k1 ? L1 : L2); }
  put("HP2", k1 && !s.hpsOpen ? L1 : L2);
  put("CCA", m.get("HP2") as Complex);
  put("CCB", L2);
  put("K2", s.defrostOut ? L1 : L2);
  both("DCA", "DCB", m.get("K2") as Complex, L2);
  if (s.fanOut) put("K3", L1);
  else if (live("fanLead")) put("K3", L2);
  put("EF1", s.fanOut && live("fanLead") ? L1 : L2);
  put("EF2", L2);

  // The compressor contactor's load side, the condenser fan and the compressor.
  if (s.compClosed) {
    both("CT1", "CT2", L1, L2);
    put("CF2", L2);
    put("CF1", live("condFanLead") ? L1 : L2);
    put("OL1", L1);
    put("CMR", L2);
    // The overload open, the common sits at line 2 through the windings.
    put("OL2", s.overload > 0 ? L2 : L1);
    put("CMC", m.get("OL2") as Complex);
    // Turning, the start winding's back EMF puts it well above line volts against common; stalled it sits near run.
    const line = sub(L2, L1);
    const cms = s.compRunning ? add(L1, mul(line, polar(1.15, 30))) : L2;
    put("CMS", s.overload > 0 ? L2 : cms);
    both("RCA", "RCB", L2, m.get("CMS") as Complex);
    both("SCA", "SCB", L2, m.get("CMS") as Complex);
  }

  // Defrost: the contactor passes line 1 out through the limit to the heater bus, and line 2 to the heaters' far ends.
  if (s.defrostOut) {
    put("DH", L1);
    put("HL1", L1);
    put("DN", L2);
    const limitShut = !parts.heaterLimitOpen;
    put("HL2", limitShut ? L1 : L2);
    put("HB", m.get("HL2") as Complex);
    if (live("heater1Lead")) put("H1A", m.get("HB") as Complex);
    else put("H1A", L2);
  }

  // Probes: a thermistor's low DC signal, near zero on an AC meter.
  for (const n of ["S1", "S2", "GN", "PB1"]) put(n, ZERO);
  return m;
}

/** AC volts (true RMS) between two terminals; a floating terminal reads nothing. */
export function readWiVolts(s: WiState, a: NodeId, b: NodeId): number {
  const m = wiPots(s);
  const x = m.get(a);
  const y = m.get(b);
  return x && y ? abs(sub(x, y)) : 0;
}

// ------------------------------------------------ the ohmmeter
/** [T] Resistances of this training unit's parts (the heaters from their rating, 400 W at 208 V). */
export const OHMS = {
  compCR: 1.4, compCS: 3.6, coil: 480, condFan: 52, evapFan: 60, heater: HEATER_OHMS, drainHeater: 721, doorHeater: 865, contact: 0.05,
} as const;
/** [T] The controller's probes: 10 kΩ NTC thermistors at 77 F (B 3435). */
export const probeOhms = (f: number) => 10000 * Math.exp(3435 * (1 / ((f - 32) / 1.8 + 273.15) - 1 / 298.15));
/** [T] The capacitors' ratings: a dual run capacitor (45 µF to the compressor, 5 µF to the fan) and a start capacitor. */
export const RUN_CAP_UF = 45;
export const START_CAP_RATING = "88-106 µF";
const START_CAP_UF = 97;

function ohmsEdges(s: WiState): { a: NodeId; b: NodeId; ohms: number }[] {
  const parts = s.parts;
  const e: { a: NodeId; b: NodeId; ohms: number }[] = [];
  const addE = (a: NodeId, b: NodeId, ohms: number) => { if (Number.isFinite(ohms)) e.push({ a, b, ohms }); };
  const live = (w: WiWireId) => !parts.openWires.includes(w) && !s.ctl.lifted.includes(w);
  for (const w of Object.keys(WI_WIRES) as WiWireId[]) if (live(w)) addE(WI_WIRES[w].ends[0], WI_WIRES[w].ends[1], 0.1);
  if (s.ctl.breaker && !parts.breakerTripped) { addE("PL1", "BL1", OHMS.contact); addE("PL2", "BL2", OHMS.contact); }
  addE("BL1", "TB1", 0.1);
  addE("BL2", "TB2", 0.1);
  addE("HP1", "HP2", s.hpsOpen ? Infinity : OHMS.contact);
  addE("K1", "HP1", 0.1);
  addE("HP2", "CCA", 0.1);
  addE("CCA", "CCB", s.parts.contactorCoilOpen ? Infinity : OHMS.coil);
  addE("K2", "DCA", 0.1);
  addE("DCA", "DCB", OHMS.coil);
  addE("OL1", "OL2", s.overload > 0 ? Infinity : OHMS.contact);
  addE("CT1", "OL1", 0.1);
  addE("OL2", "CMC", 0.1);
  addE("CT2", "CMR", 0.1);
  addE("CMC", "CMR", OHMS.compCR);
  addE("CMC", "CMS", OHMS.compCS);
  addE("CMR", "RCA", 0.1);
  addE("CMS", "RCB", 0.1);
  addE("CMR", "SCA", 0.1);
  addE("CMS", "SCB", 0.1);
  addE("CF1", "CF2", parts.condFanDead ? Infinity : OHMS.condFan);
  addE("CT2", "CF2", 0.1);
  addE("EF1", "EF2", parts.evapFanDead ? Infinity : OHMS.evapFan);
  addE("DH", "HL1", 0.1);
  addE("HL1", "HL2", parts.heaterLimitOpen ? Infinity : OHMS.contact);
  addE("HL2", "HB", 0.1);
  // Three heaters from the bus to DN; heaters 2 and 3 fail first.
  addE("H1A", "DN", parts.heatersOpen >= 3 ? Infinity : OHMS.heater);
  addE("HB", "DN", parts.heatersOpen >= 2 ? Infinity : OHMS.heater);
  addE("HB", "DN", parts.heatersOpen >= 1 ? Infinity : OHMS.heater);
  addE("DR1", "DR2", parts.drainHeaterOpen ? Infinity : OHMS.drainHeater);
  addE("DF1", "DF2", parts.doorHeaterOpen ? Infinity : OHMS.doorHeater);
  addE("PB1", "GN", parts.controlProbeOpen ? Infinity : probeOhms(s.boxF));
  // A loose defrost probe hangs in the box air, not on the coil.
  addE("S2", "GN", parts.defrostProbeOpen ? Infinity : probeOhms(parts.defrostProbeLoose ? s.boxF : s.coilF));
  return e;
}

export function readWiOhms(s: WiState, a: NodeId, b: NodeId): number {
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

/** The capacitance meter, across a capacitor's two terminals (power off, discharged). */
export function readWiMicrofarads(s: WiState, a: NodeId, b: NodeId): number {
  const pair = (x: NodeId, y: NodeId) => (a === x && b === y) || (a === y && b === x);
  if (pair("RCA", "RCB")) return RUN_CAP_UF + 0.3;
  if (pair("SCA", "SCB")) return s.parts.startCapFailed ? 0 : START_CAP_UF;
  return 0;
}

// ------------------------------------------------ the clamp meter
export type WiClamp = "line" | "common" | "condFan" | "evapFan" | "heaters";
export const WI_CLAMPS: Readonly<Record<WiClamp, string>> = {
  line: "the unit's line 1 supply", common: "the compressor's common lead", condFan: "the condenser fan's lead", evapFan: "the evaporator fan's lead", heaters: "the defrost heaters' supply",
};
/** [T] Running amps follow the load: head pressure and suction. Locked, a compressor draws its locked-rotor amps. */
export function compAmps(s: WiState): number {
  if (s.stalled > 0) return LRA;
  if (!s.compRunning) return 0;
  return RLA * (0.4 + 0.0012 * readGauge(s, "discharge") + 0.003 * readGauge(s, "suction"));
}
export function readWiAmps(s: WiState, clamp: WiClamp): number {
  const parts = s.parts;
  const fan = s.condFan ? COND_FAN_A : 0;
  const evap = s.evapFans ? EVAP_FANS_A : 0;
  const heaters = s.heaterCount * (208 / HEATER_OHMS);
  switch (clamp) {
    case "common":
      return compAmps(s);
    case "condFan":
      return fan;
    case "evapFan":
      return evap;
    case "heaters":
      return heaters;
    case "line": {
      if (!s.line) return 0;
      const always = (parts.drainHeaterOpen ? 0 : 208 / OHMS.drainHeater) + (parts.doorHeaterOpen ? 0 : 208 / OHMS.doorHeater) + 0.08;
      const coils = (s.compClosed ? 0.04 : 0) + (s.defrostOut ? 0.04 : 0);
      return compAmps(s) + fan + evap + heaters + always + coils;
    }
  }
}

/** Is anything energized where an ohmmeter is about to go? */
export function isWiLiveAt(s: WiState, a: NodeId, b: NodeId): boolean {
  const m = wiPots(s);
  return abs(m.get(a) ?? ZERO) > 3 || abs(m.get(b) ?? ZERO) > 3;
}
