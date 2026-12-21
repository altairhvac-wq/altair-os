/**
 * The training heat pump's wiring, solved as a real alternating-current circuit (the AC's phasor solver).
 *
 * ============ THE WIRING ============
 * A 3-ton R-410A split heat pump with an electric air handler, single phase 208/230 V, as drawn on the diagrams of
 * the common time-and-temperature defrost systems [M: Goodman SSZ/PCBDM133-style board, Carrier/Bryant HK32EA-style]:
 *  - Outdoor 240 V: panel -> 2-pole breaker -> disconnect fuses -> whip -> single-pole contactor (L1 switched, L2 on
 *    the shunt bar). T1 -> compressor C. L2 -> capacitor C -> compressor R and the fan's run lead; HERM -> S.
 *    The outdoor fan's common runs THROUGH the defrost board's fan relay (T1 -> board FAN -> fan common), so the
 *    board can stop the fan during defrost.
 *  - Air handler 240 V, its own breaker: the transformer primary, the blower (through the blower relay), and two heat
 *    strip stages, each relay -> limit -> fusible link -> element.
 *  - 24 V from the air handler's transformer -> 3 A fuse -> R. Thermostat: Y (compressor), O (reversing valve, energized
 *    in cooling), G (blower), W2 (aux heat). Emergency heat drops Y and sends W2 and G.
 *  - Five wires to the outdoor unit: R, C, Y, O, W2. Y goes through the low and high pressure switches to the
 *    contactor coil. O goes through the board to the reversing valve's coil. The board sends W2 back to the air
 *    handler during defrost, so the strips warm the air while the outdoor coil is being cleared.
 *  - The defrost board's coil sensor is a switch on the outdoor coil: closed below about 30 F, open again above 65 F.
 *
 * ============ WHERE THE NUMBERS COME FROM ============
 * [M] printed on the nameplate or a part (RLA 16, LRA 82, capacitor 45 + 5 uF, 3 A fuse, 5 kW elements at 240 V).
 * [T] typical for this size of equipment, chosen for this training unit.
 *
 * Pure module.
 */
import { type Branch, type Complex, type Net, type NodeId, abs, branchCurrent, c, capacitor, mul, polar, solveNet, sub } from "@/shared/lib/hvac-lab/ac/phasor";

export type { NodeId } from "@/shared/lib/hvac-lab/ac/phasor";

/** Wires a fault can break or a technician can lift. */
export type HpWireId =
  | "feed1" | "feed2" | "whip1" | "whip2" | "ground"
  | "compC" | "compR" | "compS" | "capC" | "fanFeed" | "fanCom" | "fanRun" | "fanStart"
  | "ahFeed1" | "ahFeed2" | "ahGround"
  | "statR" | "statY" | "statO" | "statG" | "statW" | "statC"
  | "lvR" | "lvY" | "lvO" | "lvW" | "lvC"
  | "lpsOut" | "hpsOut" | "rvLead" | "rvCom" | "dftA" | "dftB"
  | "h1Feed" | "h1Ret" | "h2Feed" | "h2Ret" | "blowerHot" | "blowerRet";

