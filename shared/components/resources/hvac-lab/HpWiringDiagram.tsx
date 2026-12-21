"use client";

/**
 * The heat pump's schematic, in three blocks the way the door diagrams are: the heat pump's 240 V (breaker,
 * disconnect, contactor, compressor, the fan through the defrost board's relay, the capacitor), the air handler's
 * 240 V (its own breaker, transformer, blower and two strip stages), and 24 V (thermostat, the air handler's strip,
 * and at the heat pump: pressure switches, contactor coil, reversing valve, the defrost board's relays and its coil
 * sensor). The field wires between the air handler and the heat pump are drawn as labelled ends, as on a real
 * diagram. Every dot is a node in hp/circuit.ts.
 */
import { memo, type ReactNode } from "react";
import type { HpCircuitState } from "@/shared/lib/hvac-lab/hp/circuit";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  readonly circuit: HpCircuitState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const HP_DIAGRAM_SIZE = { width: 640, height: 1620 } as const;
const L = 40;
const R = 600;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Disconnect", x: 18, y: 96, w: 604, h: 92, nodes: ["DL1", "DL2", "DT1", "DT2"] },
  { name: "Contactor", x: 18, y: 214, w: 604, h: 66, nodes: ["CL1", "CL2", "CT1", "CT2"] },
  { name: "Compressor", x: 70, y: 300, w: 340, h: 112, nodes: ["COMPC", "COMPR", "COMPS"] },
  { name: "Outdoor fan and the board's fan relay", x: 56, y: 430, w: 354, h: 108, nodes: ["OF1", "OF2", "FANCOM", "FANRUN", "FANSTART"] },
  { name: "Dual run capacitor", x: 430, y: 300, w: 160, h: 238, nodes: ["CAPH", "CAPF", "CAPC"] },
  { name: "Air handler breaker", x: 18, y: 660, w: 604, h: 64, nodes: ["AB1", "AB2", "AL1", "AL2"] },
  { name: "Blower and its relay", x: 56, y: 790, w: 340, h: 60, nodes: ["BRO", "BLW1", "BLW2"] },
  { name: "Heat strips, stage 1", x: 56, y: 862, w: 400, h: 50, nodes: ["K1O", "LM1A", "LM1B", "EL1A", "EL1B"] },
  { name: "Heat strips, stage 2", x: 56, y: 918, w: 400, h: 50, nodes: ["K2O", "LM2A", "LM2B", "EL2A", "EL2B"] },
  { name: "Thermostat", x: 96, y: 1024, w: 150, h: 196, nodes: ["STR", "STY", "STO", "STG", "STW", "STC"] },
  { name: "Air handler terminal strip", x: 282, y: 1030, w: 70, h: 214, nodes: ["AY", "AO", "AG", "AW", "AC"] },
  { name: "Pressure switches", x: 100, y: 1268, w: 220, h: 50, nodes: ["LP1", "LP2", "HP1", "HP2"] },
  { name: "Contactor coil", x: 340, y: 1268, w: 120, h: 50, nodes: ["CC1", "CC2"] },
  { name: "Reversing valve coil", x: 220, y: 1328, w: 140, h: 50, nodes: ["RV1", "RV2"] },
  { name: "Defrost board", x: 40, y: 1328, w: 160, h: 230, nodes: ["OO", "BRV", "OR", "BW", "BD1", "BD2"] },
  { name: "Coil sensor", x: 140, y: 1506, w: 120, h: 50, nodes: ["DS1", "DS2"] },
];

