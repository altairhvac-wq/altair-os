/**
 * Where the technician can put a lead, a hose, a probe or a clamp, and where
 * each one sits on the pictures.
 *
 * Positions are fractions of a 1760 x 1600 picture and come from the 3D
 * furnace model's own connection points, so a lead lands on the terminal it
 * names. The pin numbers are the ones on the wiring diagram in Goodman
 * service manual RS6621008, page 54.
 *
 * Pure module.
 */
import type { NodeId, WireId } from "@/shared/lib/hvac-lab/circuit";
import type { LookId, Test } from "@/shared/lib/hvac-lab/evidence";
import type { Port, Probe } from "@/shared/lib/hvac-lab/furnace";

export type ViewId = "power" | "board" | "blower" | "burner" | "wall" | "system";

export const VIEWS: readonly { readonly id: ViewId; readonly label: string; readonly short: string; readonly alt: string }[] = [
  { id: "system", label: "Whole furnace", short: "Whole", alt: "The furnace with both doors off, its gas pipe, vent and supply duct" },
  { id: "power", label: "Power switch", short: "Switch", alt: "The furnace power switch and the open junction box" },
  { id: "board", label: "Controls", short: "Controls", alt: "The control board, transformer and thermostat strip" },
  { id: "burner", label: "Burners", short: "Burners", alt: "The burner section: gas valve, inducer, pressure switch, limit and flame sensor" },
  { id: "blower", label: "Blower", short: "Blower", alt: "The blower section with the control board swung aside" },
  { id: "wall", label: "Thermostat", short: "T-stat", alt: "The thermostat base on the wall with its cover off" },
];

export type Spot =
  | { readonly kind: "terminal"; readonly node: NodeId }
  | { readonly kind: "port"; readonly port: Port }
  | { readonly kind: "probe"; readonly probe: Probe }
  | { readonly kind: "flame" }
  | { readonly kind: "clamp"; readonly wire: WireId }
  | { readonly kind: "look"; readonly item: LookId };

export type Point = {
  readonly id: string;
  readonly view: ViewId;
  readonly group: string;
  /** The button's words. */
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly spot: Spot;
};

type Row = readonly [id: string, label: string, x: number, y: number, node: NodeId];
const terminals = (view: ViewId, group: string, rows: readonly Row[]): Point[] =>
  rows.map(([id, label, x, y, node]) => ({ id, view, group, label, x, y, spot: { kind: "terminal", node } }));

