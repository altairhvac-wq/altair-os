/**
 * What a meter reads in the chiller plant (unit.ts runs the controller). A 480Y/277 V three-phase service: 277 V each
 * phase to ground, 480 V between phases. Every terminal carries an AC phasor; a meter reads the difference between two.
 *
 * Power: the building's feeder lands on the drive cabinet's main breaker (line side ML1-ML3, always live); through the
 * breaker and the drive's input fuses it feeds DL1-DL3 (the fuses' load side), the drive's input. The starter's leads to the motor (T1-T3) are live while
 * the compressor runs. The pumps' and the tower fan's starters (in the plant's motor control centre) take the same
 * service; the oil pump's contactor is in the chiller's power panel.
 * Control: a control power transformer, its primary on DL1-DL2 (480 V), its secondary X1-X2 120 V (X2 grounded), the
 * secondary fuse FU from X1 (F1A) to the control hot (F1B). The PIC6 controller's relay outputs switch that 120 V to the
 * starters' coils (each coil's other side on X2): chilled water pump (OCP), condenser water pump (ODP), tower fan low
 * and high (OTL, OTH), oil pump (OOP), and the oil heater (OHT; heater OH1-OH2).
 * Inputs: the flow switches are dry contacts on the controller's own 24 V (V24 to the input common INC): the chilled
 * water switch FC1-FC2 to input IN1, the condenser water switch FD1-FD2 to input IN2. The leaving chilled water
 * thermistor reads at LW1-LW2 (ohms); the evaporator pressure transducer runs on 5 V DC (ET5, ETG) and answers on ETS.
 *
 * Nodes:
 * - ML1-ML3, DL1-DL3, T1-T3, G (ground). H1/H2 the control transformer's primary (on DL1/DL2), X1/X2 its secondary,
 *   F1A/F1B the secondary fuse.
 * - OCP, ODP, OTL, OTH, OOP, OHT the controller's outputs; OH1/OH2 the oil heater.
 * - PC1-PC3 the chilled water pump's motor leads, PD1-PD3 the condenser water pump's, TL1-TL3 and TW1-TW3 the tower fan's low and high speed leads (a two-winding motor, its
 *   two contactors interlocked),
 *   OK1-OK3 the oil pump contactor's load side, OP1-OP3 the oil pump motor's leads.
 * - V24, INC, FC1/FC2, IN1, FD1/FD2, IN2; LW1/LW2 (the sensor's lead end LWS); ET5, ETS, ETG.
 *
 * [T] marks the training plant's own numbers where the manuals give none. Pure module.
 */
import { type Complex, abs, c, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";
import { satPsig } from "@/shared/lib/hvac-lab/ch/r134a";
import { type ChState, type ChWireId, RLA, powerOf } from "@/shared/lib/hvac-lab/ch/unit";

export type NodeId = string;

export const CH_WIRES: Readonly<Record<ChWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  chwSwitchLead: { ends: ["FC2", "IN1"], colour: "red", name: "Chilled water flow switch lead at the controller" },
  cwSwitchLead: { ends: ["FD2", "IN2"], colour: "red", name: "Condenser water flow switch lead at the controller" },
  oilPumpLead: { ends: ["OK1", "OP1"], colour: "black", name: "Oil pump motor lead at its contactor" },
  lcwSensorLead: { ends: ["LWS", "LW1"], colour: "white", name: "Leaving chilled water sensor lead at the controller" },
};

const PHASE = 277.1;
const ZERO = c(0);
const X1 = polar(120, 0);
const V24 = polar(24, 0);

/** [T] Low line from the utility: 88% of nominal (about 422 V between phases). */
export const LOW_LINE = 0.88;

/** The three phases as the feeder brings them (a swapped pair reverses the rotation but no single reading). */
function phases(s: ChState): readonly [Complex, Complex, Complex] {
  const k = (s.parts.lowLine ? LOW_LINE : 1) * PHASE;
  const a = polar(k, 0);
  const b = polar(k, -120);
  const cc = polar(k, 120);
  return s.parts.phaseReversed ? [b, a, cc] : [a, b, cc];
}

