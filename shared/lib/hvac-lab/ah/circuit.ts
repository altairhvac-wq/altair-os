/**
 * What a meter reads on the air handler (unit.ts runs the controller and the drive). A 480Y/277 V service feeds the
 * fan's drive through a fused disconnect; the drive's own terminals are 24 V DC; the controller and its actuators run on
 * 24 V AC from a transformer in the control panel.
 *
 * Power: the disconnect's line side ML1-ML3 (always live), its fuses' load side DL1-DL3, the drive's input. The drive's
 * output to the motor, T1-T3, carries volts in proportion to its frequency. The control transformer's primary H1-H2 sits
 * on DL1-DL2 (480 V); its secondary X1 (24 V, through its built-in breaker) and X2 (common, grounded).
 * The controller is a Trane Tracer UC600 [UC600]: its universal inputs set to "24 Vac detect" (BAS-SVX45K p.57) take the
 * 24 V AC status inputs: the fan-proving switch FP1 (X1) to FP2, landing on UI8 (node BI1); the drive's fault relay RO3,
 * 25 (X1) to 26, landing on UI14 (BI4); the freezestat's alarm pole on UI13 (BI3, 24 V when tripped). Its binary outputs
 * are powered (wet) 24 V AC, so the fan's start goes through a pilot relay, as the manual says for a dry contact: BO1
 * (24 V AC when the controller calls for the fan) drives the coil of a RIBU1C relay-in-a-box (white/blue to BO1, white/yellow
 * to the common), and the RIB's contact (yellow C, orange N.O.) carries the drive's +24 V DC to DI1.
 * The drive's 24 V DC [ABB]: +24 V (D24) and DCOM; the RIB's contact (BOC from D24 to BON) closes onto DI1 (start); the safety string runs D24 through the freezestat (FZ1-FZ2) and the smoke detector's contact (SD1-SD2) to
 * DI4 (start interlock 1). The speed reference: the controller's AO1 (2-10 V) to the drive's AI1 (AGND its common).
 * The actuators [BEL]: 24 V AC on wires 1 (X2) and 2 (X1), the command on wire 3 (AO2 chilled water, AO3 hot water, AO4
 * the outdoor air damper), feedback on wire 5 (FB2, FB3, FB4), all against the controller's common AC.
 * The static transducer answers 0-10 V DC for 0-5 in. w.c. on SP. The thermistors read at SA, MA and OA (to AC).
 *
 * [T] marks the training unit's own numbers. Pure module.
 */
import { type Complex, abs, c, polar, sub } from "@/shared/lib/hvac-lab/ac/phasor";
import { type AhState, type AhWireId, FLA, ntcOhms, powerOf } from "@/shared/lib/hvac-lab/ah/unit";

export type NodeId = string;

export const AH_WIRES: Readonly<Record<AhWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  speedLead: { ends: ["AO1", "AI1"], colour: "white", name: "Speed signal lead, controller AO1 to the drive's AI1" },
};

const PHASE = 277.1;
const ZERO = c(0);
const X1 = polar(24, 0);

/** The DC terminals: they read near zero on an AC meter. */
const DC_NODES = ["D24", "DCOM", "BOC", "BON", "DI1", "DI4", "FZ1", "FZ2", "SD1", "SD2", "AO1", "AI1", "AGND", "AO2", "AO3", "AO4", "FB2", "FB3", "FB4", "SP", "AC", "SA", "MA", "OA"];

