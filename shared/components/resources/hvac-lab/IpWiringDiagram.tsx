"use client";

/**
 * The IntelliPak's humidity loops, drawn from Trane wiring diagram 12134373 (lines 541-600): 27 V AC into power supply
 * 6TA4 (J2), its +24 V DC out (J4) to the humidity LLID 6KF20, J5's 24 V out to each sensor's + on blue (508 to the
 * outdoor sensor through plug 6XP100 / 6XJ100, 510 to the return sensor), and each sensor's current back on black
 * (509, 511) to J4's 4-20 mA inputs. The outdoor sensor is drawn as its replacement, a Dwyer RHPX, wired the way its
 * guide's Figure 1 shows: VIN+ and OUT 1, with VIN- empty. Every dot is a node in ip/circuit.ts.
 *
 * Like the other units' schematics it never names the broken part: it shows the wiring as it should be. Only wires the
 * tech lifted show cut.
 */
import { memo, type ReactNode } from "react";
import type { IpState } from "@/shared/lib/hvac-lab/ip/unit";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  readonly circuit: IpState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const IP_DIAGRAM_SIZE = { width: 640, height: 860 } as const;
const GND_X = 620;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "6TA4 power supply", x: 110, y: 64, w: 200, h: 120, nodes: ["TA", "TB", "TG", "PS24", "PSG"] },
  { name: "6KF20 humidity LLID", x: 340, y: 230, w: 260, h: 180, nodes: ["J52", "J53", "J41", "JG", "J43"] },
  { name: "Plug 6XP100 / 6XJ100", x: 340, y: 500, w: 190, h: 76, nodes: ["PJ1", "PJ2", "PP1", "PP2"] },
  { name: "Outdoor humidity sensor 6BM1 (RHPX)", x: 300, y: 660, w: 250, h: 130, nodes: ["SVM", "SVP", "SO1"] },
  { name: "Return humidity sensor 6BM2", x: 30, y: 660, w: 220, h: 130, nodes: ["RP", "RM"] },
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
  const box = (x: number, y: number, w: number, h: number, words: string) => {
    marks.push(<rect key={key()} x={x} y={y} width={w} height={h} rx={8} className={styles.box} />);
    if (words) text(x + w / 2, y - 8, words, "note");
  };
  const resistor = (x: number, y: number, vertical = true) => shape(vertical ? `M${x} ${y}l6 4l-12 8l12 8l-12 8l6 4` : `M${x} ${y}l4 -6l8 12l8 -12l8 12l4 -6`);
  const cut = (x: number, y: number) => shape(`M${x - 9} ${y - 7}l18 14`, styles.heavy);
  const lifted = (w: string) => ctl.lifted.includes(w as never);

  // =============================================================== 27 V AC into 6TA4
  text(20, 30, "27 V AC from 1T2 (fused 1F17 / 1F18)", "name", "start");
  shape("M40 86q0 -14 12 -14M40 86q0 14 12 14M40 114q0 -14 12 -14M40 114q0 14 12 14M40 142q0 -14 12 -14M40 142q0 14 12 14");
  text(30, 172, "1T2", "pin", "start");
  path("TA", "M52 86H110");
  dot("TA", 110, 86);
  text(122, 90, "J2-1 A", "pin", "start");
  path("TB", "M52 142H110");
  dot("TB", 110, 142);
  text(122, 146, "J2-2 B", "pin", "start");
  dot("TG", 110, 170);
  text(122, 174, "J2-3 GND", "pin", "start");
  path("TG", `M110 170V200H${GND_X}`);
  box(110, 64, 200, 120, "6TA4  power supply #2");
  text(210, 120, "27 V AC to 24 V DC", "pin");
  // Its +24 V DC out on J4.
  dot("PS24", 310, 90);
  text(296, 94, "J4-1 +24", "pin", "end");
  dot("PSG", 310, 150);
  text(296, 154, "J4-2 GND", "pin", "end");
  path("PS24", "M310 90H360V240");
  path("PSG", `M310 150H${GND_X}V820`);
  text(GND_X - 6, 840, "DC common", "pin", "end");

  // =============================================================== 6KF20, the humidity LLID
  box(340, 230, 260, 180, "6KF20  LLID (HEX), humidity");
  // J5: three 24 V outputs fed from the bus through the board's protection.
  path("PS24", "M360 240V270H430");
  resistor(380, 270, false);
  resistor(430, 270, false);
  path("J52", "M380 270V410");
  path("J53", "M430 270V410");
  text(405, 300, "24VDC", "pin");
  dot("J52", 380, 410);
  dot("J53", 430, 410);
  text(380, 432, "J5-2", "pin");
  text(430, 432, "J5-3", "pin");
  // J4: two 4-20 mA inputs to GND through the input's resistance, GND between.
  path("J41", "M490 410V340");
  resistor(490, 300);
  path("JG", "M490 300V286H570V300");
  resistor(570, 300);
  path("J43", "M570 410V340");
  path("JG", `M530 410V286M570 286H${GND_X}`);
  text(530, 330, "4-20mA in", "pin");
  dot("J41", 490, 410);
  dot("JG", 530, 410);
  dot("J43", 570, 410);
  text(490, 432, "J4-1", "pin");
  text(530, 432, "J4-2", "pin");
  text(574, 432, "J4-3", "pin");

  // =============================================================== the outdoor loop, through the plug
  path("J52", "M380 410V510");
  if (lifted("w508a")) cut(380, 470);
  text(372, 476, "508A BU", "pin", "end");
  path("J41", "M490 410V450H520V510");
  if (lifted("w509a")) cut(520, 480);
  text(528, 484, "509A BK", "pin", "start");
  dot("PJ2", 380, 510);
  dot("PJ1", 520, 510);
  text(450, 522, "6XJ100 (unit)", "pin");
  shape("M370 528l10 10l10 -10M510 528l10 10l10 -10");
  text(450, 552, "6XP100 (sensor)", "pin");
  dot("PP2", 380, 566);
  dot("PP1", 520, 566);
  text(372, 520, "2", "pin", "end");
  text(372, 576, "2", "pin", "end");
  text(530, 520, "1", "pin", "start");
  text(530, 576, "1", "pin", "start");
  path("PP2", "M380 566V610H420V680");
  if (lifted("w508b")) cut(400, 610);
  text(372, 620, "508B BU", "pin", "end");
  path("PP1", "M520 566V620H500V680");
  if (lifted("w509b")) cut(510, 620);
  text(528, 624, "509B BK", "pin", "start");
  box(300, 680, 250, 110, "6BM1  outdoor RH (RHPX)");
  dot("SVM", 380, 680);
  dot("SVP", 420, 680);
  dot("SO1", 500, 680);
  text(380, 702, "1", "pin");
  text(420, 702, "2", "pin");
  text(500, 702, "3", "pin");
  text(380, 722, "VIN-", "pin");
  text(420, 740, "VIN+", "pin");
  text(500, 722, "OUT 1", "pin");
  text(425, 774, "4-20 mA: VIN+ to OUT 1", "pin");

  // =============================================================== the return loop
  path("J53", "M430 410V460H150V680");
  if (lifted("w510")) cut(200, 460);
  text(158, 476, "510 BU", "pin", "start");
  path("J43", "M570 410V440H600V480H210V680");
  if (lifted("w511")) cut(260, 480);
  text(218, 496, "511 BK", "pin", "start");
  box(30, 680, 220, 110, "6BM2  return RH");
  dot("RP", 150, 680);
  dot("RM", 210, 680);
  text(150, 702, "+", "pin");
  text(210, 702, "-", "pin");
  text(140, 760, "4-20 mA, 2-wire", "pin");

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(IP_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(IP_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${IP_DIAGRAM_SIZE.width} ${IP_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the IntelliPak's humidity sensors. Every terminal on it can also be picked on the pictures.">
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

export const IpWiringDiagram = memo(Diagram);