function Diagram({ red, black, volts, circuit, glow = [], over, onOver, notes }: Props) {
  const kit = useKit();
  const where = new Map<NodeId, { x: number; y: number }>();
  const lit = new Set(over?.nodes ?? []);
  const along = new Set(over?.exact ? [...lit, ...[...lit].flatMap((n) => farEnds(kit, n).map((e) => e.node))] : lit);
  const trail: ReactNode[] = [];
  const lines: ReactNode[] = [];
  const marks: ReactNode[] = [];
  const dots: ReactNode[] = [];
  let n = 0;
  const key = () => `k${(n += 1)}`;

  const tone = (node: NodeId): string => {
    if (!volts) return styles.wire;
    const v = Math.abs(volts[node] ?? 0);
    if (v > 60) return `${styles.wire} ${styles.hot}`;
    if (v > 17) return `${styles.wire} ${styles.low}`;
    if (v > 3) return `${styles.wire} ${styles.weak}`;
    return `${styles.wire} ${styles.dead}`;
  };
  const path = (node: NodeId, d: string, heavy = false) => {
    if (along.has(node)) trail.push(<path key={key()} d={d} className={styles.trail} />);
    lines.push(<path key={key()} d={d} className={`${tone(node)}${heavy ? ` ${styles.heavy}` : ""}`} />);
  };
  const run = (a: NodeId, b: NodeId, x1: number, y1: number, x2: number, y2: number, heavy = false) => {
    if (y1 === y2) {
      const mid = (x1 + x2) / 2;
      path(a, `M${x1} ${y1}H${mid}`, heavy);
      path(b, `M${mid} ${y1}H${x2}`, heavy);
    } else {
      const mid = (y1 + y2) / 2;
      path(a, `M${x1} ${y1}V${mid}`, heavy);
      path(b, `M${x1} ${mid}V${y2}H${x2}`, heavy);
    }
  };
  const text = (x: number, y: number, words: string, kind: "name" | "note" | "pin" = "name", anchor: "start" | "middle" | "end" = "middle") =>
    marks.push(<text key={key()} x={x} y={y} textAnchor={anchor} className={kind === "name" ? styles.name : kind === "pin" ? styles.pin : styles.note}>{words}</text>);
  const dot = (node: NodeId, x: number, y: number) => {
    if (!where.has(node)) where.set(node, { x, y });
    const on = node === red ? styles.red : node === black ? styles.black : "";
    dots.push(
      <g
        key={key()}
        data-node={node}
        className={`${styles.node} ${on} ${glow.includes(node) ? styles.glow : ""} ${lit.has(node) ? styles.litNode : along.has(node) ? styles.farNode : ""}`}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") onOver({ from: "paper", nodes: [node], exact: true, name: nameOf(kit, node), point: pointOf(kit, node) }); }}
        onPointerLeave={() => onOver(null)}
      >
        <circle cx={x} cy={y} r={19} className={styles.hit} />
        <circle cx={x} cy={y} r={on ? 10 : 6.5} className={styles.dot} />
      </g>,
    );
  };
  const shape = (d: string, extra = "") => marks.push(<path key={key()} d={d} className={`${styles.part} ${extra}`} />);
  const blade = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l28 -16` : `M${x} ${y}h32`);
  const bladeV = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l16 26` : `M${x} ${y}v32`, styles.heavy);
  const coil = (x: number, y: number, count = 4, w = 12) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `q${w / 2} -17 ${w} 0`;
    shape(d);
  };
  const zigzag = (x: number, y: number, count = 6, w = 16) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `l${w / 4} -9l${w / 2} 18l${w / 4} -9`;
    shape(d);
  };
  const cap = (x: number, y: number) => {
    shape(`M${x} ${y - 13}v26`);
    shape(`M${x + 10} ${y - 13}q-6 13 0 26`);
  };
  const fuse = (x: number, y: number) => marks.push(<rect key={key()} x={x - 7} y={y} width={14} height={34} rx={4} className={styles.box} />);
  const fuseH = (x: number, y: number) => marks.push(<rect key={key()} x={x} y={y - 7} width={34} height={14} rx={4} className={styles.box} />);
  const motor = (x: number, y: number, words: string) => {
    marks.push(<circle key={key()} cx={x} cy={y} r={30} className={styles.box} />);
    text(x, y + 6, words, "note");
  };
  const box = (x: number, y: number, w: number, h: number, words: string) => {
    marks.push(<rect key={key()} x={x} y={y} width={w} height={h} rx={8} className={styles.box} />);
    text(x + w / 2, y - 8, words, "note");
  };
  const heading = (y: number, words: string) => {
    marks.push(<path key={key()} d={`M18 ${y + 8}H622`} className={styles.part} opacity={0.25} />);
    text(L, y, words, "name", "start");
  };

  // =============================================================== THE HEAT PUMP, 240 V
  text(L + 20, 28, "L1 from the panel", "note", "start");
  text(R - 20, 28, "L2 from the panel", "note", "end");
  path("P1", `M${L} 20V52`, true);
  path("P2", `M${R} 20V52`, true);
  bladeV(L, 52, !circuit.breaker);
  bladeV(R, 52, !circuit.breaker);
  text(320, 74, "Heat pump breaker", "note");
  run("BK1", "DL1", L, 84, L, 118, true);
  run("BK2", "DL2", R, 84, R, 118, true);
  dot("DL1", L, 118);
  dot("DL2", R, 118);
  text(L + 18, 122, "Line", "pin", "start");
  text(R - 18, 122, "Line", "pin", "end");
  fuse(L, 126);
  fuse(R, 126);
  if (!circuit.fuse1) shape(`M${L - 7} 134l14 18`, styles.heavy);
  if (!circuit.disconnect) text(320, 150, "Pulled out", "pin");
  dot("DT1", L, 172);
  dot("DT2", R, 172);
  text(L + 18, 176, "Load", "pin", "start");
  text(R - 18, 176, "Load", "pin", "end");
  text(320, 112, "Disconnect with fuses", "name");

  run("DT1", "CL1", L, 172, L, 228, true);
  run("DT2", "CL2", R, 172, R, 228, true);
  dot("CL1", L, 228);
  dot("CL2", R, 228);
  bladeV(L, 232, !circuit.contactClosed);
  path("CL2", `M${R} 228V266`, true);
  text(R - 14, 252, "L2 is never switched", "note", "end");
  dot("CT1", L, 268);
  dot("CT2", R, 268);
  text(L + 18, 236, "L1", "pin", "start");
  text(L + 18, 272, "T1", "pin", "start");
  text(R - 18, 272, "T2", "pin", "end");
  text(320, 236, "Contactor", "name");
  path("CT1", `M${L} 268V480`, true);
  path("CT2", `M${R} 268V340`, true);
  run("CT2", "CAPC", R, 340, 560, 340, true);

  run("CT1", "COMPC", L, 340, 110, 340);
  dot("COMPC", 110, 340);
  text(110, 326, "C", "pin");
  shape(`M110 340h30`);
  blade(140, 340, !circuit.overloadClosed);
  text(156, 366, "overload", "pin");
  shape(`M172 340h18`);
  motor(222, 362, "COMP");
  run("COMPR", "CAPC", 300, 340, 560, 340);
  path("COMPR", "M252 340H300");
  dot("COMPR", 300, 340);
  text(300, 326, "R", "pin");
  path("COMPS", "M252 388H300");
  dot("COMPS", 300, 388);
  text(300, 410, "S", "pin");
  run("COMPS", "CAPH", 300, 388, 470, 388);

  // The outdoor fan's common goes through the defrost board's fan relay.
  run("CT1", "OF1", L, 480, 70, 480);
  dot("OF1", 70, 480);
  blade(74, 480, !circuit.fanRelay);
  dot("OF2", 120, 480);
  text(95, 504, "board fan relay", "pin");
  run("OF2", "FANCOM", 120, 480, 160, 480);
  dot("FANCOM", 160, 480);
  text(160, 466, "Com", "pin");
  path("FANCOM", "M160 480H192");
  motor(222, 492, "FAN");
  path("FANRUN", "M252 470H300");
  dot("FANRUN", 300, 470);
  text(300, 456, "Run", "pin");
  run("FANRUN", "CAPC", 300, 470, 560, 470);
  path("FANSTART", "M252 516H300");
  dot("FANSTART", 300, 516);
  text(300, 538, "Start", "pin");
  run("FANSTART", "CAPF", 300, 516, 470, 516);

  dot("CAPH", 470, 388);
  text(470, 410, "HERM", "pin");
  cap(498, 388);
  path("CAPC", "M510 388H560");
  dot("CAPF", 470, 516);
  text(470, 538, "FAN", "pin");
  cap(498, 516);
  path("CAPC", "M510 516H560");
  path("CAPC", "M560 340V516");
  dot("CAPC", 560, 340);
  text(574, 360, "C", "pin", "start");
  text(510, 318, `${circuit.hermUf} + ${circuit.fanUf} µF`, "note");

  dot("OCHASSIS", 120, 580);
  shape("M120 586v12M108 598h24M113 604h14M117 610h6");
  text(140, 584, "Heat pump cabinet ground", "note", "start");

  // =============================================================== THE AIR HANDLER, 240 V
  heading(640, "Air handler, 240 V");
  path("P1", `M${L} 650V662`, true);
  path("P2", `M${R} 650V662`, true);
  bladeV(L, 662, !circuit.ahBreaker);
  bladeV(R, 662, !circuit.ahBreaker);
  text(320, 684, "Air handler breaker", "note");
  dot("AB1", L, 702);
  dot("AB2", R, 702);
  run("AB1", "AL1", L, 702, L, 740, true);
  run("AB2", "AL2", R, 702, R, 740, true);
  dot("AL1", L, 740);
  dot("AL2", R, 740);
  text(L + 18, 744, "L1", "pin", "start");
  text(R - 18, 744, "L2", "pin", "end");
  path("AL1", `M${L} 740V940`, true);
  path("AL2", `M${R} 740V940`, true);
  // The transformer's primary across L1 and L2.
  path("AL1", `M${L} 770H290`);
  coil(290, 770, 3, 20);
  path("AL2", `M350 770H${R}`);
  text(320, 796, "Transformer primary", "pin");
  // The blower through its relay.
  path("AL1", `M${L} 820H64`);
  blade(64, 820, !circuit.blowerRelay);
  dot("BRO", 100, 820);
  text(82, 842, "relay", "pin");
  run("BRO", "BLW1", 100, 820, 150, 820);
  dot("BLW1", 150, 820);
  path("BLW1", "M150 820H190");
  motor(220, 820, "BLW");
  path("BLW2", "M250 820H350");
  dot("BLW2", 350, 820);
  run("BLW2", "AL2", 350, 820, R, 820);
  if (circuit.blowerOpen) text(220, 864, "motor open", "pin");
  // Two strip stages: relay, limit, fusible link, element.
  const stage = (y: number, k: NodeId, la: NodeId, lb: NodeId, ea: NodeId, eb: NodeId, relay: boolean, limit: boolean, link: boolean, open: boolean, words: string) => {
    path("AL1", `M${L} ${y}H64`);
    blade(64, y, !relay);
    dot(k, 100, y);
    run(k, la, 100, y, 140, y);
    dot(la, 140, y);
    blade(144, y, !limit);
    dot(lb, 180, y);
    text(160, y + 22, "limit", "pin");
    path(lb, `M180 ${y}H200`);
    fuseH(200, y);
    if (!link) shape(`M204 ${y - 9}l26 18`, styles.heavy);
    text(217, y + 22, "link", "pin");
    path(ea, `M234 ${y}H260`);
    dot(ea, 260, y);
    zigzag(264, y, 6, 18);
    if (open) shape(`M300 ${y - 14}l14 28`, styles.heavy);
    dot(eb, 380, y);
    run(eb, "AL2", 380, y, R, y);
    text(320, y - 14, words, "pin");
  };
  stage(886, "K1O", "LM1A", "LM1B", "EL1A", "EL1B", circuit.heat1, circuit.limit1, circuit.link1, circuit.element1Open, "Stage 1, 5 kW");
  stage(942, "K2O", "LM2A", "LM2B", "EL2A", "EL2B", circuit.heat2, circuit.limit2, circuit.link2, circuit.element2Open, "Stage 2, 5 kW");

  // =============================================================== 24 V, AT THE AIR HANDLER
  heading(990, "24 V: thermostat and air handler");
  coil(L - 2, 1010, 3, 14);
  dot("XFR", L, 1022);
  text(L + 18, 1026, "Transformer", "pin", "start");
  fuse(L, 1030);
  if (!circuit.lowFuse) shape(`M${L - 7} 1038l14 18`, styles.heavy);
  text(L + 18, 1052, "3 A", "pin", "start");
  dot("AR", L, 1072);
  text(L - 4, 1094, "R", "pin", "start");
  run("AR", "STR", L, 1072, 120, 1072);
  box(100, 1040, 140, 176, "Thermostat");
  dot("STR", 120, 1072);
  text(120, 1094, "R", "pin");
  shape("M120 1072h28");
  blade(150, 1072, !circuit.statY);
  shape("M134 1072v108");
  blade(150, 1108, !circuit.statO);
  shape("M134 1108h14");
  blade(150, 1144, !circuit.statG);
  shape("M134 1144h14");
  blade(150, 1180, !circuit.statW);
  shape("M134 1180h14");
  dot("STY", 220, 1072);
  dot("STO", 220, 1108);
  dot("STG", 220, 1144);
  dot("STW", 220, 1180);
  text(230, 1062, "Y", "pin", "start");
  text(230, 1098, "O", "pin", "start");
  text(230, 1134, "G", "pin", "start");
  text(230, 1170, "W2", "pin", "start");
  dot("STC", 120, 1204);
  text(134, 1208, "C", "pin", "start");
  run("STC", "AC", 120, 1204, 316, 1236);
  run("STY", "AY", 220, 1072, 316, 1072);
  run("STO", "AO", 220, 1108, 316, 1108);
  run("STG", "AG", 220, 1144, 316, 1144);
  run("STW", "AW", 220, 1180, 316, 1180);
  dot("AY", 316, 1072);
  dot("AO", 316, 1108);
  dot("AG", 316, 1144);
  dot("AW", 316, 1180);
  dot("AC", 316, 1236);
  text(336, 1076, "Y: out to the heat pump", "pin", "start");
  text(336, 1112, "O: out to the heat pump", "pin", "start");
  text(336, 1148, "G: blower relay", "pin", "start");
  text(336, 1176, "W2: strip relays (stage 2 after 30 s)", "pin", "start");
  text(336, 1194, "and W2 back from the defrost board", "pin", "start");
  text(336, 1240, "C: out to the heat pump, bonded to the cabinet", "pin", "start");
  text(6, 1130, "R: also out", "pin", "start");
  text(6, 1146, "to the", "pin", "start");
  text(6, 1162, "heat pump", "pin", "start");

  // =============================================================== 24 V, AT THE HEAT PUMP
  heading(1262, "24 V at the heat pump");
  // Y: pressure switches to the contactor coil.
  dot("OY", 60, 1290);
  text(60, 1314, "Y in", "pin");
  run("OY", "LP1", 60, 1290, 110, 1290);
  dot("LP1", 110, 1290);
  blade(114, 1290, !circuit.lpsClosed);
  dot("LP2", 150, 1290);
  text(130, 1312, "low", "pin");
  run("LP2", "HP1", 150, 1290, 210, 1290);
  dot("HP1", 210, 1290);
  blade(214, 1290, !circuit.hpsClosed);
  dot("HP2", 250, 1290);
  text(230, 1312, "high", "pin");
  run("HP2", "CC1", 250, 1290, 360, 1290);
  dot("CC1", 360, 1290);
  coil(366, 1290, 4, 12);
  dot("CC2", 430, 1290);
  text(395, 1314, circuit.coilOpen ? "contactor coil (open)" : "contactor coil", "pin");
  run("CC2", "OC", 430, 1290, 520, 1290);
  dot("OC", 520, 1290);
  text(534, 1294, "C in", "pin", "start");
  path("OC", "M520 1290V1352");
  // O through the board to the reversing valve's coil; in defrost the board's own relay feeds it from R.
  dot("OO", 60, 1352);
  text(60, 1376, "O in", "pin");
  path("OO", "M60 1352H160");
  dot("BRV", 160, 1352);
  run("BRV", "RV1", 160, 1352, 240, 1352);
  dot("RV1", 240, 1352);
  coil(246, 1352, 4, 12);
  dot("RV2", 310, 1352);
  text(275, 1376, circuit.rvCoilOpen ? "reversing valve coil (open)" : "reversing valve coil", "pin");
  run("RV2", "OC", 310, 1352, 520, 1352);
  dot("OR", 60, 1430);
  text(60, 1454, "R in", "pin");
  path("OR", "M60 1430H124");
  blade(124, 1430, !circuit.boardRv);
  path("BRV", "M160 1430V1352");
  text(142, 1412, "defrost: valve", "pin");
  path("OR", "M60 1430V1490H64");
  blade(64, 1490, !circuit.boardW);
  dot("BW", 100, 1490);
  text(110, 1494, "W2 out to the air handler (defrost)", "pin", "start");
  path("OR", "M60 1490V1540");
  dot("BD1", 60, 1540);
  run("BD1", "DS1", 60, 1540, 160, 1540);
  dot("DS1", 160, 1540);
  blade(164, 1540, !circuit.sensorClosed);
  dot("DS2", 200, 1540);
  text(180, 1566, "coil sensor (closed when cold)", "pin");
  run("DS2", "BD2", 200, 1540, 280, 1540);
  dot("BD2", 280, 1540);
  text(292, 1544, "board sense", "pin", "start");
  text(120, 1342, "defrost board", "note");
  if (circuit.rGrounded) text(380, 1430, "R rubbed through to the cabinet", "pin");

  const areas = PARTS.map((p) => (
    <rect
      key={p.name}
      x={p.x}
      y={p.y}
      width={p.w}
      height={p.h}
      rx={10}
      className={`${styles.partArea} ${over && !over.exact && p.nodes.some((x) => lit.has(x)) ? styles.partOn : ""}`}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") onOver({ from: "paper", nodes: p.nodes, exact: false, name: p.name, point: pointOf(kit, p.nodes[0]) }); }}
      onPointerLeave={() => onOver(null)}
      data-part={p.nodes[0]}
    />
  ));

  const tags = notes.map((t) => {
    const a = where.get(t.at);
    const b = t.to ? where.get(t.to) : null;
    if (!a) return null;
    const near = b && Math.abs(a.y - b.y) < 30 && Math.abs(a.x - b.x) < 170;
    const w = t.words.length * 9.2 + 14;
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(HP_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
    const y = a.y + 21;
    return (
      <g key={t.id} className={`${styles.noteTag} ${styles[`note_${t.tone}`]} ${t.newest ? styles.newest : ""}`}>
        {near && b ? <path d={`M${a.x} ${a.y + 8}V${y}H${b.x}V${b.y + 8}`} /> : <path d={`M${a.x} ${a.y + 8}V${y}`} />}
        <rect x={x - w / 2} y={y - 10} width={w} height={22} rx={5} />
        <text x={x} y={y + 6} textAnchor="middle">{t.words}</text>
      </g>
    );
  });
  const spot = over?.exact && over.from === "unit" && over.nodes[0] ? where.get(over.nodes[0]) : null;
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(HP_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${HP_DIAGRAM_SIZE.width} ${HP_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training heat pump and its air handler. Every terminal on it can also be picked on the pictures.">
      {trail}
      {lines}
      {marks}
      {areas}
      {tags}
      {dots}
      {flag && over ? (
        <g className={styles.flag}>
          <rect x={flag.x - flag.w / 2} y={flag.y - 14} width={flag.w} height={28} rx={7} />
          <text x={flag.x} y={flag.y + 6} textAnchor="middle">{over.name}</text>
        </g>
      ) : null}
    </svg>
  );
}

export const HpWiringDiagram = memo(Diagram);