/** Is the oil heater on? The controller heats the sump while the compressor is off and the oil is below 152 F. */
export const oilHeaterOn = (s: ChState) => s.control && !s.compRunning && !s.parts.oilHeaterOpen && s.oilF < 152;

/** Every terminal's voltage right now (a terminal connected to nothing is left out: it floats). */
export function chPots(s: ChState): ReadonlyMap<NodeId, Complex> {
  const parts = s.parts;
  const p = powerOf(parts, s.ctl);
  const live = p.live;
  const m = new Map<NodeId, Complex>();
  const put = (n: NodeId, v: Complex) => m.set(n, v);
  put("G", ZERO);
  const [a, b, cc] = phases(s);
  // The feeder is always live on the main breaker's line side; the breaker off (left off, or opened to test) kills the rest.
  // A blown feeder fuse at the switchgear (upstream) leaves the third leg dead right from the feeder lugs.
  put("ML1", a); put("ML2", b);
  if (!parts.phaseLost) put("ML3", cc);
  if (!s.ctl.disconnect || parts.mainOff) return m;
  put("DL1", a); put("DL2", b);
  if (!parts.phaseLost) put("DL3", cc);
  put("H1", a); put("H2", b);
  // The control transformer: its secondary is isolated, X2 bonded to ground.
  put("X1", X1); put("X2", ZERO); put("F1A", X1);
  const three = (n1: NodeId, n2: NodeId, n3: NodeId, on: boolean) => {
    if (!on) return;
    put(n1, a); put(n2, b);
    if (!parts.phaseLost) put(n3, cc);
  };
  // The motor leads, while the starter holds it in.
  three("T1", "T2", "T3", s.compRunning);
  if (!p.control) return m;
  put("F1B", X1);
  // The controller's outputs: closed they carry the control hot; open, each sits at X2 through its coil.
  const out = (n: NodeId, on: boolean) => put(n, on ? X1 : ZERO);
  out("OCP", s.chwPumpOut);
  out("ODP", s.cwPumpOut);
  out("OTL", s.towerLow && !s.towerHigh); // calling high drops low
  out("OTH", s.towerHigh);
  out("OOP", s.oilPumpOut);
  const heat = oilHeaterOn(s);
  out("OHT", heat);
  put("OH1", heat ? X1 : ZERO); put("OH2", ZERO);
  // The starters' load sides.
  three("PC1", "PC2", "PC3", s.chwPumpOut);
  three("PD1", "PD2", "PD3", s.cwPumpOut);
  // Two speeds, two windings: the starter's interlock drops the low contactor out before the high one pulls in.
  three("TL1", "TL2", "TL3", s.towerLow && !s.towerHigh);
  three("TW1", "TW2", "TW3", s.towerHigh);
  three("OK1", "OK2", "OK3", s.oilPumpOut);
  if (s.oilPumpOut) {
    // A broken lead leaves the motor's first lead sitting between the other two (through its windings).
    const far = parts.phaseLost ? b : cc;
    put("OP1", live("oilPumpLead") ? a : c((b.re + far.re) / 2, (b.im + far.im) / 2));
    put("OP2", b);
    if (!parts.phaseLost) put("OP3", cc);
  }
  // The flow switches on the controller's 24 V: closed, the input sees 24 V; open, it sits at the common.
  put("V24", V24); put("INC", ZERO);
  const flowSwitch = (f1: NodeId, f2: NodeId, inp: NodeId, closed: boolean, lead: ChWireId) => {
    put(f1, V24);
    if (closed) put(f2, V24);
    else if (live(lead)) put(f2, ZERO);
    put(inp, closed && live(lead) ? V24 : ZERO);
  };
  flowSwitch("FC1", "FC2", "IN1", s.chwFlow > 0 && !parts.chwSwitchFailed, "chwSwitchLead");
  flowSwitch("FD1", "FD2", "IN2", s.cwFlow > 0, "cwSwitchLead");
  // The thermistor and the transducer are DC: near zero on an AC meter.
  for (const n of ["LW1", "LW2", "LWS", "ET5", "ETS", "ETG"]) put(n, ZERO);
  return m;
}

