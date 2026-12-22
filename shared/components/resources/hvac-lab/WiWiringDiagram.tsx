"use client";

/**
 * The walk-in's schematic, as a ladder between line 1 and line 2 (208 V single phase): the breaker and the unit's
 * terminal block; the controller's three relay outputs (the compressor contactor's coil through the high pressure
 * switch, the evaporator fan, the defrost contactor's coil); the compressor circuit (the contactor's two poles, the
 * overload on the common, the compressor with its run and start capacitors, the condenser fan across the contactor's
 * load side); the defrost heaters through their limit; the always-on drain and door heaters; and the two probes. Every
 * dot is a node in wi/circuit.ts.
 *
 * Like every unit's, it never names the broken part: switches show their normal position (the breaker follows its
 * control; the controller's relays and the contactors follow what the controller is doing), parts show their ratings,
 * and only wires the tech lifted are drawn cut.
 */
import { memo, type ReactNode } from "react";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import type { WiState } from "@/shared/lib/hvac-lab/wi/unit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  /** The bench passes the walk-in's whole state here (it has no separate circuit state). */
  readonly circuit: WiState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const WI_DIAGRAM_SIZE = { width: 640, height: 1180 } as const;
const L = 40;
const R = 600;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Walk-in breaker", x: 18, y: 40, w: 604, h: 90, nodes: ["PL1", "PL2", "BL1", "BL2"] },
  { name: "Unit terminal block", x: 18, y: 140, w: 604, h: 40, nodes: ["TB1", "TB2", "G"] },
  { name: "Compressor contactor coil", x: 100, y: 200, w: 520, h: 50, nodes: ["K1", "HP1", "HP2", "CCA", "CCB"] },
  { name: "Evaporator fan", x: 100, y: 262, w: 520, h: 50, nodes: ["K3", "EF1", "EF2"] },
  { name: "Defrost contactor coil", x: 100, y: 324, w: 520, h: 50, nodes: ["K2", "DCA", "DCB"] },
  { name: "Compressor", x: 18, y: 410, w: 604, h: 220, nodes: ["CT1", "CT2", "OL1", "OL2", "CMC", "CMR", "CMS", "RCA", "RCB", "SCA", "SCB"] },
  { name: "Condenser fan", x: 18, y: 640, w: 604, h: 60, nodes: ["CF1", "CF2"] },
  { name: "Defrost heaters", x: 18, y: 720, w: 604, h: 200, nodes: ["DH", "HL1", "HL2", "HB", "H1A", "DN"] },
  { name: "Drain line heater", x: 18, y: 930, w: 604, h: 44, nodes: ["DR1", "DR2"] },
  { name: "Door frame heater", x: 18, y: 980, w: 604, h: 44, nodes: ["DF1", "DF2"] },
  { name: "Probes", x: 18, y: 1046, w: 604, h: 120, nodes: ["S1", "PB1", "S2", "GN"] },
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
  /** A switch along a rung: drawn open or closed. */
  const blade = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l28 -16` : `M${x} ${y}h32`);
  /** A normally closed switch (a safety): a closed blade with the bar under it. */
  const nc = (x: number, y: number) => { shape(`M${x} ${y}h32`); shape(`M${x + 16} ${y}v10`); };
  const coil = (x: number, y: number, count = 4, w = 12) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `q${w / 2} -17 ${w} 0`;
    shape(d);
  };
  const resistor = (x: number, y: number, w = 60) => {
    let d = `M${x} ${y}`;
    const k = 6;
    for (let i = 0; i < k; i += 1) d += `l${w / k / 2} ${i % 2 ? 9 : -9}l${w / k / 2} ${i % 2 ? -9 : 9}`;
    shape(d);
  };
  const cap = (x: number, y: number) => { shape(`M${x} ${y - 12}v24`); shape(`M${x + 10} ${y - 12}v24`); };
  const motor = (x: number, y: number, words: string, r = 28) => {
    marks.push(<circle key={key()} cx={x} cy={y} r={r} className={styles.box} />);
    text(x, y + 5, words, "note");
  };
  const heading = (y: number, words: string) => {
    marks.push(<path key={key()} d={`M18 ${y + 8}H622`} className={styles.part} opacity={0.25} />);
    text(L, y, words, "name", "start");
  };
  const cut = (x: number, y: number) => shape(`M${x - 9} ${y - 7}l18 14`, styles.heavy);
  const open = (w: string) => ctl.lifted.includes(w as never);
  const breakerOn = ctl.breaker;

  // =============================================================== the supply
  text(L, 28, "L1", "pin", "start");
  text(R, 28, "L2", "pin", "end");
  heading(30, "208 V from the kitchen panel");
  dot("PL1", L, 62);
  dot("PL2", R, 62);
  path("PL1", `M${L} 40V62`);
  path("PL2", `M${R} 40V62`);
  // The two-pole breaker: both blades follow its handle.
  shape(breakerOn ? `M${L} 66v34` : `M${L} 66l16 28`, styles.heavy);
  shape(breakerOn ? `M${R} 66v34` : `M${R} 66l-16 28`, styles.heavy);
  shape(`M${L} 84H${R}`, styles.heavy);
  text(320, 78, "walk-in breaker, 2-pole", "note");
  dot("BL1", L, 108);
  dot("BL2", R, 108);
  path("BL1", `M${L} 108V156`);
  path("BL2", `M${R} 108V156`);
  dot("TB1", L, 156);
  dot("TB2", R, 156);
  text(L + 14, 160, "L1", "pin", "start");
  text(R - 14, 160, "L2", "pin", "end");
  dot("G", 320, 166);
  text(320, 152, "ground", "pin");
  // The rails down the sides.
  path("TB1", `M${L} 156V1010`);
  path("TB2", `M${R} 156V1010`);

  // =============================================================== the controller's outputs
  heading(190, "Controller outputs");
  // Compressor: relay -> high pressure switch -> contactor coil.
  path("TB1", `M${L} 226H90`);
  blade(90, 226, !s.compOut);
  text(106, 246, "COMP", "pin");
  dot("K1", 140, 226);
  path("K1", "M140 226H200");
  dot("HP1", 200, 226);
  nc(204, 226);
  dot("HP2", 240, 226);
  text(220, 212, "high pressure switch", "pin");
  path("HP2", "M240 226H360");
  dot("CCA", 360, 226);
  coil(366, 226, 4, 12);
  dot("CCB", 430, 226);
  text(398, 248, "contactor coil, 208 V", "pin");
  path("CCB", `M430 226H${R}`);
  // Evaporator fan.
  path("TB1", `M${L} 288H90`);
  blade(90, 288, !s.fanOut);
  text(106, 308, "FAN", "pin");
  dot("K3", 140, 288);
  path("K3", "M140 288H260");
  if (open("fanLead")) cut(200, 288);
  dot("EF1", 260, 288);
  path("EF1", "M260 288H330");
  motor(360, 288, "EVAP", 24);
  path("EF2", "M384 288H460");
  dot("EF2", 460, 288);
  path("EF2", `M460 288H${R}`);
  // Defrost: relay -> defrost contactor coil.
  path("TB1", `M${L} 350H90`);
  blade(90, 350, !s.defrostOut);
  text(106, 370, "DEF", "pin");
  dot("K2", 140, 350);
  path("K2", "M140 350H360");
  dot("DCA", 360, 350);
  coil(366, 350, 4, 12);
  dot("DCB", 430, 350);
  text(398, 372, "defrost contactor coil, 208 V", "pin");
  path("DCB", `M430 350H${R}`);

  // =============================================================== the compressor and condenser fan
  heading(400, "Compressor and condenser fan");
  // The contactor's two poles follow its coil.
  path("TB1", `M${L} 440H80`);
  blade(80, 440, !s.compClosed);
  dot("CT1", 130, 440);
  text(130, 424, "T1", "pin");
  path("TB2", `M${R} 440H560`);
  shape(s.compClosed ? "M528 440h32" : "M560 440l-28 -16");
  dot("CT2", 510, 440);
  text(510, 424, "T2", "pin");
  // The overload on the common lead.
  path("CT1", "M130 440V480H170");
  dot("OL1", 170, 480);
  nc(174, 480);
  dot("OL2", 210, 480);
  text(190, 466, "overload", "pin");
  path("OL2", "M210 480H260V520");
  dot("CMC", 260, 520);
  text(246, 524, "C", "pin", "end");
  motor(320, 545, "COMP", 34);
  dot("CMR", 380, 520);
  text(394, 524, "R", "pin", "start");
  path("CT2", "M510 440V520H380");
  dot("CMS", 320, 590);
  text(320, 610, "S", "pin");
  // The run capacitor, run to start; the start capacitor across it through the start relay.
  path("CMR", "M380 520V560H430");
  dot("RCA", 430, 560);
  cap(440, 560);
  dot("RCB", 470, 560);
  text(450, 584, "run cap 45 + 5 µF", "pin");
  path("RCB", "M470 560H490V600H320V590");
  path("CMR", "M380 520H540V600");
  dot("SCA", 540, 600);
  cap(550, 600);
  dot("SCB", 580, 620);
  path("SCB", "M560 600H580V620");
  path("SCB", "M580 620H320V590");
  text(520, 622, "start cap 88-106 µF", "pin", "end");
  // The condenser fan across the contactor's load side.
  path("CT1", "M130 440V670H200");
  if (open("condFanLead")) cut(165, 670);
  dot("CF1", 200, 670);
  path("CF1", "M200 670H290");
  motor(320, 670, "COND", 24);
  path("CF2", "M344 670H440");
  dot("CF2", 440, 670);
  path("CF2", "M440 670H510V440");

  // =============================================================== defrost heaters
  heading(712, "Defrost heaters (each 400 W)");
  path("TB1", `M${L} 750H80`);
  blade(80, 750, !s.defrostOut);
  dot("DH", 130, 750);
  path("DH", "M130 750H170");
  dot("HL1", 170, 750);
  nc(174, 750);
  dot("HL2", 210, 750);
  text(190, 736, "heater limit", "pin");
  path("HL2", "M210 750H250");
  dot("HB", 250, 750);
  path("HB", "M250 750V880");
  // Heater 1 on its own lead, heaters 2 and 3 straight off the bus.
  path("HB", "M250 790H290");
  if (open("heater1Lead")) cut(270, 790);
  dot("H1A", 300, 790);
  resistor(310, 790);
  path("DN", "M370 790H460");
  text(340, 812, "heater 1", "pin");
  path("HB", "M250 835H310");
  resistor(310, 835);
  path("DN", "M370 835H460");
  text(340, 857, "heater 2", "pin");
  path("HB", "M250 880H310");
  resistor(310, 880);
  path("DN", "M370 880H460");
  text(340, 902, "heater 3", "pin");
  path("DN", "M460 790V880");
  dot("DN", 460, 835);
  path("DN", "M460 750H520");
  shape(s.defrostOut ? "M528 750h32" : "M560 750l-28 -16");
  path("TB2", `M${R} 750H560`);

  // =============================================================== always on
  path("TB1", `M${L} 952H200`);
  dot("DR1", 200, 952);
  resistor(230, 952, 80);
  dot("DR2", 340, 952);
  path("DR2", `M340 952H${R}`);
  text(270, 974, "drain line heater, 60 W", "pin");
  path("TB1", `M${L} 1002H200`);
  dot("DF1", 200, 1002);
  resistor(230, 1002, 80);
  dot("DF2", 340, 1002);
  path("DF2", `M340 1002H${R}`);
  text(270, 1024, "door frame heater, 50 W", "pin");

  // =============================================================== probes
  heading(1046, "Probes (10 k thermistors at 77 °F)");
  dot("S1", 120, 1090);
  text(106, 1094, "S1", "pin", "end");
  path("S1", "M120 1090H230");
  if (open("probeLead")) cut(175, 1090);
  dot("PB1", 230, 1090);
  marks.push(<rect key={key()} x={260} y={1080} width={60} height={20} rx={4} className={styles.box} />);
  shape("M262 1102l56 -24");
  path("PB1", "M230 1090H260");
  path("GN", "M320 1090H440");
  text(290, 1070, "box probe", "pin");
  dot("S2", 120, 1140);
  text(106, 1144, "S2", "pin", "end");
  path("S2", "M120 1140H260");
  marks.push(<rect key={key()} x={260} y={1130} width={60} height={20} rx={4} className={styles.box} />);
  shape("M262 1152l56 -24");
  path("GN", "M320 1140H440V1090");
  text(290, 1172, "defrost probe (on the coil)", "pin");
  dot("GN", 440, 1115);
  text(454, 1119, "probe common", "pin", "start");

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(WI_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(WI_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${WI_DIAGRAM_SIZE.width} ${WI_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training walk-in. Every terminal on it can also be picked on the pictures.">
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

export const WiWiringDiagram = memo(Diagram);
