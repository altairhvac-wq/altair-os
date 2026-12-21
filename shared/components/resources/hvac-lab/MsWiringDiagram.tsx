"use client";

/**
 * The mini split's schematic, top to bottom the way the power goes: 230 V from the breaker through the disconnect to
 * the outdoor unit; the inverter board (its fuse, the rectifier and DC bus, the power module driving the compressor
 * and the fan, the reversing valve and LEV outputs, the outdoor thermistors); the outdoor terminal block and the
 * three-wire cable to the head (S1 and S2 carry its power, S3 the signal on top of S2); and the head's board (its
 * fuse, the DC fan motor's plug, the room and coil thermistors). Every dot is a node in ms/circuit.ts.
 */
import { memo, type ReactNode } from "react";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import type { MsState } from "@/shared/lib/hvac-lab/ms/unit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  /** The bench passes the mini split's whole state here (it has no separate circuit state). */
  readonly circuit: MsState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const MS_DIAGRAM_SIZE = { width: 640, height: 1240 } as const;
const L = 40;
const R = 600;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Disconnect", x: 18, y: 96, w: 604, h: 92, nodes: ["DL1", "DL2", "DT1", "DT2"] },
  { name: "Inverter board fuse", x: 18, y: 380, w: 60, h: 90, nodes: ["OFU1", "OFU2"] },
  { name: "DC bus", x: 200, y: 400, w: 70, h: 110, nodes: ["BUSP", "BUSN"] },
  { name: "Compressor", x: 400, y: 400, w: 200, h: 110, nodes: ["CU", "CV", "CW"] },
  { name: "Outdoor fan motor", x: 400, y: 520, w: 200, h: 100, nodes: ["FU", "FV", "FW"] },
  { name: "Reversing valve coil", x: 400, y: 626, w: 200, h: 40, nodes: ["RV1", "RV2"] },
  { name: "LEV coil", x: 400, y: 672, w: 200, h: 46, nodes: ["LVR", "LVA", "LVB"] },
  { name: "Outdoor thermistors", x: 70, y: 540, w: 150, h: 150, nodes: ["TA1", "TA2", "TD1", "TD2", "TF1", "TF2"] },
  { name: "Outdoor terminal block", x: 170, y: 760, w: 300, h: 40, nodes: ["OS1", "OS2", "OS3"] },
  { name: "Head terminal block", x: 170, y: 870, w: 300, h: 40, nodes: ["IS1", "IS2", "IS3"] },
  { name: "Indoor board fuse", x: 170, y: 920, w: 60, h: 80, nodes: ["IFU1", "IFU2"] },
  { name: "Indoor fan motor", x: 130, y: 1100, w: 180, h: 130, nodes: ["IFV", "IFS", "IFG"] },
  { name: "Room and coil thermistors", x: 340, y: 1040, w: 120, h: 90, nodes: ["TR1", "TR2", "TI1", "TI2"] },
];

