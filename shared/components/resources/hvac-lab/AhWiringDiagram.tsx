"use client";

/**
 * The air handler's schematic: 480 V through the fused disconnect to the drive and the fan motor; the control transformer
 * (480 to 24 V, its breaker built in); the drive's 24 V DC terminals (the controller's fan relay on DI1, the safety string
 * through the freezestat and the duct smoke detector to DI4, the speed signal on AI1, the fault relay RO3); the 24 V AC
 * inputs at the controller (fan status, low limit, drive fault); the three actuators (24 V power, a 2-10 V command, 2-10 V
 * feedback); and the sensors (three thermistors and the static transducer). Every dot is a node in ah/circuit.ts.
 *
 * Like every unit's, it never names the broken part: switches show their normal position (the disconnect follows its
 * control, the controller's relay what the controller is doing, the proving switch whether air moves, the freezestat
 * whether the air is really that cold, the smoke detector closed), parts show their ratings, and only wires the tech
 * lifted are drawn cut.
 */
import { memo, type ReactNode } from "react";
import type { AhState } from "@/shared/lib/hvac-lab/ah/unit";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  /** The bench passes the unit's whole state here (it has no separate circuit state). */
  readonly circuit: AhState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const AH_DIAGRAM_SIZE = { width: 640, height: 1080 } as const;
