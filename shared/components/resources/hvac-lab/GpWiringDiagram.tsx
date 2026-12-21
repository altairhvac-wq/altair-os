"use client";

/**
 * The gas pack's schematic, the way its power goes: 240 V from the breaker through the disconnect to the contactor,
 * the compressor and condenser fan with their dual capacitor; the transformer, the inducer and the blower on the
 * board's relays; and 24 V: the board's fuse, the thermostat, the limit string (rollout and limit), the pressure switch,
 * the two-stage gas valve, and the loss-of-charge and high pressure switches to the contactor's coil. Every dot is a
 * node in gp/circuit.ts.
 *
 * (Was: the mini split's schematic, top to bottom the way the power goes: 230 V from the breaker through the disconnect to
 * the outdoor unit; the inverter board (its fuse, the rectifier and DC bus, the power module driving the compressor
 * and the fan, the reversing valve and LEV outputs, the outdoor thermistors); the outdoor terminal block and the
 * three-wire cable to the head (S1 and S2 carry its power, S3 the signal on top of S2); and the head's board (its
 * fuse, the DC fan motor's plug, the room and coil thermistors). Every dot is a node in ms/circuit.ts.
 */
import { memo, type ReactNode } from "react";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";
import type { GpState } from "@/shared/lib/hvac-lab/gp/unit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { farEnds, nameOf, type Over, pointOf } from "./link";
import type { Note } from "./WiringDiagram";

type Props = {
  readonly red: NodeId | null;
  readonly black: NodeId | null;
  readonly volts: Readonly<Record<NodeId, number>> | null;
  /** The bench passes the mini split's whole state here (it has no separate circuit state). */
  readonly circuit: GpState;
  readonly glow?: readonly NodeId[];
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly notes: readonly Note[];
};

export const GP_DIAGRAM_SIZE = { width: 640, height: 1180 } as const;
const L = 40;
const R = 600;

