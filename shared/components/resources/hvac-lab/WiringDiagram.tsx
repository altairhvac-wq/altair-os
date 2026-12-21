"use client";

import { memo, type ReactNode } from "react";
import type { CircuitState, NodeId } from "@/shared/lib/hvac-lab/circuit";
import styles from "./lab.module.css";
import { useKit } from "./kitContext";
import { farEnds, nameOf, type Over, pointOf } from "./link";

/**
 * The training furnace's ladder diagram, laid out like the one inside the
 * blower door: 120 volts on top, 24 volts below, hot on the left, neutral and
 * common on the right. It follows page 54 of Goodman service manual
 * RS6621008. Switches are drawn at rest, the way a printed diagram shows them.
 *
 * With `volts` given, every line takes the colour of the voltage on it at
 * this moment (solved in circuit.ts), so a break shows as the place where the
 * colour stops.
 */

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  /** Voltages to colour the lines by, or null for a plain printed diagram. */
  readonly volts: Readonly<Record<NodeId, number>> | null;
  readonly circuit: CircuitState;
  /** Terminals the lesson is pointing at. */
  readonly glow?: readonly NodeId[];
  /** What the mouse is on, here or on the furnace. */
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  /** Readings, written where they were taken. */
  readonly notes: readonly Note[];
};

export type Note = { readonly id: number; readonly at: NodeId; readonly to: NodeId | null; readonly words: string; readonly tone: "hot" | "low" | "dead" | "plain"; readonly newest: boolean };

/** The parts, as places to point at. Their terminals light up on the furnace. */
const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Power switch", x: 20, y: 24, w: 250, h: 74, nodes: ["SW1", "SW2"] },
  { name: "Junction box", x: 56, y: 104, w: 200, h: 36, nodes: ["JBL", "JBN"] },
  { name: "Door switch", x: 20, y: 146, w: 160, h: 64, nodes: ["DS1", "DS2"] },
  { name: "Cabinet ground", x: 296, y: 154, w: 190, h: 72, nodes: ["CHASSIS"] },
  { name: "Inducer motor", x: 234, y: 250, w: 132, h: 66, nodes: ["IM1", "IM2"] },
  { name: "Igniter", x: 234, y: 318, w: 132, h: 60, nodes: ["IG1", "IG2"] },
  { name: "Blower motor", x: 234, y: 380, w: 132, h: 62, nodes: ["BM1", "BM2"] },
  { name: "Transformer", x: 234, y: 446, w: 132, h: 84, nodes: ["TP1", "TP2", "TS1", "TS2"] },
  { name: "Fuse", x: 62, y: 580, w: 68, h: 52, nodes: ["PIN3", "PIN6"] },
  { name: "Rollout switches", x: 196, y: 556, w: 212, h: 64, nodes: ["RO1A", "RO1B", "RO2A", "RO2B"] },
  { name: "Thermostat", x: 140, y: 650, w: 146, h: 72, nodes: ["STR", "STW"] },
  { name: "Auxiliary limit", x: 140, y: 734, w: 84, h: 58, nodes: ["AL1", "AL2"] },
  { name: "High limit", x: 264, y: 734, w: 84, h: 58, nodes: ["PL1", "PL2"] },
  { name: "Pressure switch", x: 130, y: 800, w: 150, h: 68, nodes: ["PSC", "PSNO"] },
  { name: "Gas valve", x: 234, y: 904, w: 132, h: 64, nodes: ["GVH", "GVC"] },
  { name: "Flame sensor", x: 186, y: 984, w: 164, h: 60, nodes: ["FSR"] },
  { name: "Blower speed signal", x: 234, y: 1062, w: 132, h: 48, nodes: ["MT5", "MTC"] },
];

export const DIAGRAM_SIZE = { width: 640, height: 1112 } as const;

const L = 40;
const R = 600;

