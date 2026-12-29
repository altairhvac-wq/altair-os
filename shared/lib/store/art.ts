/**
 * The store's own artwork (owner's storefront brief, 2026-12-28).
 *
 * Every file in public/store/art is an AI illustration or scene made for Altair from the owner's own mockups. None is a
 * photograph, none shows a maker's logo, and none is offered as a picture of a particular model: a tool illustration shows
 * the TYPE of tool and the card says so (ART_NOTE). A real photo we may use (the owner's own, or one in photos.ts)
 * always replaces the illustration, with no change to the card.
 *
 * Provenance: generated in the owner's Higgsfield account on 2026-12-28; rights: ours.
 *
 * Pure data. scripts/verify-tool-store.mjs checks every slug and file.
 */
import type { ToolCategory } from "./types";

export const ART_DIR = "/store/art";
/** Shown wherever an illustration stands beside a named product. */
export const ART_NOTE = "Tool-type illustration. Actual product may differ.";
export const ART_TAG = "Illustration";

/** Tool slug to the illustration of its type. */
export const TOOL_ART: Readonly<Partial<Record<string, string>>> = {
  "klein-cl320kit": "tool-clamp-kit",
  "fieldpiece-sc680": "tool-power-clamp",
  "fluke-902-fc": "tool-hvac-clamp",
  "klein-mm420": "tool-multimeter",
  "klein-ncvt3p": "tool-voltage-tester",
  "klein-32527": "tool-multi-driver",
  "klein-646m": "tool-nut-drivers",
  "klein-11055": "tool-stripper",
  "klein-33736ins": "tool-insulated-drivers",
  "master-lock-410red": "tool-padlock",
  "master-lock-1457e410ka": "tool-lockout-kit",
  "master-lock-497a": "tool-tags",
  "fluke-prv240": "tool-proving-unit",
  "klein-tradesman-tote": "tool-tote",
  "veto-tech-mct": "tool-service-bag",
  "testo-550s": "tool-digital-manifold",
  "yellow-jacket-42036": "tool-manifold",
  "yellow-jacket-60613": "tool-service-wrench",
  "fieldpiece-mg44": "tool-vacuum-gauge",
  "fieldpiece-vp67": "tool-vacuum-pump",
  "fieldpiece-sdmn6": "tool-manometer",
  "klein-60159": "tool-glasses",
  "milwaukee-48-73-7132": "tool-gloves",
  "refrigeration-ac-technology-book": "tool-book",
};

/** The picture at the top of each category tile, and what a tool with no picture of its own type falls back to. */
export const CATEGORY_ART: Readonly<Record<ToolCategory | "safety", string>> = {
  meters: "cat-meters",
  drivers: "cat-drivers",
  hand: "cat-hand",
  refrigerant: "cat-refrigeration",
  vacuum: "cat-vacuum",
  airflow: "cat-airflow",
  install: "cat-install",
  sheetmetal: "cat-sheetmetal",
  truck: "cat-truck",
  bags: "cat-bags",
  safety: "cat-safety",
  books: "cat-books",
};

export const artSrc = (file: string): string => `${ART_DIR}/${file}.webp`;

/** The illustration for a tool: its own type's, or its category's. */
export const toolArtSrc = (slug: string, category: ToolCategory): string => artSrc(TOOL_ART[slug] ?? CATEGORY_ART[category]);