const PARTS: readonly { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly nodes: readonly NodeId[] }[] = [
  { name: "Disconnect", x: 18, y: 96, w: 604, h: 92, nodes: ["DL1", "DL2", "DT1", "DT2"] },
  { name: "Contactor", x: 18, y: 214, w: 604, h: 66, nodes: ["CL1", "CL2", "CT1", "CT2"] },
  { name: "Compressor", x: 70, y: 300, w: 300, h: 100, nodes: ["COMPC", "COMPR", "COMPS"] },
  { name: "Condenser fan", x: 70, y: 410, w: 300, h: 90, nodes: ["FANC", "FANR"] },
  { name: "Dual run capacitor", x: 400, y: 300, w: 200, h: 200, nodes: ["CAPH", "CAPF", "CAPC"] },
  { name: "Transformer", x: 200, y: 530, w: 240, h: 60, nodes: ["XP1", "XP2"] },
  { name: "Inducer and its relay", x: 50, y: 600, w: 560, h: 46, nodes: ["IND1", "IND2"] },
  { name: "Blower and its relay", x: 50, y: 650, w: 560, h: 46, nodes: ["BLW1", "BLW2"] },
  { name: "Thermostat", x: 156, y: 760, w: 150, h: 170, nodes: ["STR", "STY", "STW", "STG", "STC"] },
  { name: "Board strip", x: 344, y: 760, w: 70, h: 190, nodes: ["BR", "BY", "BW", "BG", "BC"] },
  { name: "Rollout and limit", x: 60, y: 980, w: 300, h: 40, nodes: ["RO1", "RO2", "LM1", "LM2"] },
  { name: "Pressure switch", x: 440, y: 980, w: 140, h: 40, nodes: ["PS1", "PS2"] },
  { name: "Gas valve", x: 60, y: 1030, w: 300, h: 70, nodes: ["GVM", "GVH", "GVC"] },
  { name: "Cooling safeties and contactor coil", x: 60, y: 1110, w: 520, h: 50, nodes: ["LP1", "LP2", "HP1", "HP2", "CC1", "CC2"] },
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
  const blade = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l28 -16` : `M${x} ${y}h32`);
  const cap = (x: number, y: number) => {
    shape(`M${x} ${y - 13}v26`);
    shape(`M${x + 10} ${y - 13}q-6 13 0 26`);
  };
  const bladeV = (x: number, y: number, open: boolean) => shape(open ? `M${x} ${y}l16 26` : `M${x} ${y}v32`, styles.heavy);
  const coil = (x: number, y: number, count = 4, w = 12) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < count; i += 1) d += `q${w / 2} -17 ${w} 0`;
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

  // =============================================================== 240 V
  text(L + 20, 28, "L1 from the panel", "note", "start");
  text(R - 20, 28, "L2 from the panel", "note", "end");
  path("BK1", `M${L} 20V52`, true);
  path("BK2", `M${R} 20V52`, true);
  const breakerOn = ctl.breaker && !s.tripped && !parts.breakerTripped;
  bladeV(L, 52, !breakerOn);
  bladeV(R, 52, !breakerOn);
  text(L + 26, 74, breakerOn ? "Breaker" : "Breaker (off or tripped)", "note", "start");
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
  run("DT1", "CL1", L, 172, L, 228, true);
  run("DT2", "CL2", R, 172, R, 228, true);
  if (open("whip1")) cut(L, 200);
  if (open("whip2")) cut(R, 200);
  dot("CL1", L, 228);
  dot("CL2", R, 228);
  bladeV(L, 232, !s.contactClosed);
  if (parts.contactsPitted) text(L + 24, 252, "contacts burned", "pin", "start");
  path("CL2", `M${R} 228V266`, true);
  dot("CT1", L, 268);
  dot("CT2", R, 268);
  text(L + 18, 236, "L1", "pin", "start");
  text(L + 18, 272, "T1", "pin", "start");
  text(R - 18, 272, "T2", "pin", "end");
  text(320, 236, "Contactor", "name");
  path("CT1", `M${L} 268V460`, true);
  path("CT2", `M${R} 268V320`, true);
  run("CT2", "CAPC", R, 320, 560, 320, true);
  // The compressor: C from T1, R from T2, S through the capacitor's HERM side.
  run("CT1", "COMPC", L, 340, 100, 340);
  dot("COMPC", 100, 340);
  text(100, 326, "C", "pin");
  path("COMPC", "M100 340H170");
  motor(200, 360, "COMP");
  if (parts.compLocked) text(200, 402, "locked", "pin");
  path("COMPR", "M230 340H300");
  dot("COMPR", 300, 340);
  text(300, 326, "R", "pin");
  run("COMPR", "CAPC", 300, 340, 560, 340);
  path("COMPS", "M230 384H300");
  dot("COMPS", 300, 384);
  text(300, 406, "S", "pin");
  run("COMPS", "CAPH", 300, 384, 470, 384);
  // The condenser fan: common from T1, run from T2, start through FAN.
  run("CT1", "FANC", L, 460, 100, 460);
  dot("FANC", 100, 460);
  text(100, 446, "Com", "pin");
  path("FANC", "M100 460H170");
  motor(200, 460, "FAN");
  if (parts.condFanDead) text(200, 500, "winding open", "pin");
  path("FANR", "M230 450H300");
  dot("FANR", 300, 450);
  text(300, 436, "Run", "pin");
  run("FANR", "CAPC", 300, 450, 560, 450);
  dot("CAPH", 470, 384);
  text(470, 406, "HERM", "pin");
  cap(498, 384);
  path("CAPC", "M510 384H560");
  dot("CAPF", 470, 480);
  text(470, 502, "FAN", "pin");
  cap(498, 480);
  path("CAPC", "M510 480H560");
  path("CAPC", "M560 320V480");
  dot("CAPC", 560, 320);
  text(574, 340, "C", "pin", "start");
  text(510, 300, `${parts.hermUf} + 5 µF`, "note");
  path("FANR", "M300 470H330V480H470");
  // The transformer and the board's relays, across L1 and L2.
  heading(520, "On the board: transformer, inducer, blower");
  path("CL1", `M${L} 228V560`);
  path("CL2", `M${R} 266V680`);
  path("XP1", `M${L} 560H290`);
  dot("XP1", 290, 560);
  coil(296, 560, 3, 16);
  dot("XP2", 350, 560);
  path("XP2", `M350 560H${R}`);
  text(320, 586, parts.transformerOpen ? "transformer (open)" : "transformer primary", "pin");
  path("CL1", `M${L} 560V676`);
  const relay = (y: number, a: NodeId, b: NodeId, on: boolean, words: string, dead: boolean) => {
    path(a === "IND1" ? "IND1" : "BLW1", `M${L} ${y}H70`);
    blade(70, y, !on);
    dot(a, 110, y);
    path(a, `M110 ${y}H260`);
    motor(290, y, words);
    if (dead) text(290, y + 42, "winding open", "pin");
    path(b, `M320 ${y}H${R}`);
    dot(b, 420, y);
  };
  relay(620, "IND1", "IND2", s.inducerOn && !parts.inducerRelayFailed, "IND", parts.inducerDead);
  relay(676, "BLW1", "BLW2", s.blowerOut !== "off", "BLW", parts.blowerDead);

  // =============================================================== 24 V
  heading(736, "24 V: thermostat, board, safeties");
  coil(L - 2, 754, 3, 14);
  dot("XR", L, 766);
  text(L + 18, 770, "R", "pin", "start");
  path("XR", `M${L} 766V780`);
  dot("FU1", L, 780);
  fuse(L, 784);
  if (parts.fuseBlown || s.fuseBlown) shape(`M${L - 7} 792l14 18`, styles.heavy);
  dot("FU2", L, 824);
  text(L + 18, 808, "3 A", "pin", "start");
  run("FU2", "BR", L, 824, 380, 780);
  box(160, 764, 140, 160, "Thermostat");
  dot("STR", 180, 790);
  run("BR", "STR", 380, 780, 180, 790);
  shape("M180 790h20M194 790v96");
  blade(210, 790, !(ctl.call && ctl.mode === "cool"));
  blade(210, 826, !(ctl.call && ctl.mode === "heat"));
  blade(210, 862, !((ctl.call && ctl.mode === "cool") || ctl.fanOn));
  shape("M194 826h14M194 862h14");
  dot("STY", 280, 790);
  dot("STW", 280, 826);
  dot("STG", 280, 862);
  text(290, 780, "Y", "pin", "start");
  text(290, 816, "W", "pin", "start");
  text(290, 852, "G", "pin", "start");
  dot("STC", 180, 908);
  text(194, 912, "C", "pin", "start");
  run("STY", "BY", 280, 790, 380, 820);
  run("STW", "BW", 280, 826, 380, 856);
  run("STG", "BG", 280, 862, 380, 892);
  run("STC", "BC", 180, 908, 380, 930);
  dot("BR", 380, 780);
  dot("BY", 380, 820);
  dot("BW", 380, 856);
  dot("BG", 380, 892);
  dot("BC", 380, 930);
  for (const [w, y] of [["statY", 805], ["statW", 841], ["statG", 877]] as const) if (open(w)) cut(330, y);
  if (open("statR")) cut(300, 785);
  text(400, 784, "R", "pin", "start");
  text(400, 824, "Y: cooling call", "pin", "start");
  text(400, 860, "W: heat call", "pin", "start");
  text(400, 896, "G: fan", "pin", "start");
  text(400, 934, "C, bonded to the cabinet", "pin", "start");
  dot("XC", L, 930);
  path("XC", `M${L} 930H380`);
  if (parts.rGrounded) text(190, 950, "cable rubbed through: R to ground", "pin", "start");
  // The limit string, from the board and back.
  dot("RO1", 80, 1000);
  blade(84, 1000, parts.rolloutTripped);
  dot("RO2", 120, 1000);
  text(100, 1024, "rollout", "pin");
  run("RO2", "LM1", 120, 1000, 200, 1000);
  dot("LM1", 200, 1000);
  blade(204, 1000, parts.primaryLimitFailed || s.limitOpen);
  dot("LM2", 240, 1000);
  text(220, 1024, "limit", "pin");
  path("LM2", "M240 1000H300");
  text(306, 1004, "to the board", "pin", "start");
  dot("PS1", 470, 1000);
  blade(474, 1000, !(parts.pressureSwitchStuckClosed || s.psClosed));
  dot("PS2", 510, 1000);
  text(490, 1024, "pressure switch", "pin");
  // The gas valve: M opens it, HI is high fire, C is common.
  dot("GVM", 80, 1056);
  dot("GVH", 80, 1086);
  coil(86, 1056, 4, 12);
  coil(86, 1086, 4, 12);
  dot("GVC", 200, 1072);
  path("GVC", "M134 1056H170V1086H134M170 1072H200");
  text(250, 1062, parts.valveCoilOpen ? "gas valve (coil open)" : "gas valve: M, HI, C", "pin", "start");
  // Cooling: the board's Y out through the loss-of-charge and high pressure switches to the contactor's coil.
  dot("LP1", 80, 1140);
  blade(84, 1140, s.lpsOpen);
  dot("LP2", 120, 1140);
  text(100, 1164, "loss of charge", "pin");
  run("LP2", "HP1", 120, 1140, 220, 1140);
  dot("HP1", 220, 1140);
  blade(224, 1140, s.hpsOpen);
  dot("HP2", 260, 1140);
  text(240, 1164, "high pressure", "pin");
  run("HP2", "CC1", 260, 1140, 360, 1140);
  dot("CC1", 360, 1140);
  coil(366, 1140, 4, 12);
  dot("CC2", 430, 1140);
  text(395, 1164, parts.contactorCoilOpen ? "contactor coil (open)" : "contactor coil", "pin");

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
    const x = near && b ? (a.x + b.x) / 2 : Math.max(w / 2 + 4, Math.min(GP_DIAGRAM_SIZE.width - w / 2 - 4, a.x + 8 - w / 2));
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
  const flag = spot && over ? { x: Math.max(over.name.length * 4.6 + 16, Math.min(GP_DIAGRAM_SIZE.width - over.name.length * 4.6 - 16, spot.x)), y: spot.y - 34, w: over.name.length * 9.2 + 22 } : null;

  return (
    <svg viewBox={`0 0 ${GP_DIAGRAM_SIZE.width} ${GP_DIAGRAM_SIZE.height}`} className={styles.diagram} role="img" aria-label="Wiring diagram of the training gas pack. Every terminal on it can also be picked on the pictures.">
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

export const GpWiringDiagram = memo(Diagram);