function Diagram({ red, black, volts, circuit, glow = [], over, onOver, notes }: Props) {
  const kit = useKit();
  const where = new Map<NodeId, { x: number; y: number }>();
  const lit = new Set(over?.nodes ?? []);
  // The whole wire lights up, to the terminal at its other end.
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
  /** A wire between two terminals: each half shows its own end. */
  const run = (a: NodeId, b: NodeId, x1: number, x2: number, y: number, heavy = false) => {
    const mid = (x1 + x2) / 2;
    path(a, `M${x1} ${y}H${mid}`, heavy);
    path(b, `M${mid} ${y}H${x2}`, heavy);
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
  const relay = (a: NodeId, b: NodeId, x: number, y: number) => {
    path(a, `M${x} ${y - 13}v26`);
    path(b, `M${x + 13} ${y - 13}v26`);
  };
  const blade = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l28 -16` : `M${x} ${y}h32`);
  const heat = (x: number, y: number) => {
    shape(`M${x} ${y}l32 -3`);
    shape(`M${x + 12} ${y + 17}v-7h8v-7`);
  };
  const coil = (x: number, y: number, count = 4, w = 12) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `q${w / 2} -17 ${w} 0`;
    shape(d);
  };
  const motor = (x: number, y: number) => {
    marks.push(<circle key={key()} cx={x} cy={y} r={19} className={styles.box} />);
    text(x, y + 6, "M");
  };
  const board = (x: number, y: number, a: string, w = 92) => {
    marks.push(<rect key={key()} x={x} y={y - 17} width={w} height={34} rx={6} className={styles.box} />);
    text(x + w / 2, y + 5.5, a, "note");
  };

  // ------------------------------------------------------------ 120 V coming in
  text(L + 24, 30, "L1 from the panel", "note", "start");
  text(R - 24, 30, "Neutral", "note", "end");
  path("SW1", `M${L} 22V46`, true);
  shape(`M${L} 46l-13 18`, styles.heavy);
  path("SW2", `M${L} 72V100`, true);
  path("SW2", `M${L} 100V112`, true);
  path("JBL", `M${L} 112V130`, true);
  path("JBL", `M${L} 130V144`, true);
  path("DS1", `M${L} 144V168`, true);
  shape(`M${L} 168l-13 18`, styles.heavy);
  path("DS2", `M${L} 194V212`, true);
  path("DS2", `M${L} 212V226`, true);
  path("LINEH", `M${L} 226V438`, true);
  path("JBN", `M${R} 22V130`, true);
  path("LINEN", `M${R} 130V438`, true);
  dot("SW1", L, 34);
  dot("SW2", L, 90);
  dot("JBL", L, 122);
  dot("DS1", L, 154);
  dot("DS2", L, 204);
  dot("LINEH", L, 240);
  dot("JBN", R, 122);
  dot("LINEN", R, 240);
  text(L + 24, 64, "Furnace power switch", "name", "start");
  text(L + 24, 128, "Junction box, black", "note", "start");
  text(R - 24, 128, "Junction box, white", "note", "end");
  text(L + 24, 186, "Door switch", "name", "start");
  text(L + 24, 246, "Line H", "pin", "start");
  text(R - 24, 246, "Line N", "pin", "end");
  // Cabinet ground
  const g = circuit.openWires.includes("ground");
  path("CHASSIS", `M320 168V${g ? 182 : 206}`);
  shape("M302 206h36M308 213h24M314 220h12");
  dot("CHASSIS", 320, 168);
  text(344, 174, "Cabinet ground", "name", "start");

  // ------------------------------------------------------------------ 120 V loads
  const rung = (y: number, name: string, h: NodeId, a: NodeId, b: NodeId, neutral: NodeId, switched: boolean) => {
    if (switched) {
      path("LINEH", `M${L} ${y}H84`);
      relay("LINEH", h, 84, y);
      path(h, `M97 ${y}H150`);
      text(90, y + 32, "board relay", "note");
    } else path(h, `M${L} ${y}H150`);
    run(h, a, 150, 246, y);
    path(a, `M246 ${y}H281`);
    path(b, `M319 ${y}H354`);
    run(b, neutral, 354, 450, y);
    path(neutral, `M450 ${y}H${R}`);
    dot(h, 150, y);
    dot(a, 246, y);
    dot(b, 354, y);
    dot(neutral, 450, y);
    text(300, y - 25, name);
  };
  rung(292, "Inducer", "INDH", "IM1", "IM2", "NEUT2", true);
  motor(300, 292);
  rung(356, "Igniter", "IGNH", "IG1", "IG2", "NEUT1", true);
  shape("M281 356l5 -11 9 22 10 -22 9 22 5 -11");
  rung(420, "Blower motor", "CIRCH", "BM1", "BM2", "CIRCN", false);
  motor(300, 420);
  text(92, 440, "always on", "note");

  // ---------------------------------------------------------------- transformer
  path("XFMRH", `M${L} 438V484H150`, true);
  run("XFMRH", "TP1", 150, 246, 484);
  path("TP1", "M246 484H276");
  path("TP2", "M324 484H354");
  run("TP2", "XFMRN", 354, 450, 484);
  path("XFMRN", `M450 484H${R}V438`, true);
  coil(276, 484);
  shape("M274 494h52M274 500h52");
  shape("M276 512q6 17 12 0q6 17 12 0q6 17 12 0q6 17 12 0");
  text(300, 462, "Transformer");
  dot("XFMRH", 150, 484);
  dot("TP1", 246, 484);
  dot("TP2", 354, 484);
  dot("XFMRN", 450, 484);
  path("TS1", "M276 512H246");
  path("TS1", "M246 512H143");
  path("PIN3", `M143 512H${L}V598`);
  path("TS2", "M324 512H354");
  path("TS2", "M354 512H402");
  path("PIN7", "M402 512H450");
  path("C", `M450 512H${R}V1088`);
  dot("TS1", 246, 512);
  dot("TS2", 354, 512);
  dot("PIN7", 450, 512);
  text(462, 535, "pin 7", "pin", "start");
  text(150, 535, "24 V", "name");

  // ------------------------------------------------------ fuse, rollouts, R comes back
  const y1 = 598;
  path("PIN3", `M${L} ${y1}H76`);
  marks.push(<rect key={key()} x={76} y={y1 - 9} width={38} height={18} rx={9} className={styles.box} />);
  shape(circuit.fuse || !volts ? `M76 ${y1}h38` : `M76 ${y1}h10M104 ${y1}h10`);
  path("PIN6", `M114 ${y1}H146`);
  run("PIN6", "RO1A", 146, 206, y1);
  path("RO1A", `M206 ${y1}H222`);
  heat(222, y1);
  path("RO1B", `M254 ${y1}H270`);
  run("RO1B", "RO2A", 270, 334, y1);
  path("RO2A", `M334 ${y1}H350`);
  heat(350, y1);
  path("RO2B", `M382 ${y1}H398`);
  run("RO2B", "PIN12", 398, 462, y1);
  path("R", `M462 ${y1}H500V648H${L}V772`);
  dot("PIN3", L, y1);
  dot("PIN6", 146, y1);
  dot("RO1A", 206, y1);
  dot("RO1B", 270, y1);
  dot("RO2A", 334, y1);
  dot("RO2B", 398, y1);
  dot("PIN12", 462, y1);
  text(L + 14, y1 - 14, "pin 3", "pin", "start");
  text(95, y1 + 27, "3 A fuse");
  text(146, y1 - 14, "pin 6", "pin");
  text(302, y1 - 24, "Rollout switches");
  text(462, y1 - 14, "pin 12", "pin");

  // ---------------------------------------------------------------- call for heat
  const y2 = 698;
  path("R", `M${L} ${y2}H84`);
  run("R", "STR", 84, 166, y2);
  path("STR", `M166 ${y2}H196`);
  blade(196, y2, true);
  path("STW", `M228 ${y2}H258`);
  run("STW", "W", 258, 350, y2);
  path("W", `M350 ${y2}H420`);
  board(420, y2, "heat call");
  path("C", `M512 ${y2}H${R}`);
  marks.push(<rect key={key()} x={142} y={y2 - 24} width={140} height={46} rx={9} className={styles.dash} />);
  text(212, y2 - 32, "Thermostat");
  dot("R", 84, y2);
  dot("STR", 166, y2);
  dot("STW", 258, y2);
  dot("W", 350, y2);
  dot("C", R, y2);
  text(84, y2 + 30, "R");
  text(350, y2 + 30, "W");
  text(R + 14, y2 + 6, "C", "name", "start");

  // ---------------------------------------------------------------------- limits
  const y3 = 772;
  path("PIN1", `M${L} ${y3}H84`);
  run("PIN1", "AL1", 84, 150, y3);
  path("AL1", `M150 ${y3}H166`);
  heat(166, y3);
  path("AL2", `M198 ${y3}H214`);
  run("AL2", "PL1", 214, 274, y3);
  path("PL1", `M274 ${y3}H290`);
  heat(290, y3);
  path("PL2", `M322 ${y3}H338`);
  run("PL2", "PIN8", 338, 400, y3);
  path("PIN8", `M400 ${y3}H420`);
  board(420, y3, "limits");
  path("C", `M512 ${y3}H${R}`);
  dot("PIN1", 84, y3);
  dot("AL1", 150, y3);
  dot("AL2", 214, y3);
  dot("PL1", 274, y3);
  dot("PL2", 338, y3);
  dot("PIN8", 400, y3);
  text(84, y3 - 16, "pin 1", "pin");
  text(182, y3 - 22, "Aux limit");
  text(306, y3 - 22, "High limit");
  text(400, y3 - 16, "pin 8", "pin");

  // ------------------------------------------------------------- pressure switch
  const y4 = 842;
  path("PL2", `M338 ${y3}V${(y3 + y4) / 2}`);
  path("PSC", `M338 ${(y3 + y4) / 2}V${y4}H232`);
  path("PSC", `M232 ${y4}H216`);
  shape(`M216 ${y4}l-28 -16`);
  shape(`M198 ${y4 + 5}a9 9 0 0 0 18 0z`);
  path("PSNO", `M184 ${y4}H168`);
  path("PSNO", `M168 ${y4}V${y4 + 20}`);
  path("PIN5", `M168 ${y4 + 20}V${y4 + 42}H400`);
  path("PIN5", `M400 ${y4 + 42}H420`);
  board(420, y4 + 42, "draft proof");
  path("C", `M512 ${y4 + 42}H${R}`);
  dot("PSC", 232, y4);
  dot("PSNO", 168, y4);
  dot("PIN5", 400, y4 + 42);
  text(200, y4 - 26, "Pressure switch");
  text(242, y4 + 26, "C", "pin");
  text(152, y4 + 5, "NO", "pin", "end");
  text(400, y4 + 26, "pin 5", "pin");

  // ------------------------------------------------------------------- gas valve
  const y5 = 946;
  marks.push(<text key={key()} x={L - 12} y={y5 - 15} className={styles.pin}>from pin 8</text>);
  path("PIN8", `M${L - 4} ${y5}H84`);
  relay("PIN8", "PIN10", 84, y5);
  path("PIN10", `M97 ${y5}H150`);
  run("PIN10", "GVH", 150, 246, y5);
  path("GVH", `M246 ${y5}H276`);
  coil(276, y5);
  path("GVC", `M324 ${y5}H354`);
  run("GVC", "PIN11", 354, 450, y5);
  path("C", `M450 ${y5}H${R}`);
  dot("PIN10", 150, y5);
  dot("GVH", 246, y5);
  dot("GVC", 354, y5);
  dot("PIN11", 450, y5);
  text(300, y5 - 26, "Gas valve");
  text(90, y5 + 32, "board relay", "note");
  text(162, y5 - 14, "pin 10", "pin");
  text(450, y5 - 14, "pin 11", "pin");

  // ------------------------------------------------------------------ flame signal
  const y6 = 1022;
  board(L - 10, y6, "flame sense", 92);
  path("FSB", `M122 ${y6}H150`);
  run("FSB", "FSR", 150, 246, y6);
  path("FSR", `M246 ${y6}H310`, true);
  shape(`M329 ${y6 + 15}c-13 -7 -13 -20 -3 -31c1 7 4 9 7 10c1 -9 -1 -15 4 -23c9 9 19 20 16 33c-2 9 -14 15 -24 11z`, styles.flame);
  path("CHASSIS", `M354 ${y6}H${R}`);
  dot("FSB", 150, y6);
  dot("FSR", 246, y6);
  text(150, y6 - 16, "pin 2", "pin");
  text(246, y6 - 24, "Flame sensor");
  text(478, y6 - 10, "burner and cabinet", "note");

  // ------------------------------------------------------------------- blower tap
  const y7 = 1088;
  board(L - 10, y7, "blower on", 92);
  path("T5", `M122 ${y7}H150`);
  run("T5", "MT5", 150, 246, y7);
  path("MT5", `M246 ${y7}H281`);
  motor(300, y7);
  path("MTC", `M319 ${y7}H354`);
  run("MTC", "COM", 354, 450, y7);
  path("C", `M450 ${y7}H${R}`);
  dot("T5", 150, y7);
  dot("MT5", 246, y7);
  dot("MTC", 354, y7);
  dot("COM", 450, y7);
  text(150, y7 - 16, "T5", "pin");
  text(450, y7 - 16, "Com", "pin");
  text(540, y7 - 12, "blower signal", "note");

  const areas = PARTS.map((p) => (
    <rect
      key={p.name}
      x={p.x}
      y={p.y}
      width={p.w}
      height={p.h}
      rx={10}
      className={`${styles.partArea} ${over && !over.exact && p.nodes.some((n) => lit.has(n)) ? styles.partOn : ""}`}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") onOver({ from: "paper", nodes: p.nodes, exact: false, name: p.name, point: pointOf(kit, p.nodes[0]) }); }}
      onPointerLeave={() => onOver(null)}
      data-part={p.nodes[0]}
    />
  ));
  const tags = notes.map((n) => {
    const a = where.get(n.at);
    const b = n.to ? where.get(n.to) : null;
    if (!a) return null;
    const near = b && Math.abs(a.y - b.y) < 30 && Math.abs(a.x - b.x) < 170;
    const w = n.words.length * 9.2 + 14;
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, a.x + 8 - w / 2);
    const y = a.y + 21;
    return (
      <g key={n.id} className={`${styles.noteTag} ${styles[`note_${n.tone}`]} ${n.newest ? styles.newest : ""}`}>
        {near && b ? <path d={`M${a.x} ${a.y + 8}V${y}H${b.x}V${b.y + 8}`} /> : <path d={`M${a.x} ${a.y + 8}V${y}`} />}
        <rect x={x - w / 2} y={y - 10} width={w} height={22} rx={5} />
        <text x={x} y={y + 6} textAnchor="middle">{n.words}</text>
      </g>
    );
  });
  const spot = over?.exact && over.from === "unit" && over.nodes[0] ? where.get(over.nodes[0]) : null;
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${DIAGRAM_SIZE.width} ${DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training furnace. Every terminal on it can also be picked from the list of test points.">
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

export const WiringDiagram = memo(Diagram);