/** Every terminal's AC voltage right now (a terminal connected to nothing is left out: it floats). */
export function ahPots(s: AhState): ReadonlyMap<NodeId, Complex> {
  const parts = s.parts;
  const m = new Map<NodeId, Complex>();
  const put = (n: NodeId, v: Complex) => m.set(n, v);
  put("G", ZERO);
  // The motor's frame and its terminal box's ground screw, bonded to the drive's ground.
  put("MG", ZERO);
  const a = polar(PHASE, 0);
  const b = polar(PHASE, -120);
  const cc = polar(PHASE, 120);
  put("ML1", a); put("ML2", b); put("ML3", cc);
  if (!s.ctl.disconnect) return m;
  // The fuses' line ends (FT, the clips under the switch's blades) follow the line through the closed switch.
  put("FT1", a); put("FT2", b); put("FT3", cc);
  put("DL1", a); put("DL2", b);
  // A blown fuse: its load side is fed back through the drive's input from the other two phases (the middle of L1 and
  // L2), so the meter reads about 416 V across the fuse, where a good fuse reads 0.
  put("DL3", parts.phaseLost ? polar(PHASE / 2, -60) : cc);
  put("H1", a); put("H2", b);
  // The drive's output: volts per hertz.
  if (s.driveRun) {
    const k = s.hz / 60;
    put("T1", polar(PHASE * k, 0)); put("T2", polar(PHASE * k, -120)); put("T3", polar(PHASE * k, 120));
    // The same leads at the motor's terminal box (MT1-MT3), the far end of the drive's output cable.
    put("MT1", polar(PHASE * k, 0)); put("MT2", polar(PHASE * k, -120)); put("MT3", polar(PHASE * k, 120));
  }
  for (const n of DC_NODES) put(n, ZERO);
  put("X2", ZERO);
  if (!s.control) return m;
  put("X1", X1);
  // The 24 V inputs: closed, the input sees 24 V; open, it sits at the common through the input.
  put("FP1", X1);
  const proof = s.proven;
  put("FP2", proof ? X1 : ZERO); put("BI1", proof ? X1 : ZERO);
  put("R25", X1);
  const fault = s.driveFault !== "";
  put("R26", fault ? X1 : ZERO); put("BI4", fault ? X1 : ZERO);
  put("BI3", s.freezeTripped ? X1 : ZERO);
  // BO1: the controller's powered output to the fan start relay's coil; the coil's other lead on the common.
  put("BO1", s.fanCmd ? X1 : ZERO);
  return m;
}

/** AC volts (true RMS) between two terminals; a floating terminal reads nothing. */
export function readAhVolts(s: AhState, a: NodeId, b: NodeId): number {
  const m = ahPots(s);
  const x = m.get(a);
  const y = m.get(b);
  return x && y ? abs(sub(x, y)) : 0;
}

/** Every DC terminal's voltage, against the commons (DCOM, AGND and AC are tied together through the speed cable). */
export function ahDc(s: AhState): Readonly<Record<string, number>> {
  const parts = s.parts;
  const p = powerOf(parts, s.ctl);
  // The commons are one point: the drive's DCOM and AGND, the controller's analog common and the 24 V AC common X2,
  // grounded at the transformer (so the actuators' wire 1, on X2, is a good DC common for their signals).
  const out: Record<string, number> = { DCOM: 0, AGND: 0, AC: 0, X2: 0, G: 0 };
  if (s.line) {
    const d24 = 24;
    out.D24 = d24; out.BOC = d24; out.FZ1 = d24;
    // the RIB's contact: closed when its coil has the controller's 24 V AC
    const on = s.fanCmd && s.control ? d24 : 0;
    out.BON = on; out.DI1 = on;
    const fz = s.freezeTripped ? 0 : d24;
    out.FZ2 = fz; out.SD1 = fz;
    const sd = parts.smoke ? 0 : fz;
    out.SD2 = sd; out.DI4 = sd;
  }
  if (s.control) {
    const y = (pct: number) => 2 + (8 * pct) / 100;
    out.AO1 = y(s.speedCmd);
    out.AO2 = y(s.chwCmd); out.FB2 = y(s.chwPos);
    out.AO3 = y(s.hwCmd); out.FB3 = y(s.hwPos);
    out.AO4 = y(s.oaCmd); out.FB4 = y(s.oaPos);
    out.SP = parts.staticPegged ? 10 : parts.staticTubeOff ? 0 : Math.min(10, 2 * s.static);
  }
  if (s.line) out.AI1 = s.control && p.live("speedLead") ? (out.AO1 ?? 0) : 0;
  return out;
}

