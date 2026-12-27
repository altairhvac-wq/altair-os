/**
 * The one badge a tool card wears (owner's redesign brief, 2026-12-26: "One badge only: Start here / Pro upgrade / Shop
 * supplies / Do not buy yet / In Start Here"). It is worked out from the lists, never stored on the tool, so a badge
 * can't disagree with the list the tool is in.
 *
 * Pure data.
 */
import { jobById } from "./jobs";
import type { ToolStage } from "./types";

export type ToolBadge = "Start here" | "Pro upgrade" | "Shop supplies" | "Do not buy yet" | "In Start Here";

/** The six a first service job starts with, in the order to buy them. */
export const START_HERE: readonly string[] = jobById("start")?.picks ?? [];

/**
 * What a first-year tech should not buy yet: in the United States you need an EPA 608 certification to put gauges on a
 * system, and most shops supply the big shared tools. `what` is the kind of tool, the way a new tech would say it.
 */
export const NOT_YET: readonly { readonly slug: string; readonly what: string }[] = [
  { slug: "testo-550s", what: "Gauges" },
  { slug: "fieldpiece-vp67", what: "A vacuum pump" },
  { slug: "fieldpiece-mr45", what: "A recovery machine" },
  { slug: "fieldpiece-sr47", what: "A refrigerant scale" },
];
/** The big shared tools a shop usually keeps on the truck. */
const SHOP_SUPPLIES: readonly string[] = ["fieldpiece-vp67", "fieldpiece-mr45", "fieldpiece-sr47"];

/** On a card in one of the short lists at the top of the store. */
export function listBadge(slug: string, stage: ToolStage): ToolBadge {
  if (START_HERE.includes(slug)) return "Start here";
  if (SHOP_SUPPLIES.includes(slug)) return "Shop supplies";
  return stage === "first" ? "Start here" : "Pro upgrade";
}

/** In the full list below: only where it saves the reader a mistake. */
export function shelfBadge(slug: string): ToolBadge | null {
  if (START_HERE.includes(slug)) return "In Start Here";
  return NOT_YET.some((n) => n.slug === slug) ? "Do not buy yet" : null;
}
