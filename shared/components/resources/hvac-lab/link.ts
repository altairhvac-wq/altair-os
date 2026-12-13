import { type NodeId, WIRES } from "@/shared/lib/hvac-lab/circuit";
import { type Point, POINTS, type Spot, type ViewId } from "@/shared/lib/hvac-lab/points";
import type { MeterMode } from "./useBench";

/**
 * The one idea behind the bench: the furnace and the schematic are the same
 * thing drawn twice. Whatever the mouse is on in one lights up in the other.
 */
export type Over = {
  /** Which side the mouse is on. */
  readonly from: "unit" | "paper";
  /** The terminal, or every terminal of the part. */
  readonly nodes: readonly NodeId[];
  readonly exact: boolean;
  readonly name: string;
  /** The place on the furnace, when there is one. */
  readonly point: Point | null;
};

const KIND: Record<MeterMode, Spot["kind"]> = { volts: "terminal", ohms: "terminal", microamps: "flame", amps: "clamp", pressure: "port", temperature: "probe", look: "look" };
/** The places the tool in your hand can go. */
export const fits = (p: Point, mode: MeterMode) => p.spot.kind === KIND[mode];

/** Where a terminal is on the furnace: on the picture that is open, or else the one that shows it best. */
export function pointOf(node: NodeId, view?: ViewId): Point | null {
  const all = POINTS.filter((p) => p.spot.kind === "terminal" && p.spot.node === node);
  return all.find((p) => p.view === view) ?? all[0] ?? null;
}

export const nodeOf = (p: Point | null): NodeId | null => (p?.spot.kind === "terminal" ? p.spot.node : null);

/** The schematic terminal nearest to something that isn't one: the hose belongs to the pressure switch. */
export function nodesNear(p: Point): readonly NodeId[] {
  switch (p.spot.kind) {
    case "terminal":
      return [p.spot.node];
    case "flame":
      return ["FSR"];
    case "clamp":
      return [...WIRES[p.spot.wire].ends];
    case "port":
      return { gasIn: ["GVH", "GVC"], gasOut: ["GVH", "GVC"], inducerPort: ["IM1", "IM2"], switchHose: ["PSC", "PSNO"], vent: ["IM1", "IM2"], returnStatic: ["BM1", "BM2"], supplyStatic: ["BM1", "BM2"] }[p.spot.port] as NodeId[];
    case "probe":
      return ["BM1", "BM2"];
    case "look":
      return (
        {
          hose: ["PSC", "PSNO"], port: ["IM1", "IM2"], filter: ["BM1", "BM2"], gasCock: ["GVH", "GVC"], valveSwitch: ["GVH", "GVC"], igniter: ["IG1", "IG2"], flameRod: ["FSR"],
          rollout: ["RO1A", "RO1B", "RO2A", "RO2B"], fuse: ["PIN3", "PIN6"], flueCap: ["IM1", "IM2"], inducerWheel: ["IM1", "IM2"], thermostatWires: ["STR", "STW"], groundWire: ["CHASSIS"],
        } as Record<string, NodeId[]>
      )[p.spot.item];
  }
}

/** The terminals at the other end of every wire on this one. */
export function farEnds(node: NodeId): readonly { readonly node: NodeId; readonly colour: string }[] {
  return Object.values(WIRES).flatMap((w) => (w.ends[0] === node ? [{ node: w.ends[1], colour: w.colour }] : w.ends[1] === node ? [{ node: w.ends[0], colour: w.colour }] : []));
}

const full = (p: Point) => (p.group === p.label ? p.label : `${p.group}, ${p.label}`);
export const nameOf = (node: NodeId, view?: ViewId) => {
  const p = pointOf(node, view);
  return p ? full(p) : node;
};

/** "Yellow wire to 12-pin plug, J1, 5": what a tech finds by following it with a finger. */
export function wireWords(node: NodeId): string {
  return farEnds(node)
    .filter((e) => pointOf(e.node))
    .map((e) => `${e.colour[0].toUpperCase()}${e.colour.slice(1)} wire to ${nameOf(e.node)}`)
    .join(". ");
}

// ------------------------------------------------------------------ the screen

const middle = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** The nearest place under the mouse, among the marks really on the screen. */
export function nearest(root: ParentNode, selector: string, x: number, y: number, within: number, inside?: DOMRect): { readonly el: HTMLElement; readonly x: number; readonly y: number; readonly d: number } | null {
  let best: { el: HTMLElement; x: number; y: number; d: number } | null = null;
  for (const el of root.querySelectorAll<HTMLElement>(selector)) {
    const m = middle(el);
    if (inside && (m.x < inside.left || m.x > inside.right || m.y < inside.top || m.y > inside.bottom)) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d <= within && (!best || d < best.d)) best = { el, ...m, d };
  }
  return best;
}