export function readAhDcVolts(s: AhState, a: NodeId, b: NodeId): number {
  const dc = ahDc(s);
  if (!(a in dc) || !(b in dc)) return 0;
  return Math.round((dc[a] - dc[b]) * 1000) / 1000;
}

// ------------------------------------------------ the ohmmeter
/** [T] Resistances of this unit's parts. */
export const OHMS = { winding: 1.2, cptPrimary: 60, cptSecondary: 0.8, contact: 0.05, fuse: 0.01, loads24: 18, short: 0.1 } as const;

type Edge = { a: NodeId; b: NodeId; ohms: number };
function ohmsEdges(s: AhState): Edge[] {
  const parts = s.parts;
  const e: Edge[] = [];
  const addE = (a: NodeId, b: NodeId, ohms: number) => { if (Number.isFinite(ohms)) e.push({ a, b, ohms }); };
  const live = (w: AhWireId) => !parts.openWires.includes(w) && !s.ctl.lifted.includes(w);
  for (const w of Object.keys(AH_WIRES) as AhWireId[]) if (live(w)) addE(AH_WIRES[w].ends[0], AH_WIRES[w].ends[1], 0.2);
  // The switch's blades (line lug to the fuse's line end), then each fuse (its line end to its load end).
  if (s.ctl.disconnect) { addE("ML1", "FT1", OHMS.contact); addE("ML2", "FT2", OHMS.contact); addE("ML3", "FT3", OHMS.contact); }
  addE("FT1", "DL1", OHMS.fuse); addE("FT2", "DL2", OHMS.fuse);
  if (!parts.phaseLost) addE("FT3", "DL3", OHMS.fuse);
  addE("DL1", "H1", 0.1); addE("DL2", "H2", 0.1);
  addE("H1", "H2", OHMS.cptPrimary);
  // The 24 V side: the winding (X2 to XW) feeds the 24V terminal (X1) through the transformer's own breaker, and the
  // field wiring (the controller and the actuators, about 18 ohms on an ohmmeter) hangs between X1 and X2. Tripped, the
  // breaker is open, so X1 to X2 reads the field wiring alone; the breaker call's chafed actuator lead, touching a duct
  // flange, shorts X1 to ground (X2 is grounded too), so it reads near zero. Healthy, it reads the winding, under an
  // ohm; tripped with no short it would read the loads. (It read open before: a burnt winding, not a short.)
  addE("X2", "XW", OHMS.cptSecondary);
  addE("XW", "X1", parts.ctrlBreaker ? Infinity : OHMS.contact);
  addE("X1", "X2", OHMS.loads24);
  if (parts.ctrlBreaker) addE("X1", "G", OHMS.short);
  addE("X2", "G", 0.1);
  // The motor: a wye, each pair of leads reads two windings, at its terminal box (MT1-MT3) or back at the drive's T1-T3
  // through the output cable. Its frame is bonded to ground; a sound winding reads open to it.
  addE("T1", "MT1", 0.02); addE("T2", "MT2", 0.02); addE("T3", "MT3", 0.02);
  addE("MT1", "TN", OHMS.winding); addE("MT2", "TN", OHMS.winding); addE("MT3", "TN", OHMS.winding);
  addE("MG", "G", 0.01);
  // The safeties' contacts, as they sit.
  addE("FZ1", "FZ2", s.freezeTripped ? Infinity : OHMS.contact);
  // Its alarm pole (LINE 1 from X1, M1 out to UI13): closes when it trips.
  addE("X1", "BI3", s.freezeTripped ? OHMS.contact : Infinity);
  addE("SD1", "SD2", parts.smoke ? Infinity : OHMS.contact);
  addE("FP1", "FP2", s.proven ? OHMS.contact : Infinity);
  // The thermistors, read at the controller's terminals with its input plug pulled (lead and sensor together).
  const sat = parts.satOpen ? Infinity : ntcOhms(s.sat);
  const matRaw = ntcOhms(s.mat);
  const mat = Number.isFinite(parts.matLeakOhms) ? (matRaw * parts.matLeakOhms) / (matRaw + parts.matLeakOhms) : matRaw;
  // The outdoor air sensor's head (OAS) reaches the controller's UI3 through a splice in its box: a corroded splice
  // sits between them, so the head reads the thermistor alone and UI3 reads it plus the splice (halve the run).
  addE("SA", "AC", sat); addE("MA", "AC", mat);
  addE("OAS", "AC", ntcOhms(s.ctl.oatF ?? 92)); addE("OAS", "OA", 0.2 + parts.oatSeriesOhms);
  return e;
}

