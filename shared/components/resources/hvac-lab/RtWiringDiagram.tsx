"use client";

/**
 * The rooftop unit's schematic, the way its power goes: 208 V three-phase through the disconnect to the three compressor
 * contactors and their compressors, condenser fans 1 and 2 on their contactors, and the supply fan's drive and motor;
 * then 24 V from the control transformer (through its breaker) to the controller: the fire alarm shutdown loop, the
 * condensate switch, each compressor output through its high pressure switch to its contactor's coil, the air
 * sensors, and the economizer actuator (24 V power, 2-10 V command and feedback). Every dot is a node in rt/circuit.ts.
 *
 * Like the furnace's, it never names the broken part: switches show their normal position (the disconnect, the
 * breaker and the building's occupied command follow their controls; the contactors follow the controller's outputs).
 * Only wires the tech lifted show cut.
 */
import { memo, type ReactNode } from "react";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import type { RtState } from "@/shared/lib/hvac-lab/rt/unit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  /** The bench passes the rooftop's whole state here (it has no separate circuit state). */
  readonly circuit: RtState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const RT_DIAGRAM_SIZE = { width: 640, height: 1250 } as const;
const BUS = { 1: 40, 2: 70, 3: 100 } as const;
const COM = 610;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Disconnect", x: 18, y: 54, w: 140, h: 90, nodes: ["DL1", "DL2", "DL3", "DT1", "DT2", "DT3"] },
  { name: "Control transformer", x: 300, y: 150, w: 200, h: 46, nodes: ["XP1", "XP2"] },
  { name: "Compressor 1", x: 160, y: 214, w: 330, h: 70, nodes: ["C1L1", "C1L2", "C1L3", "C1T1", "C1T2", "C1T3", "K1T1", "K1T2", "K1T3"] },
  { name: "Compressor 2", x: 160, y: 294, w: 330, h: 70, nodes: ["C2L1", "C2L2", "C2L3", "C2T1", "C2T2", "C2T3", "K2T1", "K2T2", "K2T3"] },
  { name: "Compressor 3", x: 160, y: 374, w: 330, h: 70, nodes: ["C3L1", "C3L2", "C3L3", "C3T1", "C3T2", "C3T3", "K3T1", "K3T2", "K3T3"] },
  { name: "Condenser fans 1 and 2", x: 160, y: 458, w: 330, h: 120, nodes: ["F1T1", "F1T2", "F1T3", "F2T1", "F2T2", "F2T3"] },
  { name: "Supply fan drive and motor", x: 160, y: 594, w: 360, h: 70, nodes: ["VU", "VV", "VW", "MU", "MV", "MW"] },
  { name: "24 V and its breaker", x: 18, y: 716, w: 150, h: 70, nodes: ["XR", "XB", "XC"] },
  { name: "Controller", x: 180, y: 800, w: 150, h: 320, nodes: ["ES1", "ES2", "CS1", "CS2", "OUT1", "OUT2", "OUT3", "OA1", "OA2", "DA1", "DA2"] },
  { name: "Compressor coils and high pressure switches", x: 340, y: 950, w: 280, h: 110, nodes: ["HP1", "HP2", "HP3"] },
  { name: "Economizer actuator", x: 340, y: 1140, w: 280, h: 96, nodes: ["A24", "ACOM", "AY", "AU"] },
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
    text(40, y, words, "name", "start");
  };
  const cut = (x: number, y: number) => shape(`M${x - 9} ${y - 7}l18 14`, styles.heavy);
  // Only wires the tech lifted show cut; a broken wire is for the meter to find.
  const open = (w: string) => ctl.lifted.includes(w as never);

  // =============================================================== 208 V, three-phase
  text(BUS[1], 18, "L1", "pin");
  text(BUS[2], 18, "L2", "pin");
  text(BUS[3], 18, "L3", "pin");
  for (const k of [1, 2, 3] as const) {
    path(`DL${k}`, `M${BUS[k]} 24V70`, true);
    dot(`DL${k}`, BUS[k], 70);
    bladeV(BUS[k], 74, !ctl.disconnect);
    dot(`DT${k}`, BUS[k], 112);
    path(`DT${k}`, `M${BUS[k]} 112V680`, true);
  }
  text(120, 96, "Disconnect", "note", "start");
  dot("GND", COM, 40);
  text(COM - 14, 44, "Cabinet ground", "pin", "end");
  // The phase monitor watches all three legs.
  box(180, 118, 96, 26, "");
  text(228, 136, "Phase monitor", "pin");
  // The control transformer's primary, across L1 and L2.
  path("DT1", `M${BUS[1]} 170H330`);
  dot("XP1", 330, 170);
  coil(336, 170, 3, 16);
  dot("XP2", 390, 170);
  path("DT2", `M${BUS[2]} 186H390V170`);
  text(410, 174, "control transformer", "pin", "start");
  // Compressors: a three-pole contactor and a three-phase motor each.
  const comp = (k: 1 | 2 | 3, y: number) => {
    for (const leg of [1, 2, 3] as const) {
      const yy = y + (leg - 1) * 16;
      path(`C${k}L${leg}`, `M${BUS[leg]} ${yy}H190`);
      dot(`C${k}L${leg}`, 190, yy);
      blade(194, yy, !s.outputs[k]);
      dot(`C${k}T${leg}`, 240, yy);
      path(`C${k}T${leg}`, `M240 ${yy}H330`);
      if (k === 3 && leg === 1 && open("comp3T1")) cut(290, yy);
      dot(`K${k}T${leg}`, 330, yy);
      path(`K${k}T${leg}`, `M330 ${yy}H390`);
    }
    motor(420, y + 16, `CPR${k}`);
    text(215, y - 14, `contactor ${k}`, "pin");
  };
  comp(1, 232);
  comp(2, 312);
  comp(3, 392);
  text(470, 236, "8 ton", "pin", "start");
  text(470, 316, "13 ton", "pin", "start");
  text(470, 396, "13 ton", "pin", "start");
  // Condenser fans 1 and 2 on their contactors (3 and 4 are wired the same).
  const fan = (f: 1 | 2, y: number) => {
    for (const leg of [1, 2, 3] as const) {
      const yy = y + (leg - 1) * 14;
      path(`F${f}T${leg}`, `M${BUS[leg]} ${yy}H190`);
      blade(194, yy, !s.fanOut[f - 1]);
      dot(`F${f}T${leg}`, 330, yy);
      path(`F${f}T${leg}`, `M226 ${yy}H390`);
    }
    motor(420, y + 14, `ODF${f}`);
  };
  fan(1, 478);
  fan(2, 536);
  text(470, 600, "fans 3 and 4 the same", "pin", "start");
  // The drive and the supply fan motor.
  for (const leg of [1, 2, 3] as const) path(`DT${leg}`, `M${BUS[leg]} ${606 + (leg - 1) * 14}H190`);
  box(190, 598, 80, 50, "");
  text(230, 628, "DRIVE", "note");
  for (const [ph, i] of [["U", 0], ["V", 1], ["W", 2]] as const) {
    const yy = 606 + i * 14;
    dot(`V${ph}`, 290, yy);
    path(`V${ph}`, `M290 ${yy}H360`);
    dot(`M${ph}`, 360, yy);
    path(`M${ph}`, `M360 ${yy}H420`);
  }
  motor(450, 620, "SF");
  text(500, 624, "20 hp", "pin", "start");

  // =============================================================== 24 V
  heading(700, "24 V: controller, safeties, coils, economizer");
  coil(BUS[1] - 2, 730, 3, 14);
  dot("XR", 40, 742);
  text(40, 766, "X1", "pin");
  path("XR", "M40 742H80");
  bladeV(80, 742, !ctl.xfmrBreaker);
  dot("XB", 80, 778);
  text(96, 770, "breaker", "pin", "start");
  dot("XC", 120, 742);
  text(120, 766, "X2", "pin");
  path("XC", `M120 742V730H${COM}V1240`);
  path("XB", "M80 778V830H180");
  box(180, 806, 150, 310, "Controller");
  // The shutdown loop out to the fire alarm panel's relay and back.
  dot("ES1", 330, 830);
  text(316, 834, "ES1", "pin", "end");
  path("ES1", "M330 830H470");
  box(470, 812, 110, 64, "");
  text(525, 830, "fire alarm", "pin");
  text(525, 844, "panel relay", "pin");
  blade(500, 852, false);
  path("ES2", "M470 866H330");
  if (open("estop")) cut(400, 866);
  dot("ES2", 330, 866);
  text(316, 870, "ES2", "pin", "end");
  // The condensate switch (open while the pan is dry).
  dot("CS1", 330, 900);
  text(316, 904, "CO1", "pin", "end");
  path("CS1", "M330 900H440");
  blade(444, 900, true);
  path("CS2", "M476 900H500V924H330");
  dot("CS2", 330, 924);
  text(316, 928, "CO2", "pin", "end");
  text(520, 904, "condensate switch", "pin", "start");
  // Each compressor output through its high pressure switch to its contactor's coil.
  for (const k of [1, 2, 3] as const) {
    const y = 966 + (k - 1) * 36;
    dot(`OUT${k}`, 330, y);
    text(316, y + 4, `C${k}`, "pin", "end");
    path(`OUT${k}`, `M330 ${y}H380`);
    blade(384, y, false);
    dot(`HP${k}`, 430, y);
    path(`HP${k}`, `M430 ${y}H470`);
    coil(476, y, 3, 14);
    path("XC", `M518 ${y}H${COM}`);
    text(400, y - 8, "HPC", "pin");
    text(497, y + 22, `CC${k} coil`, "pin");
  }
  // The air sensors on the controller's analog inputs.
  for (const [n, y, words] of [["OA", 1080, "outdoor air sensor"], ["DA", 1104, "discharge air sensor"]] as const) {
    dot(`${n}1`, 180, y);
    marks.push(<rect key={key()} x={110} y={y - 8} width={40} height={16} rx={3} className={styles.box} />);
    path(`${n}1`, `M150 ${y}H180`);
    dot(`${n}2`, 96, y);
    path(`${n}2`, `M96 ${y}H110`);
    text(90, y + 4, words, "pin", "end");
  }
  // The economizer actuator: 24 V power from the breaker, 2-10 V command out and feedback back.
  box(430, 1150, 150, 80, "Economizer actuator");
  path("XB", "M80 778V1170H430");
  if (open("econHarness")) cut(300, 1170);
  dot("A24", 430, 1170);
  text(444, 1174, "24V", "pin", "start");
  dot("ACOM", 580, 1170);
  path("XC", `M580 1170H${COM}`);
  text(566, 1174, "COM", "pin", "end");
  dot("AY", 430, 1196);
  path("AY", "M330 1080V1196H430");
  text(444, 1200, "Y 2-10 V", "pin", "start");
  dot("AU", 430, 1220);
  path("AU", "M300 1116V1220H430");
  text(444, 1224, "U 2-10 V", "pin", "start");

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(RT_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(RT_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${RT_DIAGRAM_SIZE.width} ${RT_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training rooftop unit. Every terminal on it can also be picked on the pictures.">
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

export const RtWiringDiagram = memo(Diagram);