export const HP_WIRES: Readonly<Record<HpWireId, { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string }>> = {
  feed1: { ends: ["BK1", "DL1"], colour: "black", name: "L1 from the breaker to the disconnect" },
  feed2: { ends: ["BK2", "DL2"], colour: "red", name: "L2 from the breaker to the disconnect" },
  whip1: { ends: ["DT1", "CL1"], colour: "black", name: "L1 down the whip to the contactor" },
  whip2: { ends: ["DT2", "CL2"], colour: "red", name: "L2 down the whip to the contactor" },
  ground: { ends: ["OCHASSIS", "EARTH"], colour: "green", name: "Outdoor equipment ground" },
  compC: { ends: ["CT1", "COMPC"], colour: "black", name: "Contactor T1 to compressor C" },
  compR: { ends: ["CAPC", "COMPR"], colour: "red", name: "Capacitor C to compressor R" },
  compS: { ends: ["CAPH", "COMPS"], colour: "yellow", name: "Capacitor HERM to compressor S" },
  capC: { ends: ["CT2", "CAPC"], colour: "red", name: "Contactor L2 to capacitor C" },
  fanFeed: { ends: ["CT1", "OF1"], colour: "black", name: "Contactor T1 to the defrost board's fan relay" },
  fanCom: { ends: ["OF2", "FANCOM"], colour: "black", name: "Defrost board FAN to the fan's common" },
  fanRun: { ends: ["CAPC", "FANRUN"], colour: "purple", name: "Capacitor C to the fan's run lead" },
  fanStart: { ends: ["CAPF", "FANSTART"], colour: "brown", name: "Capacitor FAN to the fan's start lead" },
  ahFeed1: { ends: ["AB1", "AL1"], colour: "black", name: "L1 from the breaker to the air handler" },
  ahFeed2: { ends: ["AB2", "AL2"], colour: "red", name: "L2 from the breaker to the air handler" },
  ahGround: { ends: ["ACHASSIS", "EARTH"], colour: "green", name: "Air handler equipment ground" },
  statR: { ends: ["AR", "STR"], colour: "red", name: "Thermostat R" },
  statY: { ends: ["STY", "AY"], colour: "yellow", name: "Thermostat Y to the air handler" },
  statO: { ends: ["STO", "AO"], colour: "orange", name: "Thermostat O to the air handler" },
  statG: { ends: ["STG", "AG"], colour: "green", name: "Thermostat G to the air handler" },
  statW: { ends: ["STW", "AW"], colour: "white", name: "Thermostat W2 to the air handler" },
  statC: { ends: ["STC", "AC"], colour: "blue", name: "Thermostat C" },
  lvR: { ends: ["AR", "OR"], colour: "red", name: "R out to the heat pump" },
  lvY: { ends: ["AY", "OY"], colour: "yellow", name: "Y out to the heat pump" },
  lvO: { ends: ["AO", "OO"], colour: "orange", name: "O out to the heat pump" },
  lvW: { ends: ["BW", "AW"], colour: "white", name: "W2 back from the defrost board" },
  lvC: { ends: ["AC", "OC"], colour: "blue", name: "C out to the heat pump" },
  lpsOut: { ends: ["LP2", "HP1"], colour: "yellow", name: "Low pressure switch to high pressure switch" },
  hpsOut: { ends: ["HP2", "CC1"], colour: "yellow", name: "High pressure switch to the contactor coil" },
  rvLead: { ends: ["BRV", "RV1"], colour: "orange", name: "Defrost board O to the reversing valve coil" },
  rvCom: { ends: ["RV2", "OC"], colour: "blue", name: "Reversing valve coil to C" },
  dftA: { ends: ["BD1", "DS1"], colour: "brown", name: "Coil sensor lead" },
  dftB: { ends: ["DS2", "BD2"], colour: "brown", name: "Coil sensor lead" },
  h1Feed: { ends: ["K1O", "LM1A"], colour: "black", name: "Stage 1 relay to its limit" },
  h1Ret: { ends: ["EL1B", "AL2"], colour: "red", name: "Stage 1 element back to L2" },
  h2Feed: { ends: ["K2O", "LM2A"], colour: "black", name: "Stage 2 relay to its limit" },
  h2Ret: { ends: ["EL2B", "AL2"], colour: "red", name: "Stage 2 element back to L2" },
  blowerHot: { ends: ["BRO", "BLW1"], colour: "black", name: "Blower relay to the blower" },
  blowerRet: { ends: ["BLW2", "AL2"], colour: "red", name: "Blower back to L2" },
};

export type Motion = "stopped" | "running";

