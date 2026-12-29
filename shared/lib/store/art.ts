/**
 * The store's own artwork (owner's storefront brief, 2026-12-28).
 *
 * Every file in public/store/art is an AI illustration or scene made for Altair from the owner's own mockups. None is a
 * photograph, none shows a maker's logo, and none is offered as a picture of a particular model: a tool illustration shows
 * the TYPE of tool and the card says so (ART_NOTE). A real photo we may use (the owner's own, or one in photos.ts)
 * always replaces the illustration, with no change to the card.
 *
 * Provenance: generated in the owner's Higgsfield account on 2026-12-28 (the second batch, one for every tool, the
 * service call pictures and the money-saving picture, the same day); rights: ours.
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
  "fieldpiece-mr45": "tool-fieldpiece-mr45",
  "klein-69140": "tool-klein-69140",
  "fieldpiece-jl3pc": "tool-fieldpiece-jl3pc",
  "appion-mgavct": "tool-appion-mgavct",
  "knipex-cobra-set": "tool-knipex-cobra-set",
  "ridgid-150": "tool-ridgid-150",
  "dewalt-dcf850b": "tool-dewalt-dcf850b",
  "fieldpiece-sr47": "tool-fieldpiece-sr47",
  "inficon-d-tek-3": "tool-inficon-d-tek-3",
  "fieldpiece-jl3rh": "tool-fieldpiece-jl3rh",
  "fieldpiece-cat85": "tool-fieldpiece-cat85",
  "navac-ntw1": "tool-navac-ntw1",
  "milwaukee-3497-22": "tool-milwaukee-3497-22",
  "malco-mshc": "tool-malco-mshc",
  "fieldpiece-sm482v": "tool-fieldpiece-sm482v",
  "fieldpiece-jl3kh6": "tool-fieldpiece-jl3kh6",
  "western-vn-500": "tool-western-vn-500",
  "navac-nef6l2": "tool-navac-nef6l2",
  "navac-nte11h2": "tool-navac-nte11h2",
  "diversitech-gg-1": "tool-diversitech-gg-1",
  "veto-tech-pac": "tool-veto-tech-pac",
  "veto-mb": "tool-veto-mb",
  "malco-m2006": "tool-malco-m2006",
  "malco-s2r": "tool-malco-s2r",
  "milwaukee-48-22-4255": "tool-milwaukee-48-22-4255",
  "milwaukee-48-22-4220": "tool-milwaukee-48-22-4220",
  "klein-56064": "tool-klein-56064",
  "klein-et05": "tool-klein-et05",
  "klein-70591": "tool-klein-70591",
  "channellock-430": "tool-channellock-430",
  "klein-1202s": "tool-klein-1202s",
  "klein-69410": "tool-klein-69410",
  "klein-935r": "tool-klein-935r",
  "husky-246340100": "tool-husky-246340100",
  "klein-612-4": "tool-klein-612-4",
  "milwaukee-48-32-4537": "tool-milwaukee-48-32-4537",
  "klein-33800": "tool-klein-33800",
  "klein-ktsb14": "tool-klein-ktsb14",
  "crescent-ac2610vs": "tool-crescent-ac2610vs",
  "gearwrench-81901": "tool-gearwrench-81901",
  "klein-d203-8": "tool-klein-d203-8",
  "klein-d228-8": "tool-klein-d228-8",
  "klein-d213-9ne": "tool-klein-d213-9ne",
  "klein-1005": "tool-klein-1005",
  "milwaukee-48-22-1502": "tool-milwaukee-48-22-1502",
  "yellow-jacket-19306": "tool-yellow-jacket-19306",
  "stanley-33-425": "tool-stanley-33-425",
  "milwaukee-48-22-3100": "tool-milwaukee-48-22-3100",
  "coast-g20": "tool-coast-g20",
  "southwire-2588sw0002": "tool-southwire-2588sw0002",
  "3m-super-33-plus": "tool-3m-super-33-plus",
  "klein-1803-60": "tool-klein-1803-60",
  "klein-5109s": "tool-klein-5109s",
  "igloo-rival-half-gallon-jug": "tool-igloo-rival-half-gallon-jug",
  "klein-60184": "tool-klein-60184",
  "ideal-30-2346j": "tool-ideal-30-2346j",
  "klein-450-200": "tool-klein-450-200",
  "ullman-htc-2": "tool-ullman-htc-2",
  "ullman-ht-5": "tool-ullman-ht-5",
  "milwaukee-2941-21": "tool-milwaukee-2941-21",
  "appion-g5twin": "tool-appion-g5twin",
  "uei-em720": "tool-uei-em720",
  "uei-c163": "tool-uei-c163",
  "yellow-jacket-69086": "tool-yellow-jacket-69086",
  "milwaukee-3453-22": "tool-dewalt-dcf850b",
  "malco-m2007": "tool-malco-m2006",
  "klein-85076": "tool-husky-246340100",
  "milwaukee-48-22-9411": "tool-gearwrench-81901",
  "streamlight-66133": "tool-coast-g20",
  "yeti-rambler-half-gallon-jug": "tool-igloo-rival-half-gallon-jug",
  "electricity-for-hvac-book": "tool-book",
  "commercial-refrigeration-book": "tool-book",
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