export const POINTS: readonly Point[] = [
  // ------------------------------------------------------------- the power in
  ...terminals("power", "Power switch", [["sw1", "Line", 0.3675, 0.4365, "SW1"], ["sw2", "Load", 0.3679, 0.566, "SW2"]]),
  ...terminals("power", "Junction box", [["jbl", "Black", 0.5843, 0.3954, "JBL"], ["jbn", "White", 0.6166, 0.4974, "JBN"], ["jbg", "Ground", 0.6573, 0.6315, "CHASSIS"]]),
  { id: "clampLine", view: "power", group: "Amps", label: "Line wire", x: 0.46, y: 0.492, spot: { kind: "clamp", wire: "line" } },
  { id: "lookGround", view: "power", group: "Look", label: "Ground wire", x: 0.585, y: 0.612, spot: { kind: "look", item: "groundWire" } },

  // ---------------------------------------------------------------- the board
  ...terminals("board", "Transformer, 120 V", [["tp1", "Hot", 0.2745, 0.4, "TP1"], ["tp2", "Neutral", 0.309, 0.4, "TP2"]]),
  ...terminals("board", "Transformer, 24 V", [["ts1", "Red", 0.2545, 0.37, "TS1"], ["ts2", "Blue", 0.2915, 0.374, "TS2"]]),
  ...terminals("board", "Inducer plug, J3", [["indh", "Hot", 0.3717, 0.4103, "INDH"], ["neut2", "Neutral", 0.3636, 0.4103, "NEUT2"]]),
  ...terminals("board", "Igniter plug, J2", [["ignh", "Hot", 0.3717, 0.4375, "IGNH"], ["neut1", "Neutral", 0.3636, 0.4375, "NEUT1"]]),
  ...terminals("board", "12-pin plug, J1", [
    ["pin1", "1", 0.3775, 0.474, "PIN1"], ["pin2", "2", 0.371, 0.474, "FSB"], ["pin3", "3", 0.3645, 0.474, "PIN3"],
    ["pin5", "5", 0.371, 0.489, "PIN5"], ["pin6", "6", 0.3645, 0.489, "PIN6"],
    ["pin7", "7", 0.3775, 0.504, "PIN7"], ["pin8", "8", 0.371, 0.504, "PIN8"],
    ["pin10", "10", 0.3775, 0.519, "PIN10"], ["pin11", "11", 0.371, 0.519, "PIN11"], ["pin12", "12", 0.3645, 0.519, "PIN12"],
  ]),
  ...terminals("board", "Thermostat strip", [["r", "R", 0.3765, 0.5735, "R"], ["w", "W", 0.3895, 0.5735, "W"], ["g", "G", 0.403, 0.5735, "G"], ["y", "Y", 0.416, 0.5735, "Y"], ["c", "C", 0.4435, 0.5735, "C"]]),
  ...terminals("board", "Fuse F1, 3 A", [["fuseIn", "In", 0.5756, 0.393, "PIN3"], ["fuseOut", "Out", 0.5756, 0.413, "PIN6"]]),
  ...terminals("board", "Hot spades", [["lineh", "LINE-H", 0.4905, 0.5344, "LINEH"], ["xfmrh", "XFMR-H", 0.5076, 0.5417, "XFMRH"], ["circh", "CIRC-H", 0.5244, 0.5312, "CIRCH"]]),
  ...terminals("board", "Neutral spades", [["linen", "LINE-N", 0.474, 0.5681, "LINEN"], ["xfmrn", "XFMR-N", 0.4917, 0.5681, "XFMRN"], ["circn", "CIRC-N", 0.5431, 0.5766, "CIRCN"]]),
  ...terminals("board", "Blower speed taps", [["com", "COM", 0.6193, 0.4466, "COM"], ["t5", "T5", 0.6128, 0.4617, "T5"]]),
  { id: "clampInducer", view: "board", group: "Amps", label: "Inducer", x: 0.366, y: 0.425, spot: { kind: "clamp", wire: "indHot" } },
  { id: "clampIgniter", view: "board", group: "Amps", label: "Igniter", x: 0.3695, y: 0.4535, spot: { kind: "clamp", wire: "ignHot" } },
  { id: "clampBlower", view: "board", group: "Amps", label: "Blower", x: 0.57, y: 0.522, spot: { kind: "clamp", wire: "blowerHot" } },
  { id: "lookFuse", view: "board", group: "Look", label: "Fuse", x: 0.5755, y: 0.402, spot: { kind: "look", item: "fuse" } },

  // --------------------------------------------------------------- the blower
  ...terminals("blower", "Door switch", [["ds1", "In", 0.7725, 0.768, "DS1"], ["ds2", "Out", 0.7585, 0.765, "DS2"]]),
  ...terminals("blower", "Auxiliary limit", [["al1", "In", 0.3273, 0.2906, "AL1"], ["al2", "Out", 0.3269, 0.2501, "AL2"]]),
  ...terminals("blower", "Motor, 120 V", [["bm1", "Hot", 0.742, 0.35, "BM1"], ["bm2", "Neutral", 0.7505, 0.35, "BM2"]]),
  ...terminals("blower", "Motor, 24 V tap", [["mt5", "T5", 0.759, 0.35, "MT5"], ["mtc", "Com", 0.7665, 0.35, "MTC"]]),
  ...terminals("blower", "Cabinet", [["cab", "Ground", 0.2216, 0.604, "CHASSIS"]]),

  // -------------------------------------------------------------- the burners
  ...terminals("burner", "Gas valve", [["gvc", "C", 0.3995, 0.521, "GVC"], ["gvh", "24 V", 0.3995, 0.535, "GVH"]]),
  { id: "gasIn", view: "burner", group: "Gas pressure", label: "In", x: 0.3458, y: 0.476, spot: { kind: "port", port: "gasIn" } },
  { id: "gasOut", view: "burner", group: "Gas pressure", label: "Out", x: 0.3457, y: 0.594, spot: { kind: "port", port: "gasOut" } },
  { id: "inducerPort", view: "burner", group: "Draft pressure", label: "Inducer", x: 0.4945, y: 0.41, spot: { kind: "port", port: "inducerPort" } },
  { id: "switchHose", view: "burner", group: "Draft pressure", label: "Switch", x: 0.554, y: 0.46, spot: { kind: "port", port: "switchHose" } },
  ...terminals("burner", "Pressure switch", [["psc", "C", 0.5948, 0.412, "PSC"], ["psno", "NO", 0.6124, 0.412, "PSNO"]]),
  ...terminals("burner", "High limit", [["pl1", "In", 0.555, 0.531, "PL1"], ["pl2", "Out", 0.5745, 0.531, "PL2"]]),
  ...terminals("burner", "Right rollout", [["ro2a", "In", 0.68, 0.521, "RO2A"], ["ro2b", "Out", 0.694, 0.516, "RO2B"]]),
  ...terminals("burner", "Left rollout", [["ro1a", "In", 0.3364, 0.562, "RO1A"], ["ro1b", "Out", 0.3401, 0.556, "RO1B"]]),
  ...terminals("burner", "Inducer motor", [["im1", "Hot", 0.411, 0.495, "IM1"], ["im2", "Neutral", 0.4055, 0.505, "IM2"]]),
  ...terminals("burner", "Igniter plug", [["ig1", "Hot", 0.3819, 0.534, "IG1"], ["ig2", "Neutral", 0.3885, 0.534, "IG2"]]),
  ...terminals("burner", "Flame sensor", [["fsr", "Rod", 0.6439, 0.523, "FSR"]]),
  { id: "flame", view: "burner", group: "Flame sensor", label: "In series", x: 0.6439, y: 0.505, spot: { kind: "flame" } },
  { id: "clampValve", view: "burner", group: "Amps", label: "Gas valve", x: 0.404, y: 0.548, spot: { kind: "clamp", wire: "valveHot" } },
  { id: "lookValveSwitch", view: "burner", group: "Look", label: "Valve switch", x: 0.396, y: 0.516, spot: { kind: "look", item: "valveSwitch" } },
  { id: "lookHose", view: "burner", group: "Look", label: "Hose", x: 0.53, y: 0.395, spot: { kind: "look", item: "hose" } },
  { id: "lookPort", view: "burner", group: "Look", label: "Port", x: 0.4945, y: 0.41, spot: { kind: "look", item: "port" } },
  { id: "lookWheel", view: "burner", group: "Look", label: "Inducer wheel", x: 0.405, y: 0.426, spot: { kind: "look", item: "inducerWheel" } },
  { id: "lookIgniter", view: "burner", group: "Look", label: "Igniter", x: 0.386, y: 0.585, spot: { kind: "look", item: "igniter" } },
  { id: "lookRod", view: "burner", group: "Look", label: "Flame rod", x: 0.6439, y: 0.538, spot: { kind: "look", item: "flameRod" } },
  { id: "lookRollout", view: "burner", group: "Look", label: "Rollouts", x: 0.6765, y: 0.55, spot: { kind: "look", item: "rollout" } },

  // ----------------------------------------------------------- the thermostat
  ...terminals("wall", "Thermostat", [["str", "R", 0.4319, 0.3173, "STR"], ["stw", "W", 0.432, 0.4096, "STW"], ["sty", "Y", 0.4321, 0.5017, "STY"], ["stg", "G", 0.4321, 0.5937, "STG"], ["stc", "C", 0.4322, 0.6854, "STC"]]),
  { id: "lookStat", view: "wall", group: "Look", label: "Wires", x: 0.53, y: 0.4, spot: { kind: "look", item: "thermostatWires" } },

  // ------------------------------------------------------- the whole furnace
  { id: "supplyTemp", view: "system", group: "Air temperature", label: "Supply", x: 0.5862, y: 0.2628, spot: { kind: "probe", probe: "supplyAir" } },
  { id: "returnTemp", view: "system", group: "Air temperature", label: "Return", x: 0.6198, y: 0.8295, spot: { kind: "probe", probe: "returnAir" } },
  { id: "supplyStatic", view: "system", group: "Duct pressure", label: "Supply", x: 0.5424, y: 0.2499, spot: { kind: "port", port: "supplyStatic" } },
  { id: "returnStatic", view: "system", group: "Duct pressure", label: "Return", x: 0.4627, y: 0.8295, spot: { kind: "port", port: "returnStatic" } },
  { id: "vent", view: "system", group: "Vent pressure", label: "Flue", x: 0.5196, y: 0.1019, spot: { kind: "port", port: "vent" } },
  { id: "lookCock", view: "system", group: "Look", label: "Gas shutoff", x: 0.3, y: 0.369, spot: { kind: "look", item: "gasCock" } },
  { id: "lookFilter", view: "system", group: "Look", label: "Filter", x: 0.5458, y: 0.8071, spot: { kind: "look", item: "filter" } },
  { id: "lookFlue", view: "system", group: "Look", label: "Vent cap", x: 0.5196, y: 0.025, spot: { kind: "look", item: "flueCap" } },
];