function Diagram({ red, black, volts, circuit: s, glow = [], over, onOver, notes }: Props) {
  const kit = useKit();
  const parts = s.parts;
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
  const bladeV = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l16 26` : `M${x} ${y}v32`, styles.heavy);
  const coil = (x: number, y: number, count = 4, w = 12) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `q${w / 2} -17 ${w} 0`;
    shape(d);
  };
  const zigzag = (x: number, y: number, count = 4, w = 14) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `l${w / 4} -8l${w / 2} 16l${w / 4} -8`;
    shape(d);
  };
  const fuse = (x: number, y: number) => marks.push(<rect key={key()} x={x - 7} y={y} width={14} height={34} rx={4} className={styles.box} />);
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
  const open = (w: string) => parts.openWires.includes(w as never) || ctl.lifted.includes(w as never);

  // =============================================================== POWER, 230 V
  text(L + 20, 28, "L1 from the panel", "note", "start");
  text(R - 20, 28, "L2 from the panel", "note", "end");
  path("BK1", `M${L} 20V52`, true);
  path("BK2", `M${R} 20V52`, true);
  const breakerOn = ctl.breaker && !s.tripped && !parts.breakerTripped;
  bladeV(L, 52, !breakerOn);
  bladeV(R, 52, !breakerOn);
  text(320, 74, breakerOn ? "Breaker" : "Breaker (off or tripped)", "note");
  run("BK1", "DL1", L, 84, L, 118, true);
  run("BK2", "DL2", R, 84, R, 118, true);
  dot("DL1", L, 118);
  dot("DL2", R, 118);
  text(L + 18, 122, "Line", "pin", "start");
  text(R - 18, 122, "Line", "pin", "end");
  fuse(L, 126);
  fuse(R, 126);
  if (!ctl.disconnect || parts.disconnectOff) text(320, 150, "Pulled out", "pin");
  dot("DT1", L, 172);
  dot("DT2", R, 172);
  text(L + 18, 176, "Load", "pin", "start");
  text(R - 18, 176, "Load", "pin", "end");
  text(320, 112, "Disconnect with fuses", "name");
  // The whip to the outdoor unit's L1 and L2.
  run("DT1", "OL1", L, 172, L, 260, true);
  run("DT2", "OL2", R, 172, R, 260, true);
  if (open("whip1")) cut(L, 216);
  if (open("whip2")) cut(R, 216);
  dot("OL1", L, 260);
  dot("OL2", R, 260);
  text(L + 18, 264, "L1", "pin", "start");
  text(R - 18, 264, "L2", "pin", "end");
  text(320, 264, "Outdoor terminal block, power", "note");

  // =============================================================== THE INVERTER BOARD
  heading(320, "Outdoor unit: the inverter board");
  path("OL1", `M${L} 260V400`, true);
  path("OL2", `M${R} 260V760`, true);
  dot("OFU1", L, 400);
  fuse(L, 404);
  if (parts.inverterFuseBlown) shape(`M${L - 7} 412l14 18`, styles.heavy);
  dot("OFU2", L, 456);
  text(L + 14, 432, "fuse", "pin", "start");
  box(80, 360, 320, 360, "");
  path("OFU2", `M${L} 456H110`);
  // The rectifier, fed L1 through the fuse and L2 straight in.
  box(110, 430, 80, 56, "");
  text(150, 462, "rectifier", "pin");
  path("OL2", `M${R} 380H150V430`);
  dot("BUSP", 236, 420);
  dot("BUSN", 236, 494);
  path("BUSP", "M190 446H236V420");
  path("BUSN", "M190 474H236V494");
  shape("M222 452h28M222 462h28");
  text(258, 424, "+", "pin", "start");
  text(258, 498, "-", "pin", "start");
  text(236, 520, parts.inverterNoBus ? "DC bus (no output)" : "DC bus", "pin");
  // The power module: three phases to the compressor and to the outdoor fan.
  box(290, 400, 70, 220, "");
  text(325, 516, "power", "pin");
  text(325, 532, "module", "pin");
  path("BUSP", "M236 420H290");
  path("BUSN", "M236 494H290");
  const three = (names: readonly NodeId[], y0: number, x0: number) =>
    names.forEach((node, i) => {
      run(node, node, 360, y0 + i * 30, x0, y0 + i * 30);
      dot(node, x0, y0 + i * 30);
    });
  three(["CU", "CV", "CW"], 420, 430);
  three(["FU", "FV", "FW"], 540, 430);
  ["U", "V", "W"].forEach((w, i) => {
    text(444, 424 + i * 30, w, "pin", "start");
    text(444, 544 + i * 30, w, "pin", "start");
    shape(`M436 ${420 + i * 30}H${500}L520 ${450}`);
    shape(`M436 ${540 + i * 30}H${500}L520 ${570}`);
  });
  motor(550, 450, "COMP");
  motor(550, 570, "FAN");
  if (parts.compWindingOpen) shape("M496 412l12 16", styles.heavy);
  if (parts.compLocked) text(550, 496, "locked", "pin");
  if (parts.outdoorFanSeized) text(550, 616, "seized", "pin");
  // The reversing valve coil, 230 V from the board in heat; the LEV, 12 V DC common and stepped phases.
  dot("RV1", 430, 646);
  coil(436, 646, 4, 12);
  dot("RV2", 500, 646);
  path("RV2", `M500 646H${R}`);
  text(520, 640, parts.rvCoilOpen ? "valve coil (open)" : "reversing valve coil", "pin", "start");
  path("RV1", "M360 646H430");
  dot("LVR", 430, 698);
  dot("LVA", 490, 698);
  dot("LVB", 550, 698);
  path("LVR", "M360 698H430");
  text(430, 716, "red", "pin");
  text(490, 716, "A", "pin");
  text(550, 716, "B", "pin");
  coil(436, 698, 2, 22);
  coil(496, 698, 2, 22);
  text(490, 680, parts.levCoilOpen ? "LEV coil (open)" : "LEV coil, 12 V DC", "pin");
  // The outdoor thermistors on the board's 5 V.
  const therm = (a: NodeId, b: NodeId, y: number, words: string, bad: boolean) => {
    dot(a, 110, y);
    zigzag(118, y, 4, 16);
    dot(b, 190, y);
    path(a, `M110 ${y}H118`);
    path(b, `M182 ${y}H190`);
    text(150, y + 22, words, "pin");
    if (bad) cut(150, y);
  };
  therm("TA1", "TA2", 566, "ambient", parts.ambientTherm === "open");
  therm("TD1", "TD2", 618, "discharge", parts.dischargeTherm === "open");
  therm("TF1", "TF2", 670, parts.defrostReadsWarm ? "defrost (reads warm)" : "defrost", false);
  // The LED.
  marks.push(<circle key={key()} cx={250} cy={600} r={8} className={styles.box} />);
  text(250, 630, "LED", "pin");
  text(240, 382, "Inverter board", "name");

  // =============================================================== THE TERMINAL BLOCK AND THE CABLE
  heading(740, "Between the units: S1, S2, S3");
  path("OL1", `M${L} 456V780H200`);
  path("OL2", `M${R} 760V780H320`);
  dot("OS1", 200, 780);
  dot("OS2", 320, 780);
  dot("OS3", 440, 780);
  text(200, 806, "S1 (L1)", "pin");
  text(320, 806, "S2 (L2)", "pin");
  text(440, 806, "S3 (signal)", "pin");
  // The signal leaves the board on S3.
  path("OS3", "M325 600H380V770H440V780");
  if (ctl.bridgeS2S3) shape("M320 790q60 22 120 0", styles.heavy);
  // The cable, with the swap at the head when the install crossed S2 and S3.
  run("OS1", "IS1", 200, 780, 200, 890);
  if (parts.s23Swapped) {
    path("OS2", "M320 780V840L440 870V890");
    path("OS3", "M440 780V840L320 870V890");
    text(470, 860, "crossed at the head", "pin", "start");
  } else {
    run("OS2", "IS2", 320, 780, 320, 890);
    run("OS3", "IS3", 440, 780, 440, 890);
  }
  if (open("s1")) cut(200, 840);
  if (open("s2")) cut(320, 830);
  if (open("s3")) cut(440, 830);
  dot("IS1", 200, 890);
  dot("IS2", 320, 890);
  dot("IS3", 440, 890);
  text(484, 894, "Head terminal block", "note", "start");

  // =============================================================== THE HEAD
  heading(930, "Indoor head: the control board");
  path("IS1", "M200 890V940");
  dot("IFU1", 200, 940);
  fuse(200, 944);
  if (parts.indoorFuseBlown) shape("M193 952l14 18", styles.heavy);
  dot("IFU2", 200, 996);
  text(216, 972, "fuse", "pin", "start");
  box(120, 1012, 400, 200, "");
  text(320, 1006, parts.indoorBoardDead ? "Indoor control board (failed)" : "Indoor control board", "note");
  path("IFU2", "M200 996V1012");
  path("IS2", "M320 890V1012");
  path("IS3", "M440 890V1012");
  // The DC fan motor's plug: 300 V supply, the speed signal, ground.
  dot("IFV", 160, 1130);
  dot("IFS", 220, 1130);
  dot("IFG", 280, 1130);
  text(160, 1112, "300 V", "pin");
  text(220, 1112, "speed", "pin");
  text(280, 1112, "gnd", "pin");
  shape("M160 1136V1170L200 1186M220 1136V1166M280 1136V1170L240 1186");
  motor(220, 1196, "FAN");
  if (parts.indoorFanDead) text(290, 1220, "motor failed", "pin", "start");
  // The room and coil thermistors.
  const thermIn = (a: NodeId, b: NodeId, y: number, words: string, f: string) => {
    dot(a, 360, y);
    zigzag(368, y, 4, 14);
    dot(b, 430, y);
    path(a, `M360 ${y}H368`);
    path(b, `M424 ${y}H430`);
    text(396, y + 22, words, "pin");
    if (f === "open") cut(396, y);
    if (f === "short") shape(`M362 ${y + 10}H428`, styles.heavy);
  };
  thermIn("TR1", "TR2", 1060, "room", parts.roomTherm);
  thermIn("TI1", "TI2", 1112, "coil", parts.coilTherm);
  marks.push(<circle key={key()} cx={486} cy={1060} r={8} className={styles.box} />);
  text(486, 1088, "lamp", "pin");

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(MS_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(MS_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${MS_DIAGRAM_SIZE.width} ${MS_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training mini split, outdoor unit and head. Every terminal on it can also be picked on the pictures.">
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

export const MsWiringDiagram = memo(Diagram);
