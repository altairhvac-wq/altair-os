"use client";

/**
 * The air conditioner's schematic, drawn the way a condenser's door diagram and a furnace's low-voltage diagram are:
 * 240 volts across the top (breaker, disconnect, contactor, compressor, fan, capacitor), 24 volts below (transformer,
 * fuse, thermostat, float switch, pressure switches, contactor coil). Every dot is a node in the AC's circuit
 * (ac/circuit.ts): the same one the meter reads and the picture shows, so pointing at either lights the other.
 */
import { memo, type ReactNode } from "react";
import type { AcCircuitState } from "@/shared/lib/hvac-lab/ac/circuit";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  readonly circuit: AcCircuitState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const AC_DIAGRAM_SIZE = { width: 640, height: 1040 } as const;
const L = 40;
const R = 600;

/** The parts, as areas to point at: pointing lights every terminal of the part. */
const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Disconnect", x: 18, y: 96, w: 604, h: 92, nodes: ["DL1", "DL2", "DT1", "DT2"] },
  { name: "Contactor", x: 18, y: 214, w: 604, h: 66, nodes: ["CL1", "CL2", "CT1", "CT2"] },
  { name: "Compressor", x: 70, y: 300, w: 340, h: 112, nodes: ["COMPC", "COMPR", "COMPS"] },
  { name: "Condenser fan motor", x: 70, y: 430, w: 340, h: 108, nodes: ["FANCOM", "FANRUN", "FANSTART"] },
  { name: "Dual run capacitor", x: 430, y: 300, w: 160, h: 238, nodes: ["CAPH", "CAPF", "CAPC"] },
  { name: "Thermostat", x: 96, y: 690, w: 150, h: 120, nodes: ["STR", "STY", "STG", "STC"] },
  { name: "Float switch", x: 282, y: 728, w: 118, h: 56, nodes: ["FS1", "FS2"] },
  { name: "Pressure switches", x: 282, y: 806, w: 232, h: 56, nodes: ["LP1", "LP2", "HP1", "HP2"] },
  { name: "Contactor coil", x: 470, y: 870, w: 140, h: 70, nodes: ["CC1", "CC2"] },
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

  /** 240 V and 120 V are "hot", 24 V "low", a few volts "partial", nothing "dead": the same key as the furnace's. */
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
  /** A switch drawn horizontally from x to x+32: open lifts the blade. */
  const blade = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l28 -16` : `M${x} ${y}h32`);
  /** A switch drawn vertically from y to y+32. */
  const bladeV = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l16 26` : `M${x} ${y}v32`, styles.heavy);
  const coil = (x: number, y: number, count = 4, w = 12) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `q${w / 2} -17 ${w} 0`;
    shape(d);
  };
  const cap = (x: number, y: number) => {
    shape(`M${x} ${y - 13}v26`);
    shape(`M${x + 10} ${y - 13}q-6 13 0 26`);
  };
  const fuse = (x: number, y: number) => marks.push(<rect key={key()} x={x - 7} y={y} width={14} height={34} rx={4} className={styles.box} />);
  const motor = (x: number, y: number, words: string) => {
    marks.push(<circle key={key()} cx={x} cy={y} r={30} className={styles.box} />);
    text(x, y + 6, words, "note");
  };
  const box = (x: number, y: number, w: number, h: number, words: string) => {
    marks.push(<rect key={key()} x={x} y={y} width={w} height={h} rx={8} className={styles.box} />);
    text(x + w / 2, y - 8, words, "note");
  };

  // ------------------------------------------------------------ 240 V in: panel, breaker, disconnect
  text(L + 20, 28, "L1 from the panel", "note", "start");
  text(R - 20, 28, "L2 from the panel", "note", "end");
  path("P1", `M${L} 20V52`, true);
  path("P2", `M${R} 20V52`, true);
  bladeV(L, 52, !circuit.breaker);
  bladeV(R, 52, !circuit.breaker);
  text(320, 74, "2-pole breaker", "note");
  run("BK1", "DL1", L, 84, L, 118, true);
  run("BK2", "DL2", R, 84, R, 118, true);
  dot("DL1", L, 118);
  dot("DL2", R, 118);
  text(L + 18, 122, "Line", "pin", "start");
  text(R - 18, 122, "Line", "pin", "end");
  fuse(L, 126);
  fuse(R, 126);
  if (!circuit.fuse1) shape(`M${L - 7} 134l14 18`, styles.heavy);
  if (!circuit.fuse2) shape(`M${R - 7} 134l14 18`, styles.heavy);
  if (!circuit.disconnect) text(320, 150, "Pulled out", "pin");
  dot("DT1", L, 172);
  dot("DT2", R, 172);
  text(L + 18, 176, "Load", "pin", "start");
  text(R - 18, 176, "Load", "pin", "end");
  text(320, 112, "Disconnect with fuses", "name");

  // ------------------------------------------------------------ the contactor: L1 switched, L2 straight through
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

  // The T1 bus down the left, the L2 bus down the right.
  path("CT1", `M${L} 268V480`, true);
  path("CT2", `M${R} 268V340`, true);
  run("CT2", "CAPC", R, 340, 560, 340, true);

  // ------------------------------------------------------------ the compressor: C through the overload, R and S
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
  if (circuit.startWindingOpen) text(222, 412, "start winding open", "pin");
  if (circuit.compGrounded) text(222, 316, "shorted to the shell", "pin");

  // ------------------------------------------------------------ the condenser fan (PSC): common, run, start
  run("CT1", "FANCOM", L, 480, 110, 480);
  dot("FANCOM", 110, 480);
  text(110, 466, "Com", "pin");
  path("FANCOM", "M110 480H192");
  motor(222, 492, "FAN");
  path("FANRUN", "M252 470H300");
  dot("FANRUN", 300, 470);
  text(300, 456, "Run", "pin");
  run("FANRUN", "CAPC", 300, 470, 560, 470);
  path("FANSTART", "M252 516H300");
  dot("FANSTART", 300, 516);
  text(300, 538, "Start", "pin");
  run("FANSTART", "CAPF", 300, 516, 470, 516);

  // ------------------------------------------------------------ the dual run capacitor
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

  // ------------------------------------------------------------ ground
  dot("OCHASSIS", 120, 580);
  shape("M120 586v12M108 598h24M113 604h14M117 610h6");
  text(140, 584, "Cabinet ground", "note", "start");

  // ------------------------------------------------------------ 24 V: transformer, fuse, thermostat
  text(L + 20, 648, "24 V from the furnace", "note", "start");
  coil(L - 2, 668, 3, 14);
  dot("XFR", L, 680);
  text(L + 18, 684, "Transformer", "pin", "start");
  fuse(L, 690);
  if (!circuit.lowFuse) shape(`M${L - 7} 698l14 18`, styles.heavy);
  text(L + 18, 712, "3 A fuse", "pin", "start");
  dot("RBUS", L, 742);
  text(L + 18, 746, "R", "pin", "start");
  run("RBUS", "STR", L, 742, 120, 742);
  box(100, 706, 140, 96, "Thermostat");
  dot("STR", 120, 742);
  text(120, 764, "R", "pin");
  // R to Y and R to G inside the thermostat
  shape("M120 742h28");
  blade(150, 742, !circuit.statY);
  dot("STY", 220, 742);
  text(220, 728, "Y", "pin");
  shape("M134 742v34h14");
  blade(150, 776, !circuit.statG);
  dot("STG", 220, 776);
  text(220, 798, "G", "pin");
  dot("STC", 120, 790);
  text(134, 794, "C", "pin", "start");
  path("STC", "M120 790V960");

  // ------------------------------------------------------------ Y: furnace, float switch, condenser, pressure switches, coil
  run("STY", "FY", 220, 742, 300, 742);
  dot("FY", 300, 742);
  text(300, 728, "Y at furnace", "pin");
  path("FY", "M300 742V756");
  dot("FS1", 300, 756);
  blade(304, 756, !circuit.floatClosed);
  dot("FS2", 380, 756);
  text(340, 790, "Float switch", "pin");
  run("FS2", "OY", 380, 756, 380, 834);
  dot("OY", 300, 834);
  path("OY", "M380 834H300");
  text(300, 820, "Y at condenser", "pin");
  dot("LP1", 300, 834);
  run("OY", "LP1", 300, 834, 310, 834);
  blade(310, 834, !circuit.lpsClosed);
  dot("LP2", 380, 834);
  text(345, 856, "Low pressure", "pin");
  run("LP2", "HP1", 380, 834, 420, 834);
  dot("HP1", 420, 834);
  blade(424, 834, !circuit.hpsClosed);
  dot("HP2", 500, 834);
  text(462, 856, "High pressure", "pin");
  run("HP2", "CC1", 500, 834, 500, 904);
  dot("CC1", 500, 904);
  coil(506, 904, 4, 12);
  dot("CC2", 560, 904);
  text(530, 930, circuit.coilOpen ? "Contactor coil (open)" : "Contactor coil", "pin");
  run("CC2", "OC", 560, 904, 560, 960);
  dot("OC", 560, 960);
  text(574, 964, "C", "pin", "start");

  // ------------------------------------------------------------ G to the furnace's blower relay
  run("STG", "FG", 220, 776, 260, 776);
  path("FG", "M260 776V990");
  dot("FG", 260, 990);
  text(270, 1000, "G at furnace: blower relay", "pin", "start");

  // ------------------------------------------------------------ the C rail
  path("EARTH", "M120 960H600", true);
  dot("EARTH", 120, 960);
  text(130, 980, "C, bonded to the cabinets", "note", "start");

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

  // The newest readings, written where they were taken (the same tags as the furnace's schematic).
  const tags = notes.map((t) => {
    const a = where.get(t.at);
    const b = t.to ? where.get(t.to) : null;
    if (!a) return null;
    const near = b && Math.abs(a.y - b.y) < 30 && Math.abs(a.x - b.x) < 170;
    const w = t.words.length * 9.2 + 14;
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(AC_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(AC_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${AC_DIAGRAM_SIZE.width} ${AC_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training air conditioner. Every terminal on it can also be picked on the pictures.">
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

export const AcWiringDiagram = memo(Diagram);