/** Everything that decides which paths exist right now (from the unit's state and parts). */
export type HpCircuitState = {
  readonly breaker: boolean;
  readonly disconnect: boolean;
  readonly fuse1: boolean;
  readonly fuse2: boolean;
  readonly contactClosed: boolean;
  readonly contactOhms: number;
  readonly coilOpen: boolean;
  readonly overloadClosed: boolean;
  readonly startWindingOpen: boolean;
  readonly compGrounded: boolean;
  readonly compMotion: Motion;
  readonly compLoad: number;
  readonly hermUf: number;
  readonly fanUf: number;
  readonly fanMotion: Motion;
  readonly fanWindingOpen: boolean;
  /** The air handler's own breaker. */
  readonly ahBreaker: boolean;
  readonly lowFuse: boolean;
  /** What the thermostat closes from R right now. */
  readonly statY: boolean;
  readonly statO: boolean;
  readonly statG: boolean;
  readonly statW: boolean;
  readonly lpsClosed: boolean;
  readonly hpsClosed: boolean;
  /** The thermostat cable rubbed through on the cabinet: R shorted to the chassis. */
  readonly rGrounded: boolean;
  readonly rvCoilOpen: boolean;
  /** The defrost board's relays: reversing valve and W2 out during defrost, and the outdoor fan's. */
  readonly boardRv: boolean;
  readonly boardW: boolean;
  readonly fanRelay: boolean;
  /** The coil sensor's switch: closed when the coil is cold. */
  readonly sensorClosed: boolean;
  readonly blowerRelay: boolean;
  readonly blowerOpen: boolean;
  readonly heat1: boolean;
  readonly heat2: boolean;
  readonly limit1: boolean;
  readonly limit2: boolean;
  readonly link1: boolean;
  readonly link2: boolean;
  readonly element1Open: boolean;
  readonly element2Open: boolean;
  readonly openWires: readonly HpWireId[];
};

export const LEG_VOLTS = 120.6;
const SECONDARY_VOLTS = 26.7;
const SECONDARY_OHMS = 1.6;
const WIRE = 0.02;
const CONTACT = 0.015;
const METER_OHMS = 10e6;

/** [T] Windings and coils on an ohmmeter. */
export const COMP_RUN_DC = 0.8;
export const COMP_START_DC = 2.1;
export const FAN_MAIN_DC = 17;
export const FAN_AUX_DC = 29;
export const COIL_DC = 12;
export const RV_COIL_DC = 22;
/** [M] A 5 kW element at 240 V is 11.5 ohms (20.8 A); [T] about 10.5 cold on an ohmmeter. */
export const ELEMENT_DC = 10.5;
const ELEMENT_Z = c(11.5);
const COIL_Z = c(55, 65);
const RV_COIL_Z = c(60, 55);
const BOARD_RELAY_Z = c(110, 40);
/** [T] The air handler's PSC blower on 240 V, and the transformer's primary. */
const BLOWER_Z = c(80, 50);
const XFR_PRI_Z = c(900, 700);
const COMP_RUN_Z = c(18, 8.8);
const COMP_LOCKED_Z = c(1.45, 2.55);
const COMP_AUX_RUN_Z = c(4.5, 5.5);
const COMP_AUX_LOCKED_Z = c(2.6, 2.4);
const FAN_RUN_Z = c(205, 135);
const FAN_LOCKED_Z = c(62, 58);
const FAN_AUX_RUN_Z = c(70, 60);
const FAN_AUX_LOCKED_Z = c(40, 35);
const COMP_TURNS = -0.75;
const FAN_TURNS = -0.6;
const GROUND_FAULT_OHMS = 1.2;

const live = (s: HpCircuitState, w: HpWireId) => !s.openWires.includes(w);