export const pointById: ReadonlyMap<string, Point> = new Map(POINTS.map((p) => [p.id, p] as const));

export const TERMINALS: readonly { readonly id: string; readonly node: NodeId }[] = POINTS.flatMap((p) => (p.spot.kind === "terminal" ? [{ id: p.id, node: p.spot.node }] : []));

/** The measurements a working tech would think of. The tests run all of them, for every fault. */
export const TEST_PAIRS: readonly (readonly [NodeId, NodeId])[] = [
  ["SW1", "CHASSIS"], ["SW2", "CHASSIS"], ["SW1", "SW2"], ["SW2", "JBL"], ["JBL", "JBN"], ["JBL", "CHASSIS"], ["JBN", "CHASSIS"],
  ["DS1", "CHASSIS"], ["DS2", "CHASSIS"], ["DS1", "DS2"], ["DS2", "LINEH"], ["LINEH", "LINEN"], ["LINEH", "CHASSIS"], ["LINEN", "CHASSIS"],
  ["XFMRH", "XFMRN"], ["TP1", "TP2"], ["TS1", "TS2"], ["TS1", "PIN3"], ["PIN3", "C"], ["PIN3", "PIN7"], ["PIN6", "C"], ["PIN3", "PIN6"],
  ["RO1A", "C"], ["RO1B", "C"], ["RO2A", "C"], ["RO2B", "C"], ["RO1A", "RO1B"], ["RO2A", "RO2B"], ["PIN12", "C"],
  ["R", "C"], ["W", "C"], ["R", "W"], ["G", "C"], ["Y", "C"], ["STR", "STC"], ["STW", "STC"], ["STR", "STW"], ["STW", "W"], ["STR", "R"], ["LINEH", "R"],
  ["PIN1", "C"], ["AL1", "C"], ["AL2", "C"], ["PL1", "C"], ["PL2", "C"], ["PIN8", "C"], ["AL1", "AL2"], ["PL1", "PL2"], ["AL2", "PL1"],
  ["PSC", "C"], ["PSNO", "C"], ["PSC", "PSNO"], ["PSNO", "PIN5"], ["PIN5", "C"],
  ["INDH", "NEUT2"], ["IM1", "IM2"], ["INDH", "IM1"], ["IGNH", "NEUT1"], ["IG1", "IG2"], ["IGNH", "IG1"],
  ["PIN10", "C"], ["PIN10", "PIN11"], ["GVH", "GVC"], ["GVH", "C"], ["PIN10", "GVH"],
  ["T5", "COM"], ["MT5", "MTC"], ["T5", "MT5"], ["CIRCH", "CIRCN"], ["BM1", "BM2"], ["CIRCH", "BM1"],
  ["FSB", "CHASSIS"], ["FSR", "CHASSIS"], ["FSB", "FSR"], ["LINEN", "NEUT1"], ["PIN11", "C"],
];

