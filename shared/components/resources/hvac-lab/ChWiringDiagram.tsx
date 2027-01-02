"use client";

/**
 * The chiller plant's schematic: the 480 V feeder through the drive cabinet's main breaker to the variable speed drive
 * and the compressor motor; the control transformer (480 to 120 V) and its secondary fuse; the controller's 120 V
 * ladder (the pump, tower fan and oil pump starters' coils, the oil heater); the three-phase motors at their starters'
 * load sides; the flow switches on the controller's 24 V inputs; the leaving water sensor and the evaporator pressure
 * transducer. Every dot is a node in ch/circuit.ts.
 *
 * Like every unit's, it never names the broken part: switches show their normal position (the breaker follows its
 * control, the controller's relays what the controller is doing, a flow switch whether water flows), parts show their
 * ratings, and only wires the tech lifted are drawn cut.
 */
import { memo, type ReactNode } from "react";
import type { ChState } from "@/shared/lib/hvac-lab/ch/unit";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  /** The bench passes the plant's whole state here (it has no separate circuit state). */
  readonly circuit: ChState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const CH_DIAGRAM_SIZE = { width: 640, height: 1010 } as const;
const PH = [70, 130, 190] as const;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Main breaker", x: 30, y: 50, w: 200, h: 90, nodes: ["ML1", "ML2", "ML3", "DL1", "DL2", "DL3"] },
  { name: "Drive and compressor motor", x: 30, y: 150, w: 200, h: 190, nodes: ["T1", "T2", "T3"] },
  { name: "Control transformer", x: 270, y: 100, w: 200, h: 150, nodes: ["H1", "H2", "X1", "X2", "G"] },
  { name: "Control fuse", x: 270, y: 250, w: 80, h: 70, nodes: ["F1A", "F1B"] },
  { name: "Controller outputs", x: 270, y: 330, w: 350, h: 300, nodes: ["OCP", "ODP", "OTL", "OTH", "OOP", "OHT", "OH1", "OH2"] },
  { name: "Chilled water pump", x: 18, y: 360, w: 230, h: 76, nodes: ["PC1", "PC2", "PC3"] },
  { name: "Condenser water pump", x: 18, y: 440, w: 230, h: 76, nodes: ["PD1", "PD2", "PD3"] },
  { name: "Cooling tower fan", x: 18, y: 520, w: 230, h: 76, nodes: ["TL1", "TL2", "TL3", "TW1", "TW2", "TW3"] },
  { name: "Oil pump", x: 18, y: 600, w: 230, h: 90, nodes: ["OK1", "OK2", "OK3", "OP1", "OP2", "OP3"] },
  { name: "Flow switches", x: 18, y: 710, w: 604, h: 130, nodes: ["V24", "FC1", "FC2", "IN1", "FD1", "FD2", "IN2", "INC"] },
  { name: "Leaving water sensor", x: 18, y: 850, w: 330, h: 80, nodes: ["LWS", "LW1", "LW2"] },
  { name: "Evaporator pressure transducer", x: 360, y: 850, w: 262, h: 150, nodes: ["ET5", "ETS", "ETG"] },
];