/** AC volts (true RMS) between two terminals; a floating terminal reads nothing. */
export function readChVolts(s: ChState, a: NodeId, b: NodeId): number {
  const m = chPots(s);
  const x = m.get(a);
  const y = m.get(b);
  return x && y ? abs(sub(x, y)) : 0;
}

// ------------------------------------------------ DC volts: the evaporator pressure transducer
/** [T] A 0-250 psia ratiometric transducer: 0.5 V at 0 psia, 4.5 V at 250 psia, on a 5.0 V supply. */
export const transducerVolts = (psig: number) => 0.5 + (4 * (psig + 14.7)) / 250;
export function readChDcVolts(s: ChState, a: NodeId, b: NodeId): number {
  if (!s.control) return 0;
  const dc: Record<string, number> = { ET5: 5.0, ETG: 0, ETS: s.parts.evapTransducerFailed ? 0 : transducerVolts(satPsig(s.evapSatF)) };
  if (!(a in dc) || !(b in dc)) return 0;
  return Math.round((dc[a] - dc[b]) * 1000) / 1000;
}

// ------------------------------------------------ the ohmmeter
/** [T] Resistances of this plant's parts. */
export const OHMS = {
  motorWinding: 0.03, chwPump: 0.9, cwPump: 0.6, towerFan: 0.8, towerFanLow: 2.1, oilPump: 14, oilHeater: 14.4, starterCoil: 28, cptSecondary: 0.4, cptPrimary: 9, contact: 0.05,
} as const;
/** [T] The leaving chilled water sensor: a 5 kΩ NTC thermistor at 77 F (B 3950), the kind the PIC6 reads. */
export const thermistorOhms = (f: number) => 5000 * Math.exp(3950 * (1 / ((f - 32) / 1.8 + 273.15) - 1 / 298.15));

type Edge = { a: NodeId; b: NodeId; ohms: number };
function ohmsEdges(s: ChState): Edge[] {
  const parts = s.parts;
  const e: Edge[] = [];
  const addE = (a: NodeId, b: NodeId, ohms: number) => { if (Number.isFinite(ohms)) e.push({ a, b, ohms }); };
  const live = (w: ChWireId) => !parts.openWires.includes(w) && !s.ctl.lifted.includes(w);
  for (const w of Object.keys(CH_WIRES) as ChWireId[]) if (live(w)) addE(CH_WIRES[w].ends[0], CH_WIRES[w].ends[1], 0.1);
  if (s.ctl.disconnect && !parts.mainOff) {
    addE("ML1", "DL1", OHMS.contact); addE("ML2", "DL2", OHMS.contact);
    addE("ML3", "DL3", OHMS.contact);
  }
  addE("DL1", "H1", 0.1); addE("DL2", "H2", 0.1);
  addE("H1", "H2", OHMS.cptPrimary);
  addE("X1", "X2", OHMS.cptSecondary);
  addE("X1", "F1A", 0.1);
  addE("F1A", "F1B", parts.ctrlFuseOpen ? Infinity : OHMS.contact);
  addE("X2", "G", 0.1);
  // A wye-connected motor: each pair of leads reads two windings.
  const wye = (n1: NodeId, n2: NodeId, n3: NodeId, per: number, open = false) => {
    const w = open ? Infinity : per * 2;
    addE(n1, n2, w); addE(n2, n3, w); addE(n1, n3, w);
  };
  wye("T1", "T2", "T3", OHMS.motorWinding);
  wye("PC1", "PC2", "PC3", OHMS.chwPump, parts.chwPumpDead);
  wye("PD1", "PD2", "PD3", OHMS.cwPump, parts.cwPumpDead);
  wye("TL1", "TL2", "TL3", OHMS.towerFanLow, parts.towerFanDead);
  wye("TW1", "TW2", "TW3", OHMS.towerFan, parts.towerFanDead);
  wye("OP1", "OP2", "OP3", OHMS.oilPump, parts.oilPumpDead);
  // The starters' coils, from each output to X2.
  for (const o of ["OCP", "ODP", "OTL", "OTH", "OOP"]) addE(o, "X2", OHMS.starterCoil);
  addE("OHT", "OH1", 0.1);
  addE("OH2", "X2", 0.1);
  addE("OH1", "OH2", parts.oilHeaterOpen ? Infinity : OHMS.oilHeater);
  // The flow switches' contacts (power off, they read as they sit: open with no flow).
  addE("FC1", "FC2", s.chwFlow > 0 && !parts.chwSwitchFailed ? OHMS.contact : Infinity);
  addE("FD1", "FD2", s.cwFlow > 0 ? OHMS.contact : Infinity);
  addE("V24", "FC1", 0.1); addE("V24", "FD1", 0.1);
  // The leaving water sensor, in its well; read at the controller's terminals, through its lead.
  addE("LWS", "LW2", parts.lcwSensorOpen ? Infinity : thermistorOhms(s.lcw));
  return e;
}