/** Tests the hints may suggest: the ones a tech would reach for. */
export const HINT_TESTS: readonly Test[] = [
  ...TEST_PAIRS.map(([a, b]): Test => ({ tool: "volts", a, b })),
  ...(["switchHose", "inducerPort", "vent", "gasIn", "gasOut", "returnStatic"] as const).map((port): Test => ({ tool: "pressure", port })),
  { tool: "microamps" },
  ...(["indHot", "valveHot"] as const).map((wire): Test => ({ tool: "amps", wire })),
  ...(["gasCock", "valveSwitch", "filter", "thermostatWires", "fuse"] as const).map((item): Test => ({ tool: "look", item })),
];

export type Hand = "red" | "black" | "finger";
export type Leads = { readonly red: Point | null; readonly black: Point | null };

/** Two marks for the same terminal, like a board pin and the plug on it, count as one spot. */
const sameSpot = (a: Point | null, b: Point) =>
  a !== null && (a.id === b.id || (a.spot.kind === "terminal" && b.spot.kind === "terminal" && a.spot.node === b.spot.node));

/**
 * Where the two leads are after one press on a spot. Each mouse button has its
 * own lead. A finger sets the red, then the black, and with both on it starts
 * a new pair: if it only moved one of them, the other would stay behind on the
 * last test and the meter would answer a question nobody asked. The same press
 * on the same spot takes that lead off.
 */
export function pressSpot({ red, black }: Leads, p: Point, hand: Hand): Leads {
  if (hand === "finger") {
    if (sameSpot(red, p)) return { red: null, black };
    if (sameSpot(black, p)) return { red, black: null };
    if (red && black) return { red: p, black: null };
    return red ? { red, black: p } : { red: p, black };
  }
  if (hand === "red") return sameSpot(red, p) ? { red: null, black } : { red: p, black: sameSpot(black, p) ? null : black };
  return sameSpot(black, p) ? { red, black: null } : { red: sameSpot(red, p) ? null : red, black: p };
}