function Diagram({ red, black, volts, circuit: s, glow = [], over, onOver, notes }: Props) {
  const kit = useKit();
  const ctl = s.ctl;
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
    if (v > 8) return `${styles.wire} ${styles.low}`;
    if (v > 0.5) return `${styles.wire} ${styles.weak}`;
    return `${styles.wire} ${styles.dead}`;
  };
  const path = (node: NodeId, d: string, heavy = false) => {
    if (along.has(node)) trail.push(<path key={key()} d={d} className={styles.trail} />);
    lines.push(<path key={key()} d={d} className={`${tone(node)}${heavy ? ` ${styles.heavy}` : ""}`} />);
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
        <circle cx={x} cy={y} r={17} className={styles.hit} />
        <circle cx={x} cy={y} r={on ? 10 : 6.5} className={styles.dot} />
      </g>,
    );
  };
  const shape = (d: string, extra = "") => marks.push(<path key={key()} d={d} className={`${styles.part} ${extra}`} />);
  const blade = (x: number, y: number, open: boolean, w = 30) => shape(open ? `M${x} ${y}l${w - 4} -15` : `M${x} ${y}h${w}`);
  const coil = (x: number, y: number, count = 4, w = 12) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `q${w / 2} -17 ${w} 0`;
    shape(d);
  };
  const resistor = (x: number, y: number, w = 60, vertical = false) => {
    let d = `M${x} ${y}`;
    const k = 6;
    for (let i = 0; i < k; i += 1) d += vertical ? `l${i % 2 ? 9 : -9} ${w / k / 2}l${i % 2 ? -9 : 9} ${w / k / 2}` : `l${w / k / 2} ${i % 2 ? 9 : -9}l${w / k / 2} ${i % 2 ? -9 : 9}`;
    shape(d);
  };
  const motor = (x: number, y: number, words: string, r = 24) => {
    marks.push(<circle key={key()} cx={x} cy={y} r={r} className={styles.box} />);
    text(x, y + 5, words, "note");
  };
  const box = (x: number, y: number, w: number, h: number) => marks.push(<rect key={key()} x={x} y={y} width={w} height={h} rx={6} className={styles.box} />);
  const heading = (x: number, y: number, words: string, to = 622) => {
    marks.push(<path key={key()} d={`M${x} ${y + 8}H${to}`} className={styles.part} opacity={0.25} />);
    text(x, y, words, "name", "start");
  };
  const cut = (x: number, y: number) => shape(`M${x - 9} ${y - 7}l18 14`, styles.heavy);
  const open = (w: string) => ctl.lifted.includes(w as never);

  // =============================================================== the feeder, the main breaker, the drive and the motor
  heading(30, 30, "480 V three phase: the feeder", 240);
  PH.forEach((x, i) => {
    text(x, 52, `L${i + 1}`, "pin");
    dot(`ML${i + 1}`, x, 66);
    shape(ctl.disconnect ? `M${x} 72v40` : `M${x} 72l14 34`, styles.heavy);
    dot(`DL${i + 1}`, x, 124);
  });
  shape(`M${PH[0]} 92H${PH[2]}`, styles.heavy);
  text(214, 100, "main breaker", "pin", "start");
  // The drive: the three phases in, the three motor leads out.
  PH.forEach((x, i) => path(`DL${i + 1}`, `M${x} 124V170`));
  box(40, 170, 180, 60);
  text(130, 196, "variable speed drive", "note");
  text(130, 214, "(rectifier, DC bus, inverter)", "pin");
  PH.forEach((x, i) => {
    path(`T${i + 1}`, `M${x} 230V256`);
    dot(`T${i + 1}`, x, 262);
    path(`T${i + 1}`, `M${x} 262L130 300`);
    text(x, 252, `T${i + 1}`, "pin");
  });
  motor(130, 312, "COMP", 26);
  text(130, 352, "compressor motor", "pin");

  // =============================================================== the control transformer and its fuse
  heading(270, 90, "Control power", 470);
  path("DL1", `M${PH[0]} 124V140H300V150`);
  path("DL2", `M${PH[1]} 124V132H420V150`);
  dot("H1", 300, 150);
  dot("H2", 420, 150);
  text(300, 136, "H1", "pin");
  text(420, 136, "H2", "pin");
  path("H1", "M300 150V166H312");
  coil(312, 166, 6, 16);
  path("H2", "M408 166H420V150");
  shape("M312 180H408");
  shape("M312 186H408");
  coil(312, 200, 6, 16);
  text(360, 120, "control transformer 480 / 120 V", "pin");
  path("X1", "M312 200H300V232");
  path("X2", "M408 200H420V232");
  dot("X1", 300, 232);
  dot("X2", 420, 232);
  text(286, 228, "X1", "pin", "end");
  text(434, 236, "X2", "pin", "start");
  path("X2", "M420 232H470");
  dot("G", 470, 232);
  text(484, 236, "ground", "pin", "start");
  path("F1A", "M300 232V262");
  dot("F1A", 300, 262);
  marks.push(<rect key={key()} x={292} y={270} width={16} height={26} rx={3} className={styles.box} />);
  text(322, 288, "fuse 2 A", "pin", "start");
  dot("F1B", 300, 304);

  // =============================================================== the controller's 120 V ladder
  heading(270, 336, "Controller outputs, 120 V", 622);
  const HOT = 300;
  const RAIL = 600;
  path("F1B", `M${HOT} 304V600`);
  path("X2", `M420 232V244H${RAIL}V600`);
  const rung = (y: number, node: NodeId, on: boolean, what: string, extra?: () => void) => {
    path("F1B", `M${HOT} ${y}H330`);
    blade(330, y, !on);
    dot(node, 380, y);
    if (extra) { extra(); return; }
    path(node, `M380 ${y}H430`);
    coil(430, y, 4, 12);
    path("X2", `M478 ${y}H${RAIL}`);
    text(500, y - 10, what, "pin");
  };
  rung(368, "OCP", s.chwPumpOut, "CHW pump starter");
  text(380, 388, "OCP", "pin");
  rung(418, "ODP", s.cwPumpOut, "CW pump starter");
  text(380, 438, "ODP", "pin");
  rung(468, "OTL", s.towerLow && !s.towerHigh, "tower fan, low");
  text(380, 488, "OTL", "pin");
  rung(518, "OTH", s.towerHigh, "tower fan, high");
  text(380, 538, "OTH", "pin");
  rung(568, "OOP", s.oilPumpOut, "oil pump contactor");
  text(380, 588, "OOP", "pin");
  const heat = s.control && !s.compRunning && s.oilF < 152;
  rung(610, "OHT", heat, "", () => {
    path("OHT", "M380 610H420");
    dot("OH1", 420, 610);
    resistor(430, 610, 60);
    dot("OH2", 500, 610);
    path("OH2", `M500 610H${RAIL}`);
    text(460, 596, "oil heater", "pin");
  });
  text(380, 630, "OHT", "pin");

  // =============================================================== the three-phase motors at their starters
  heading(18, 372, "Motors (from their starters)", 248);
  const three = (y: number, prefix: string, word: string, label: string) => {
    [0, 1, 2].forEach((i) => {
      dot(`${prefix}${i + 1}`, 60, y + i * 20);
      path(`${prefix}${i + 1}`, `M60 ${y + i * 20}H120L170 ${y + 20}`);
      text(44, y + i * 20 + 4, `T${i + 1}`, "pin", "end");
    });
    motor(192, y + 20, word, 22);
    text(150, y + 64, label, "pin");
  };
  three(392, "PC", "CHW", "chilled water pump, 25 hp");
  three(472, "PD", "CW", "condenser water pump, 40 hp");
  // The two-speed fan: high speed leads T11-T13, low speed leads T1-T3.
  [0, 1, 2].forEach((i) => {
    const y = 552 + i * 20;
    dot(`TW${i + 1}`, 60, y);
    path(`TW${i + 1}`, `M60 ${y}H120L170 572`);
    text(44, y + 4, `T1${i + 1}`, "pin", "end");
    dot(`TL${i + 1}`, 102, y + 10);
    path(`TL${i + 1}`, `M102 ${y + 10}H128L170 572`);
    text(90, y + 14, `T${i + 1}`, "pin", "end");
  });
  motor(192, 572, "FAN", 22);
  text(150, 624, "tower fan, 30 hp, two speed", "pin");
  [0, 1, 2].forEach((i) => {
    const y = 632 + i * 20;
    dot(`OK${i + 1}`, 60, y);
    path(`OK${i + 1}`, `M60 ${y}H110`);
    if (i === 0 && open("oilPumpLead")) cut(85, y);
    dot(`OP${i + 1}`, 110, y);
    path(`OP${i + 1}`, `M110 ${y}H130L170 652`);
    text(44, y + 4, `T${i + 1}`, "pin", "end");
  });
  motor(192, 652, "OIL", 22);
  text(150, 694, "oil pump (contactor M2 to the motor)", "pin");

  // =============================================================== the flow switches on the 24 V inputs
  heading(18, 722, "Flow switches on the controller's 24 V inputs");
  dot("V24", 60, 760);
  text(60, 790, "24 V", "pin");
  path("V24", "M60 760V810");
  const flow = (y: number, a: NodeId, b: NodeId, inp: NodeId, closed: boolean, lead: string, label: string) => {
    path("V24", `M60 ${y}H140`);
    dot(a, 140, y);
    blade(150, y, !closed, 34);
    dot(b, 196, y);
    path(b, `M196 ${y}H400`);
    if (open(lead)) cut(300, y);
    dot(inp, 400, y);
    text(168, y - 14, label, "pin");
  };
  flow(760, "FC1", "FC2", "IN1", s.chwFlow > 0, "chwSwitchLead", "chilled water flow");
  flow(810, "FD1", "FD2", "IN2", s.cwFlow > 0, "cwSwitchLead", "condenser water flow");
  text(414, 764, "IN1", "pin", "start");
  text(414, 814, "IN2", "pin", "start");
  box(450, 744, 100, 84);
  text(500, 782, "controller", "note");
  text(500, 800, "inputs", "pin");
  dot("INC", 580, 786);
  text(580, 770, "COM", "pin");
  path("INC", "M550 786H580");

  // =============================================================== the sensors
  heading(18, 862, "Leaving water sensor", 348);
  dot("LW1", 300, 896);
  dot("LW2", 300, 920);
  text(316, 900, "LW1", "pin", "start");
  text(316, 924, "LW2", "pin", "start");
  path("LW1", "M300 896H140");
  if (open("lcwSensorLead")) cut(220, 896);
  dot("LWS", 140, 896);
  text(140, 884, "at the well", "pin");
  resistor(140, 900, 20, true);
  path("LW2", "M140 920H300");
  text(70, 912, "thermistor", "pin");
  heading(360, 862, "Evaporator pressure transducer");
  box(380, 890, 110, 90);
  text(435, 930, "transducer", "note");
  text(435, 948, "0.5-4.5 V", "pin");
  for (const [i, node, label] of [[0, "ET5", "+5 V"], [1, "ETS", "signal"], [2, "ETG", "ground"]] as const) {
    path(node, `M490 ${905 + i * 30}H560`);
    dot(node, 560, 905 + i * 30);
    text(576, 909 + i * 30, label, "pin", "start");
  }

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(CH_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(CH_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${CH_DIAGRAM_SIZE.width} ${CH_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training chiller plant. Every terminal on it can also be picked on the pictures.">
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

export const ChWiringDiagram = memo(Diagram);