/** The network: dc = an ohmmeter's view (no sources, capacitors open, windings at their resistance). */
function buildNet(s: HpCircuitState, dc: boolean, secondary: number, emf: { readonly comp: Complex; readonly fan: Complex } | null): Net {
  const br: Branch[] = [];
  const r = (a: NodeId, b: NodeId, ohms: number, tag?: string) => br.push({ a, b, z: c(ohms), tag });
  for (const w of Object.keys(HP_WIRES) as HpWireId[]) if (live(s, w)) r(HP_WIRES[w].ends[0], HP_WIRES[w].ends[1], WIRE, w);

  // ---- Outdoor 240 V.
  if (s.breaker) {
    r("P1", "BK1", CONTACT, "breaker1");
    r("P2", "BK2", CONTACT, "breaker2");
  }
  if (s.disconnect && s.fuse1) r("DL1", "DT1", CONTACT, "fuse1");
  if (s.disconnect && s.fuse2) r("DL2", "DT2", CONTACT, "fuse2");
  r("DCHASSIS", "OCHASSIS", WIRE);
  if (s.contactClosed) r("CL1", "CT1", s.contactOhms, "contact");
  r("CL2", "CT2", CONTACT, "bar");
  if (!dc) {
    if (s.hermUf > 0.05) br.push({ a: "CAPH", b: "CAPC", z: capacitor(s.hermUf), tag: "herm" });
    if (s.fanUf > 0.05) br.push({ a: "CAPF", b: "CAPC", z: capacitor(s.fanUf), tag: "fanCap" });
  }
  if (s.overloadClosed) r("COMPC", "CINT", CONTACT, "overload");
  const compRun = s.compMotion === "running";
  br.push({ a: "CINT", b: "COMPR", z: dc ? c(COMP_RUN_DC) : compRun ? mul(COMP_RUN_Z, c(1 / Math.max(0.3, loadStep(s.compLoad)))) : COMP_LOCKED_Z, tag: "compRun" });
  if (!s.startWindingOpen) br.push({ a: "CINT", b: "COMPS", z: dc ? c(COMP_START_DC) : compRun ? COMP_AUX_RUN_Z : COMP_AUX_LOCKED_Z, emf: !dc && compRun && emf ? emf.comp : undefined, tag: "compStart" });
  if (s.compGrounded) r("CINT", "OCHASSIS", GROUND_FAULT_OHMS, "groundFault");
  // The defrost board's fan relay, then the fan (PSC).
  if (s.fanRelay) r("OF1", "OF2", CONTACT, "fanRelay");
  if (!s.fanWindingOpen) {
    const fanRun = s.fanMotion === "running";
    br.push({ a: "FANCOM", b: "FANRUN", z: dc ? c(FAN_MAIN_DC) : fanRun ? FAN_RUN_Z : FAN_LOCKED_Z, tag: "fanMain" });
    br.push({ a: "FANCOM", b: "FANSTART", z: dc ? c(FAN_AUX_DC) : fanRun ? FAN_AUX_RUN_Z : FAN_AUX_LOCKED_Z, emf: !dc && fanRun && emf ? emf.fan : undefined, tag: "fanAux" });
  }

  // ---- Air handler 240 V.
  if (s.ahBreaker) {
    r("P1", "AB1", CONTACT, "ahBreaker1");
    r("P2", "AB2", CONTACT, "ahBreaker2");
  }
  r("AC", "ACHASSIS", WIRE, "commonBond");
  br.push({ a: "AL1", b: "AL2", z: dc ? c(32) : XFR_PRI_Z, tag: "xfrPrimary" });
  if (s.blowerRelay) r("AL1", "BRO", CONTACT, "blowerRelay");
  if (!s.blowerOpen) br.push({ a: "BLW1", b: "BLW2", z: dc ? c(9) : BLOWER_Z, tag: "blower" });
  if (s.heat1) r("AL1", "K1O", CONTACT, "heatRelay1");
  if (s.limit1) r("LM1A", "LM1B", CONTACT, "limit1");
  if (s.link1) r("LM1B", "EL1A", CONTACT, "link1");
  if (!s.element1Open) br.push({ a: "EL1A", b: "EL1B", z: dc ? c(ELEMENT_DC) : ELEMENT_Z, tag: "element1" });
  if (s.heat2) r("AL1", "K2O", CONTACT, "heatRelay2");
  if (s.limit2) r("LM2A", "LM2B", CONTACT, "limit2");
  if (s.link2) r("LM2B", "EL2A", CONTACT, "link2");
  if (!s.element2Open) br.push({ a: "EL2A", b: "EL2B", z: dc ? c(ELEMENT_DC) : ELEMENT_Z, tag: "element2" });

  // ---- 24 V. C is bonded to the air handler's chassis.
  if (s.lowFuse) r("XFR", "AR", 0.1, "lowFuse");
  if (s.statY) r("STR", "STY", CONTACT, "statYc");
  if (s.statO) r("STR", "STO", CONTACT, "statOc");
  if (s.statG) r("STR", "STG", CONTACT, "statGc");
  if (s.statW) r("STR", "STW", CONTACT, "statWc");
  br.push({ a: "STR", b: "STC", z: dc ? c(4000) : c(2400), tag: "statLoad" });
  // The air handler board's relay coils: blower on G, heat stage 1 on W2 (stage 2 follows on a time delay).
  br.push({ a: "AG", b: "AC", z: dc ? c(40) : BOARD_RELAY_Z, tag: "blowerCoil" });
  br.push({ a: "AW", b: "AC", z: dc ? c(40) : BOARD_RELAY_Z, tag: "heatCoil" });
  // Outdoor: Y through the pressure switches to the contactor coil.
  r("OY", "LP1", WIRE, "lpsIn");
  if (s.lpsClosed) r("LP1", "LP2", CONTACT, "lps");
  if (s.hpsClosed) r("HP1", "HP2", CONTACT, "hps");
  if (!s.coilOpen) br.push({ a: "CC1", b: "CC2", z: dc ? c(COIL_DC) : COIL_Z, tag: "coil" });
  r("CC2", "OC", WIRE, "coilOut");
  // The defrost board: O passes straight to the valve; in defrost its own relay feeds the valve and W2 from R.
  r("OO", "BRV", CONTACT, "boardO");
  if (s.boardRv) r("OR", "BRV", CONTACT, "boardRvRelay");
  if (s.boardW) r("OR", "BW", CONTACT, "boardWRelay");
  if (!s.rvCoilOpen) br.push({ a: "RV1", b: "RV2", z: dc ? c(RV_COIL_DC) : RV_COIL_Z, tag: "rvCoil" });
  // The board's own electronics, and its sense inputs: Y, and the coil sensor (R through the sensor to a sense input).
  br.push({ a: "OR", b: "OC", z: dc ? c(3000) : c(1800), tag: "boardLoad" });
  br.push({ a: "OY", b: "OC", z: dc ? c(5000) : c(3000), tag: "boardY" });
  r("OR", "BD1", WIRE, "boardSense");
  if (s.sensorClosed) r("DS1", "DS2", CONTACT, "sensor");
  br.push({ a: "BD2", b: "OC", z: dc ? c(1500) : c(1000), tag: "sensorInput" });
  if (s.rGrounded) r("OR", "OCHASSIS", 0.4, "rShort");

  const supplies = dc
    ? []
    : [
        { node: "P1", volts: polar(LEG_VOLTS, 0), ohms: 0.05 },
        { node: "P2", volts: polar(LEG_VOLTS, 180), ohms: 0.05 },
        ...(secondary > 0.5 ? [{ node: "XFR", volts: polar(secondary, 0), ohms: SECONDARY_OHMS }] : []),
      ];
  return { branches: br, supplies };
}