const PH = [70, 130, 190] as const;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Fused disconnect", x: 30, y: 50, w: 200, h: 110, nodes: ["ML1", "ML2", "ML3", "DL1", "DL2", "DL3", "G"] },
  { name: "Drive and fan motor", x: 30, y: 165, w: 200, h: 175, nodes: ["T1", "T2", "T3"] },
  { name: "Control transformer", x: 300, y: 100, w: 300, h: 175, nodes: ["H1", "H2", "X1", "X2"] },
  { name: "Drive's 24 V terminals", x: 18, y: 360, w: 604, h: 230, nodes: ["D24", "DCOM", "BOC", "BON", "DI1", "FZ1", "FZ2", "SD1", "SD2", "DI4", "AO1", "AI1", "AGND"] },
  { name: "Controller's 24 V AC", x: 18, y: 600, w: 604, h: 160, nodes: ["BO1", "FP1", "FP2", "BI1", "BI3", "R25", "R26", "BI4"] },
  { name: "Actuators", x: 18, y: 770, w: 604, h: 160, nodes: ["AO2", "FB2", "AO3", "FB3", "AO4", "FB4"] },
  { name: "Sensors", x: 18, y: 940, w: 604, h: 130, nodes: ["SA", "MA", "OA", "SP", "AC"] },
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
        onPointerEnter={(e) => { if (e.pointerType === "mouse") onOver({ from: "paper", nodes: [node], exact: true, name: nameOf(kit, node), point: pointOf(kit, node, "panel") }); }}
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

  // =============================================================== the disconnect, the drive and the motor
  heading(30, 30, "480 V three phase: the disconnect", 240);
  PH.forEach((x, i) => {
    text(x, 52, `L${i + 1}`, "pin");
    dot(`ML${i + 1}`, x, 66);
    shape(ctl.disconnect ? `M${x} 72v30` : `M${x} 72l14 26`, styles.heavy);
    marks.push(<rect key={key()} x={x - 7} y={104} width={14} height={24} rx={3} className={styles.box} />);
    dot(`DL${i + 1}`, x, 140);
  });
  shape(`M${PH[0]} 86H${PH[2]}`, styles.heavy);
  text(204, 90, "disconnect", "pin", "start");
  text(204, 120, "fuses", "pin", "start");
  dot("G", 214, 150);
  text(214, 170, "ground", "pin");
  PH.forEach((x, i) => path(`DL${i + 1}`, `M${x} 140V180`));
  box(40, 180, 180, 60);
  text(130, 206, "variable speed drive", "note");
  text(130, 224, "(L1-L3 in, T1-T3 out)", "pin");
  PH.forEach((x, i) => {
    path(`T${i + 1}`, `M${x} 240V262`);
    dot(`T${i + 1}`, x, 268);
    path(`T${i + 1}`, `M${x} 268L130 300`);
    text(x, 258, `T${i + 1}`, "pin");
  });
  motor(130, 312, "FAN", 24);
  text(130, 350, "supply fan motor, 10 hp", "pin");

  // =============================================================== the control transformer
  heading(300, 90, "Control power", 600);
  path("DL1", `M${PH[0]} 140V156H330V160`);
  path("DL2", `M${PH[1]} 140V150H450V160`);
  dot("H1", 330, 160);
  dot("H2", 450, 160);
  text(330, 146, "GRY 480", "pin");
  text(450, 146, "BLK com", "pin");
  path("H1", "M330 160V176H342");
  coil(342, 176, 6, 16);
  path("H2", "M438 176H450V160");
  shape("M342 190H438");
  shape("M342 196H438");
  coil(342, 210, 6, 16);
  text(390, 124, "transformer 480 / 24 V, 75 VA", "pin");
  path("X1", "M342 210H330V260");
  path("X2", "M438 210H450V260");
  marks.push(<rect key={key()} x={322} y={228} width={16} height={18} rx={3} className={styles.box} />);
  text(316, 242, "breaker", "pin", "end");
  dot("X1", 330, 260);
  dot("X2", 450, 260);
  text(316, 264, "24V", "pin", "end");
  text(464, 264, "COM", "pin", "start");

  // =============================================================== the drive's 24 V DC terminals
  heading(18, 372, "The drive's 24 V DC: start, safeties, speed");
  dot("D24", 60, 410);
  text(60, 396, "+24 V (10)", "pin");
  path("D24", "M60 410V520");
  // the controller's fan relay onto DI1
  path("D24", "M60 430H140");
  dot("BOC", 140, 430);
  blade(150, 430, !(s.fanCmd && s.control), 34);
  dot("BON", 196, 430);
  path("BON", "M196 430H560");
  dot("DI1", 560, 430);
  text(168, 416, "fan start relay (RIB) contact", "pin");
  text(574, 434, "DI1 start", "pin", "start");
  // the safety string onto DI4
  path("D24", "M60 480H140");
  dot("FZ1", 140, 480);
  blade(150, 480, s.bulb < 38, 34);
  dot("FZ2", 196, 480);
  text(168, 466, "freezestat L2-M2", "pin");
  path("FZ2", "M196 480H300");
  dot("SD1", 300, 480);
  blade(310, 480, false, 34);
  dot("SD2", 356, 480);
  text(328, 466, "smoke det. 6-16", "pin");
  path("SD2", "M356 480H560");
  dot("DI4", 560, 480);
  text(574, 484, "DI4 interlock", "pin", "start");
  dot("DCOM", 60, 520);
  text(76, 524, "DCOM (12)", "pin", "start");
  // the speed signal
  dot("AO1", 140, 560);
  text(140, 546, "controller AO1", "pin");
  path("AO1", "M140 560H560");
  if (open("speedLead")) cut(350, 560);
  dot("AI1", 560, 560);
  text(574, 564, "AI1 speed", "pin", "start");
  dot("AGND", 500, 580);
  text(486, 584, "AGND", "pin", "end");

  // =============================================================== the controller's 24 V AC inputs
  heading(18, 612, "24 V AC at the controller (UC600)");
  path("X1", "M330 260V272H40V720");
  // BO1: the controller's powered output to the fan start relay's coil
  dot("BO1", 460, 632);
  path("BO1", "M460 632H306");
  coil(250, 632, 4, 14);
  path("X2", "M250 632H200");
  text(278, 620, "RIB coil", "pin");
  text(196, 636, "common", "pin", "end");
  text(474, 636, "BO1 fan start", "pin", "start");
  const input = (y: number, a: NodeId, b: NodeId, inp: NodeId, closed: boolean, label: string, inLabel: string) => {
    path("X1", `M40 ${y}H140`);
    dot(a, 140, y);
    blade(150, y, !closed, 34);
    dot(b, 196, y);
    path(b, `M196 ${y}H460`);
    dot(inp, 460, y);
    text(168, y - 14, label, "pin");
    text(474, y + 4, inLabel, "pin", "start");
  };
  input(666, "FP1", "FP2", "BI1", s.q > 0.05, "fan-proving switch", "UI8 fan status");
  input(706, "R25", "R26", "BI4", s.driveFault !== "", "drive fault relay (RO3)", "UI14 drive fault");
  // The freezestat's second (alarm) pole: open in normal running, it closes when the freezestat trips.
  path("X1", "M40 740H270");
  blade(270, 740, !s.freezeTripped);
  dot("BI3", 460, 740);
  path("BI3", "M300 740H460");
  text(285, 726, "freezestat alarm pole", "pin");
  text(474, 744, "UI13 low limit", "pin", "start");

  // =============================================================== the actuators
  heading(18, 782, "Actuators: 24 V on 1 and 2, command on 3, feedback on 5");
  const act = (x: number, cmd: NodeId, fb: NodeId, label: string, ui: string) => {
    box(x, 820, 150, 70);
    text(x + 75, 850, label, "note");
    text(x + 75, 868, "24 V \u00b7 2-10 V", "pin");
    dot(cmd, x + 35, 910);
    dot(fb, x + 115, 910);
    path(cmd, `M${x + 35} 890V910`);
    path(fb, `M${x + 115} 890V910`);
    text(x + 35, 930, `3 ${cmd}`, "pin");
    text(x + 115, 930, `5 \u2192 ${ui}`, "pin");
  };
  // Wire 5, the feedback, lands on the controller's UI5, UI6 and UI7, as the panel's terminals are marked.
  act(40, "AO2", "FB2", "CHW valve", "UI5");
  act(240, "AO3", "FB3", "HW valve", "UI6");
  act(440, "AO4", "FB4", "OA damper", "UI7");

  // =============================================================== the sensors
  heading(18, 952, "Sensors at the controller's analog inputs");
  const sensor = (x: number, node: NodeId, label: string) => {
    dot(node, x, 990);
    resistor(x, 994, 30, true);
    path("AC", `M${x} 1024V1040`);
    text(x, 976, label, "pin");
  };
  sensor(80, "SA", "supply air");
  sensor(200, "MA", "mixed air");
  sensor(320, "OA", "outdoor air");
  box(400, 972, 120, 50);
  text(460, 1000, "static 0-10 V", "pin");
  path("SP", "M520 997H560");
  dot("SP", 560, 997);
  text(560, 982, "UI4", "pin");
  path("AC", "M80 1040H600");
  dot("AC", 600, 1040);
  text(600, 1060, "AC common", "pin");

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(AH_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(AH_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${AH_DIAGRAM_SIZE.width} ${AH_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training air handler. Every terminal on it can also be picked on the pictures.">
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

export const AhWiringDiagram = memo(Diagram);
