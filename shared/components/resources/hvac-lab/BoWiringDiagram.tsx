"use client";

/**
 * The boiler's schematic, the way its power goes: 120 V from the panel through the service switch and the low-water
 * cutoff (in series, so low water kills everything) to the control, its circulator relay and the transformer; then
 * 24 V: the thermostat, the vent damper (drive out, end switch back), the limit string (spill switch, rollout, aux
 * limit), the gas valve's pilot and main coils, and the boiler sensor. Every dot is a node in bo/circuit.ts.
 *
 * Like the furnace's, it never names the broken part: switches show their normal position (the service switch and the
 * thermostat follow their controls; the circulator relay and the damper's end switch follow what the control is doing).
 */
import { memo, type ReactNode } from "react";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import type { BoState } from "@/shared/lib/hvac-lab/bo/unit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  /** The bench passes the boiler's whole state here (it has no separate circuit state). */
  readonly circuit: BoState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const BO_DIAGRAM_SIZE = { width: 640, height: 1030 } as const;
const L = 40;
const N = 600;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Service switch", x: 18, y: 56, w: 200, h: 70, nodes: ["SWI", "SWO", "JN"] },
  { name: "Low-water cutoff", x: 18, y: 150, w: 200, h: 80, nodes: ["LWI", "LWO"] },
  { name: "Control: line and neutral", x: 100, y: 250, w: 504, h: 34, nodes: ["CL", "CN"] },
  { name: "Circulator and its relay", x: 100, y: 296, w: 504, h: 56, nodes: ["CIRC1", "CIRC2"] },
  { name: "Transformer", x: 18, y: 440, w: 180, h: 50, nodes: ["XR", "XC"] },
  { name: "Thermostat", x: 330, y: 500, w: 170, h: 120, nodes: ["ST1", "ST2", "T1", "T2"] },
  { name: "Vent damper", x: 180, y: 640, w: 420, h: 140, nodes: ["DP5", "DP2", "DM5", "DM2", "DC"] },
  { name: "Limit string", x: 70, y: 796, w: 470, h: 48, nodes: ["SP1", "SP2", "RO1", "RO2", "AL1", "AL2"] },
  { name: "Gas valve", x: 70, y: 860, w: 260, h: 90, nodes: ["PV", "MV", "GVC"] },
  { name: "Boiler sensor", x: 70, y: 966, w: 260, h: 46, nodes: ["SEN1", "SEN2"] },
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
  const motor = (x: number, y: number, words: string) => {
    marks.push(<circle key={key()} cx={x} cy={y} r={30} className={styles.box} />);
    text(x, y + 6, words, "note");
  };
  const box = (x: number, y: number, w: number, h: number, words: string) => {
    marks.push(<rect key={key()} x={x} y={y} width={w} height={h} rx={8} className={styles.box} />);
    if (words) text(x + w / 2, y - 8, words, "note");
  };
  const heading = (y: number, words: string) => {
    marks.push(<path key={key()} d={`M18 ${y + 8}H622`} className={styles.part} opacity={0.25} />);
    text(L, y, words, "name", "start");
  };
  const cut = (x: number, y: number) => shape(`M${x - 9} ${y - 7}l18 14`, styles.heavy);
  // Only wires the tech lifted show cut; a broken wire is for the meter to find.
  const open = (w: string) => ctl.lifted.includes(w as never);

  // =============================================================== 120 V
  text(L + 20, 28, "Line from the panel", "note", "start");
  text(N - 20, 28, "Neutral", "note", "end");
  path("SWI", `M${L} 20V70`);
  dot("SWI", L, 70);
  bladeV(L, 74, !ctl.serviceSwitch);
  dot("SWO", L, 110);
  text(L + 26, 96, "Service switch", "note", "start");
  dot("JN", N, 70);
  path("JN", `M${N} 20V70`);
  text(N - 18, 74, "N", "pin", "end");
  run("SWO", "LWI", L, 110, L, 166);
  if (open("line")) cut(L, 138);
  dot("LWI", L, 166);
  bladeV(L, 172, false);
  dot("LWO", L, 214);
  text(L + 26, 190, "Low-water cutoff", "note", "start");
  run("LWO", "CL", L, 214, 120, 268);
  dot("CL", 120, 268);
  text(134, 272, "L", "pin", "start");
  path("JN", `M${N} 70V268`);
  if (open("neutral")) cut(N, 180);
  dot("CN", 580, 268);
  path("CN", `M580 268H${N}`);
  text(566, 272, "N", "pin", "end");
  text(350, 262, "Control", "name");
  // The circulator on the control's relay.
  path("CL", "M120 268V324H150");
  blade(150, 324, !s.circOut);
  dot("CIRC1", 220, 324);
  path("CIRC1", "M220 324H300");
  motor(330, 324, "CIRC");
  path("CIRC2", `M360 324H${N}`);
  dot("CIRC2", 420, 324);
  text(220, 306, "C1", "pin");
  text(420, 306, "C2", "pin");
  // The transformer's primary, line to neutral.
  path("CL", "M120 324V390H290");
  coil(296, 390, 3, 16);
  path("CN", `M344 390H${N}`);
  text(320, 414, "transformer primary", "pin");

  // =============================================================== 24 V
  heading(440, "24 V: thermostat, damper, limits, gas valve");
  coil(L + 26, 466, 3, 14);
  dot("XR", 60, 470);
  text(60, 496, "24 V", "pin");
  dot("XC", 140, 470);
  text(140, 496, "C", "pin");
  // Common: everything's return.
  path("XC", `M140 470H${N}V990`);
  // The thermostat, out on T1 and back on T2.
  path("XR", "M60 470V530H200");
  dot("T1", 200, 530);
  text(186, 534, "T", "pin", "end");
  run("T1", "ST1", 200, 530, 360, 530);
  if (open("statT1")) cut(280, 530);
  dot("ST1", 360, 530);
  box(330, 510, 170, 106, "Thermostat");
  path("ST1", "M360 530H440");
  bladeV(440, 534, !ctl.call);
  path("ST2", "M440 570V590H360");
  dot("ST2", 360, 590);
  run("ST2", "T2", 360, 590, 200, 590);
  if (open("statT2")) cut(280, 590);
  dot("T2", 200, 590);
  text(186, 594, "T", "pin", "end");
  // The vent damper: the drive out on 5, through the motor to common; its end switch passes the drive back on 2.
  dot("DP5", 200, 670);
  text(186, 674, "5", "pin", "end");
  run("DP5", "DM5", 200, 670, 400, 670);
  if (open("damperOut")) cut(300, 670);
  dot("DM5", 400, 670);
  path("DM5", "M400 670H470");
  motor(500, 690, "DMP");
  path("DC", `M530 690H${N}`);
  path("DM5", "M420 670V700");
  bladeV(420, 700, !s.endSwitch);
  text(410, 720, "end switch", "pin", "end");
  path("DM2", "M420 732V750");
  dot("DM2", 400, 750);
  path("DM2", "M400 750H420");
  run("DM2", "DP2", 400, 750, 200, 750);
  if (open("damperBack")) cut(300, 750);
  dot("DP2", 200, 750);
  text(186, 754, "2", "pin", "end");
  dot("DC", 200, 770);
  text(186, 774, "DC", "pin", "end");
  path("DC", `M200 770H${N}`);
  text(400, 650, "Vent damper plug", "note");
  // The limit string, from the control's 24 V and back.
  path("XR", "M60 530V820H90");
  dot("SP1", 90, 820);
  blade(94, 820, false);
  dot("SP2", 130, 820);
  text(110, 842, "spill", "pin");
  run("SP2", "RO1", 130, 820, 230, 820);
  dot("RO1", 230, 820);
  blade(234, 820, false);
  dot("RO2", 270, 820);
  text(250, 842, "rollout", "pin");
  run("RO2", "AL1", 270, 820, 370, 820);
  dot("AL1", 370, 820);
  blade(374, 820, false);
  dot("AL2", 410, 820);
  text(390, 842, "aux limit", "pin");
  path("AL2", "M410 820H440");
  text(446, 824, "to the control", "pin", "start");
  // The gas valve: PV opens the pilot, MV the main burners.
  dot("PV", 90, 880);
  dot("MV", 90, 930);
  coil(96, 880, 4, 12);
  coil(96, 930, 4, 12);
  dot("GVC", 220, 905);
  path("GVC", `M144 880H180V930H144M180 905H220`);
  path("GVC", `M220 905H${N}`);
  text(110, 904, "PV", "pin");
  text(110, 954, "MV", "pin");
  text(250, 896, "gas valve", "pin", "start");
  // The boiler sensor: a thermistor read by the control.
  dot("SEN1", 90, 990);
  marks.push(<rect key={key()} x={130} y={980} width={50} height={20} rx={4} className={styles.box} />);
  path("SEN1", "M90 990H130");
  path("SEN2", "M180 990H220");
  dot("SEN2", 220, 990);
  text(250, 994, "boiler sensor, 10 k", "pin", "start");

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(BO_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(BO_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${BO_DIAGRAM_SIZE.width} ${BO_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training boiler. Every terminal on it can also be picked on the pictures.">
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

export const BoWiringDiagram = memo(Diagram);
