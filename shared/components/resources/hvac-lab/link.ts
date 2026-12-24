import type { AnyKit, NodeId, Point, Spot } from "@/shared/lib/hvac-lab/kit";
import type { MeterMode } from "./useBench";

/**
 * The one idea behind the bench: the unit and the schematic are the same thing drawn twice. Whatever the mouse is on
 * in one lights up in the other. Every helper takes the unit's kit.
 */
export type Over = {
  /** Which side the mouse is on. */
  readonly from: "unit" | "paper";
  /** The terminal, or every terminal of the part. */
  readonly nodes: readonly NodeId[];
  readonly exact: boolean;
  readonly name: string;
  /** The place on the unit, when there is one. */
  readonly point: Point | null;
};

/** The kind of place the tool in hand goes. */
const spotFor = (kit: AnyKit, mode: MeterMode): Spot["kind"] | undefined => kit.tools.find((t: { mode: string }) => t.mode === mode)?.spot;
/** The places the tool in your hand can go. */
export const fits = (kit: AnyKit, p: Point, mode: MeterMode) => p.spot.kind === spotFor(kit, mode);

/** Where a terminal is on the unit: on the picture that is open, or else the one that shows it best. */
export function pointOf(kit: AnyKit, node: NodeId, view?: string): Point | null {
  const all = (kit.points as readonly Point[]).filter((p) => p.spot.kind === "terminal" && p.spot.node === node);
  return all.find((p) => p.view === view) ?? all[0] ?? null;
}

export const nodeOf = (p: Point | null): NodeId | null => (p?.spot.kind === "terminal" ? p.spot.node : null);

/** The schematic terminals nearest to something that isn't one: the hose belongs to the pressure switch. */
export const nodesNear = (kit: AnyKit, p: Point): readonly NodeId[] => kit.nearNodes(p.spot);

/** The terminals at the other end of every wire on this one. */
export function farEnds(kit: AnyKit, node: NodeId): readonly { readonly node: NodeId; readonly colour: string }[] {
  return (Object.values(kit.wires) as { ends: readonly [NodeId, NodeId]; colour: string }[]).flatMap((w) =>
    w.ends[0] === node ? [{ node: w.ends[1], colour: w.colour }] : w.ends[1] === node ? [{ node: w.ends[0], colour: w.colour }] : [],
  );
}

const full = (p: Point) => (p.group === p.label ? p.label : `${p.group}, ${p.label}`);
export const nameOf = (kit: AnyKit, node: NodeId, view?: string) => {
  const p = pointOf(kit, node, view);
  return p ? full(p) : node;
};

/** "Yellow wire to 12-pin plug, J1, 5": what a tech finds by following it with a finger. */
export function wireWords(kit: AnyKit, node: NodeId): string {
  return farEnds(kit, node)
    .filter((e) => pointOf(kit, e.node))
    .map((e) => `${e.colour[0].toUpperCase()}${e.colour.slice(1)} wire to ${nameOf(kit, e.node)}`)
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
    // The 3D view hides a point behind a closed door or the casing, or out of reach: it takes no lead.
    if (el.style.visibility === "hidden") continue;
    const m = middle(el);
    if (inside && (m.x < inside.left || m.x > inside.right || m.y < inside.top || m.y > inside.bottom)) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d <= within && (!best || d < best.d)) best = { el, ...m, d };
  }
  return best;
}