export type HpSolution = { readonly volts: ReadonlyMap<NodeId, Complex>; readonly net: Net };

const loadStep = (x: number) => Math.round(x * 50) / 50;
const solved = new Map<string, HpSolution>();
const keyOf = (s: HpCircuitState) => JSON.stringify({ ...s, compLoad: loadStep(s.compLoad) });

/**
 * The circuit with no meter on it. First the 240 V side alone gives the transformer's primary voltage (so a dead air
 * handler has no 24 V anywhere); then the whole circuit; then again with the running motors' induced voltages.
 */
export function solveHp(s: HpCircuitState, extra: readonly Branch[] = []): HpSolution {
  const key = keyOf(s) + JSON.stringify(extra.map((x) => [x.a, x.b, x.z.re]));
  const hit = solved.get(key);
  if (hit) return hit;
  const out = solveFresh(s, extra);
  if (solved.size > 20000) solved.clear();
  solved.set(key, out);
  return out;
}

function solveFresh(s: HpCircuitState, extra: readonly Branch[]): HpSolution {
  const power = solveNet(buildNet(s, false, 0, null), "EARTH");
  const primary = abs(sub(power.get("AL1") ?? c(0), power.get("AL2") ?? c(0)));
  const secondary = SECONDARY_VOLTS * Math.min(1.1, primary / (2 * LEG_VOLTS));
  let net = buildNet(s, false, secondary, null);
  let volts = solveNet(net, "EARTH", extra);
  if (s.compMotion === "running" || s.fanMotion === "running") {
    const v = (n: NodeId) => volts.get(n) ?? c(0);
    const comp = mul(c(0, COMP_TURNS), sub(v("COMPR"), v("CINT")));
    const fan = mul(c(0, FAN_TURNS), sub(v("FANRUN"), v("FANCOM")));
    net = buildNet(s, false, secondary, { comp, fan });
    volts = solveNet(net, "EARTH", extra);
  }
  return { volts, net };
}