/** Ohms between two terminals: series and parallel paths through the edges (a small resistor network). */
export function readAhOhms(s: AhState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const edges = ohmsEdges(s);
  const nodes = [...new Set(edges.flatMap((x) => [x.a, x.b]).concat([a, b]))];
  // Reachability first: an open circuit reads infinite.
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
  // Nodal analysis: 1 A into a, b grounded; the voltage at a is the resistance.
  const keep = nodes.filter((n) => reached.has(n) && n !== b);
  const k = new Map(keep.map((n, i) => [n, i]));
  const size = keep.length;
  const g: number[][] = Array.from({ length: size }, () => new Array(size).fill(0));
  const rhs = new Array(size).fill(0);
  for (const x of edges) {
    if (!reached.has(x.a) || !reached.has(x.b)) continue;
    const y = 1 / Math.max(x.ohms, 1e-6);
    const i = k.get(x.a);
    const j = k.get(x.b);
    if (i !== undefined) g[i][i] += y;
    if (j !== undefined) g[j][j] += y;
    if (i !== undefined && j !== undefined) { g[i][j] -= y; g[j][i] -= y; }
  }
  rhs[k.get(a) as number] = 1;
  // Gaussian elimination.
  for (let col = 0; col < size; col += 1) {
    let piv = col;
    for (let r = col + 1; r < size; r += 1) if (Math.abs(g[r][col]) > Math.abs(g[piv][col])) piv = r;
    [g[col], g[piv]] = [g[piv], g[col]];
    [rhs[col], rhs[piv]] = [rhs[piv], rhs[col]];
    const d = g[col][col];
    if (Math.abs(d) < 1e-15) continue;
    for (let r = 0; r < size; r += 1) {
      if (r === col) continue;
      const f = g[r][col] / d;
      if (f === 0) continue;
      for (let cc2 = col; cc2 < size; cc2 += 1) g[r][cc2] -= f * g[col][cc2];
      rhs[r] -= f * rhs[col];
    }
  }
  const ia = k.get(a) as number;
  const v = rhs[ia] / g[ia][ia];
  return v > 4e6 ? Infinity : v;
}

// ------------------------------------------------ the clamp meter
export type AhClamp = "fanMotor";
export const AH_CLAMPS: Readonly<Record<AhClamp, string>> = { fanMotor: "the fan motor's T1 lead" };
export function readAhAmps(s: AhState, clamp: AhClamp): number {
  return clamp === "fanMotor" && s.driveRun ? s.amps : 0;
}
export const MOTOR_FLA = FLA;

/** Is anything energized where an ohmmeter is about to go? */
export function isAhLiveAt(s: AhState, a: NodeId, b: NodeId): boolean {
  const m = ahPots(s);
  const dc = ahDc(s);
  return abs(m.get(a) ?? ZERO) > 3 || abs(m.get(b) ?? ZERO) > 3 || Math.abs(dc[a] ?? 0) > 1 || Math.abs(dc[b] ?? 0) > 1;
}