export function readChOhms(s: ChState, a: NodeId, b: NodeId): number {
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
export type ChClamp = "motorA" | "motorC" | "chwPump" | "cwPump" | "towerFan" | "oilPump" | "oilHeater";
export const CH_CLAMPS: Readonly<Record<ChClamp, string>> = {
  motorA: "the compressor motor's T1 lead", motorC: "the compressor motor's T3 lead", chwPump: "the chilled water pump's lead",
  cwPump: "the condenser water pump's lead", towerFan: "the tower fan starter's feed lead", oilPump: "the oil pump's lead", oilHeater: "the oil heater's lead",
};
/** [T] Running amps at 460 V: a 25 hp chilled water pump, a 40 hp condenser water pump, a 30 hp two-speed tower fan, a 1.5 hp oil pump, a 1 kW oil heater. */
export const PUMP_AMPS = { chwPump: 30, cwPump: 48, towerHigh: 38, towerLow: 12, oilPump: 2.6, oilHeater: 8.3 } as const;
export function readChAmps(s: ChState, clamp: ChClamp): number {
  const parts = s.parts;
  const p = powerOf(parts, s.ctl);
  const fed = p.line && !parts.phaseReversed;
  switch (clamp) {
    case "motorA":
      return s.compRunning ? (s.amps / 100) * RLA : 0;
    case "motorC":
      return s.compRunning && !parts.phaseLost ? (s.amps / 100) * RLA : 0;
    case "chwPump":
      return s.chwPumpOut && fed && !parts.phaseLost && !parts.chwPumpDead ? PUMP_AMPS.chwPump * (parts.chwValveClosed ? 0.55 : 1) : 0;
    case "cwPump":
      return s.cwPumpOut && fed && !parts.phaseLost && !parts.cwPumpDead ? PUMP_AMPS.cwPump * (0.6 + 0.4 * parts.cwStrainer) : 0;
    case "towerFan":
      return fed && !parts.phaseLost && !parts.towerFanDead ? (s.towerHigh ? PUMP_AMPS.towerHigh : s.towerLow ? PUMP_AMPS.towerLow : 0) : 0;
    case "oilPump":
      return s.oilPumpOut && fed && !parts.phaseLost && !parts.oilPumpDead && p.live("oilPumpLead") ? PUMP_AMPS.oilPump : 0;
    case "oilHeater":
      return oilHeaterOn(s) ? PUMP_AMPS.oilHeater : 0;
  }
}

/** Is anything energized where an ohmmeter is about to go? */
export function isChLiveAt(s: ChState, a: NodeId, b: NodeId): boolean {
  const m = chPots(s);
  return abs(m.get(a) ?? ZERO) > 3 || abs(m.get(b) ?? ZERO) > 3;
}