/** True-RMS volts between two terminals, with the meter's 10 megohms across them. */
export function readHpVolts(s: HpCircuitState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const { volts } = solveHp(s, [{ a, b, z: c(METER_OHMS) }]);
  return abs(sub(volts.get(a) ?? c(0), volts.get(b) ?? c(0)));
}

/** Ohms on a dead circuit. Infinity reads OL. */
export function readHpOhms(s: HpCircuitState, a: NodeId, b: NodeId): number {
  if (a === b) return 0;
  const net = buildNet(s, true, 0, null);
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
  const v = solveNet({ branches: net.branches, supplies: [] }, b, [{ a, b, z: c(1e9), emf: c(1e6) }]);
  const ohms = abs(v.get(a) ?? c(0)) / (1e6 / 1e9);
  return ohms > 4e6 ? Infinity : ohms;
}

/** A clamp meter around one named branch. */
export function readHpAmps(s: HpCircuitState, tag: string): number {
  const { volts, net } = solveHp(s);
  const br = net.branches.find((x) => x.tag === tag);
  return br ? abs(branchCurrent(volts, br)) : 0;
}

export function readHpMicrofarads(s: HpCircuitState, a: NodeId, b: NodeId): number | null {
  const pair = [a, b].sort().join("-");
  if (pair === "CAPC-CAPH") return s.hermUf;
  if (pair === "CAPC-CAPF") return s.fanUf;
  if (pair === "CAPF-CAPH") return s.hermUf > 0 && s.fanUf > 0 ? (s.hermUf * s.fanUf) / (s.hermUf + s.fanUf) : 0;
  return null;
}

export function isHpLiveAt(s: HpCircuitState, a: NodeId, b: NodeId): boolean {
  const { volts } = solveHp(s);
  const x = volts.get(a) ?? c(0);
  const y = volts.get(b) ?? c(0);
  return abs(x) > 3 || abs(y) > 3 || abs(sub(x, y)) > 3;
}

export function hpCurrents(s: HpCircuitState): Readonly<Record<string, number>> {
  const { volts, net } = solveHp(s);
  const out: Record<string, number> = {};
  for (const br of net.branches) if (br.tag) out[br.tag] = abs(branchCurrent(volts, br));
  return out;
}

export function hpVolts(s: HpCircuitState): ReadonlyMap<NodeId, Complex> {
  return solveHp(s).volts;
}
