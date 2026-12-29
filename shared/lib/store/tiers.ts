/**
 * Price tiers (owner's redesign brief, 2026-12-26: "$ / $$ / $$$ tiers by default", "do not hard-code prices unless
 * they come from an approved live source").
 *
 * A tier is a band, never a price: $ is under $50, $$ is $50 to $200, $$$ is over $200. Each one was set from a listed
 * price read on the maker's own site where it shows one (Fluke, Testo, Veto, Master Lock, Cengage), and otherwise on an
 * authorized shop's page, on the day in TIERS_CHECKED. `seen` says where.
 * The price itself is not kept or shown: prices move, and the shop's price is the only one that counts. Amazon's pages
 * were never used for this.
 *
 * A tool with no entry shows no tier. That is on purpose: a guessed tier is worse than none.
 * scripts/verify-tool-store.mjs checks every entry, and that the tools in the short lists at the top all have one.
 *
 * Pure data.
 */
import { PRO_TIERS } from "./tiers-pro";
import { BAG_TIERS } from "./tiers-bag";

export type PriceTier = 1 | 2 | 3;

export const TIERS: Readonly<Record<PriceTier, { readonly mark: string; readonly words: string }>> = {
  1: { mark: "$", words: "under $50" },
  2: { mark: "$$", words: "$50 to $200" },
  3: { mark: "$$$", words: "over $200" },
};

/** The day the listed prices behind the tiers were read (YYYY-MM-DD). */
export const TIERS_CHECKED = "2026-12-26";

/**
 * Close to an edge on the day they were read, so look again before trusting them for long:
 *   klein-33736ins         one cent under $50
 *   veto-tech-mct          $10 over $200
 *   fluke-prv240           $14 over $200 at Fluke; one shop had it on sale under $200
 *   master-lock-1457e410ka Master Lock's own list price is over $200; one shop's page (which could not be read) may be lower
 * (The NAVAC NEF6LM had no tier: its maker dropped it in 2026. The NEF6L2 took its place on 2026-12-27.)
 */
export const TOOL_TIERS: Readonly<Record<string, { readonly tier: PriceTier; readonly seen: string }>> = {
  "fieldpiece-sc680": { tier: 3, seen: "https://trutechtools.com/Fieldpiece-SC680-True-RMS-Wireless-AC-Clamp-Multimeter" },
  "klein-cl320kit": { tier: 2, seen: "https://www.homedepot.com/p/Klein-Tools-HVAC-Clamp-Meter-Electrical-Tester-Set-CL320KIT/316734119" },
  "fluke-902-fc": { tier: 3, seen: "https://www.fluke.com/en-us/product/electrical-testing/clamp-meters/fluke-902-fc" },
  "klein-ncvt3p": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-NCVT3P-Dual-Range-Non-Contact-Voltage-Tester-with-Flashlight-12-to-1000V-AC-NCVT3P" },
  "testo-550s": { tier: 3, seen: "https://www.testo.com/en-US/testo-550s-basic-kit/p/0564-5501-01" },
  "klein-69140": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-69140-Klein-Tools-ABS-K-Type-Temperature-Pipe-Clamp" },
  "fieldpiece-jl3pc": { tier: 2, seen: "https://trutechtools.com/Fieldpiece-JL3PC-Premium-Pipe-Clamp-Probe-1-4-1-3-8" },
  "yellow-jacket-69086": { tier: 3, seen: "https://trutechtools.com/yellow-jacket-69086-handheld-vacuum-gauge-kit/" },
  "milwaukee-2941-21": { tier: 3, seen: "https://trutechtools.com/Milwaukee-M18-FUEL-5CFM-Vacuum-Pump-Kit" },
  "appion-g5twin": { tier: 3, seen: "https://trutechtools.com/G5Twin" },
  "uei-em720": { tier: 2, seen: "https://trutechtools.com/uei-em720-hi-res-differential-manometer/" },
  "uei-c163": { tier: 3, seen: "https://trutechtools.com/uei-c163-residential-commercial-combustion-analyzer-with-differential-pressure.html" },
  "fieldpiece-mg44": { tier: 3, seen: "https://trutechtools.com/fieldpiece-mg44-job-link-wireless-vacuum-gauge.html" },
  "appion-mgavct": { tier: 2, seen: "https://trutechtools.com/mgavct" },
  "yellow-jacket-60613": { tier: 1, seen: "https://trutechtools.com/yellow-jacket-60613-standard-ratchet-wrench/" },
  "klein-32527": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-32527-11-in-1-Screwdriver-Nut-Driver-w-Schrader-Bit" },
  "klein-646m": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-646M-6-Magnetic-Nut-Driver-Set-of-2-1-4-5-16" },
  "knipex-cobra-set": { tier: 2, seen: "https://www.supplyhouse.com/Knipex-00-19-55-S9-3-Piece-Cobra-Set-w-Tool-Roll-6-10-12" },
  "ridgid-150": { tier: 1, seen: "https://www.supplyhouse.com/Ridgid-31622-Model-150-Constant-Swing-Tubing-Cutter-1-8-to-1-1-8" },
  "dewalt-dcf850b": { tier: 2, seen: "https://www.supplyhouse.com/Dewalt-DCF850B-Atomic-20V-MAX-1-4-Cordless-Brushless-3-Speed-Impact-Driver-Tool-Only" },
  "veto-tech-mct": { tier: 3, seen: "https://vetopropac.com/tech-mct/" },
  "klein-tradesman-tote": { tier: 2, seen: "https://www.supplyhouse.com/Klein-Tools-5541610-14-10-Tradesman-Pro-Tool-Tote-Tool-Bag-with-40-Pockets" },
  "fluke-prv240": { tier: 3, seen: "https://www.fluke.com/en-us/product/electrical-testing/basic-testers/prv240-proving-unit" },
  "master-lock-1457e410ka": { tier: 3, seen: "https://www.masterlock.com/products/product/1457E410KA" },
  "fieldpiece-sr47": { tier: 3, seen: "https://trutechtools.com/fieldpiece-sr47-wireless-electronic-refrigerant-scale-252lbs.html" },
  "inficon-d-tek-3": { tier: 3, seen: "https://trutechtools.com/inficon-d-tek-3-refrigerant-leak-detector.html" },
  "fieldpiece-vp67": { tier: 3, seen: "https://trutechtools.com/fieldpiece-vp67-runquick-dual-stage-vacuum-pump-6cfm.html" },
  "fieldpiece-mr45": { tier: 3, seen: "https://trutechtools.com/Fieldpiece-MR45-Digital-Recovery-Machine" },
  "fieldpiece-sdmn6": { tier: 3, seen: "https://trutechtools.com/Fieldpiece-SDMN6" },
  "fieldpiece-jl3rh": { tier: 2, seen: "https://trutechtools.com/Fieldpiece-JL3RH-Flex-Psychrometer-Probe" },
  "fieldpiece-cat85": { tier: 3, seen: "https://trutechtools.com/fieldpiece-cat85-combustion-analyzer-with-hydrocycle.html" },
  "klein-33736ins": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-33736INS-6-Piece-1000V-Slim-Tip-Insulated-Magnetizer-Screwdriver-Set" },
  "navac-ntw1": { tier: 3, seen: "https://trutechtools.com/navac-ntw1-digital-adjustable-torque-wrench-.html" },
  "klein-mm420": { tier: 2, seen: "https://www.supplyhouse.com/Klein-Tools-MM420-Digital-Multimeter-TRMS-Auto-Ranging-600V-Temp" },
  "klein-11055": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-11055-Klein-Kurve-Wire-Stripper-Cutter-Solid-10-18-Stranded-12-20" },
  "klein-56064": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-56064-KLEIN-400-Lumen-Rechargeable-All-Day-Runtime-Headlamp-with-Silicone-Strap" },
  "klein-et05": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-ET05-6-1-2-Digital-Pocket-Thermometer" },
  "klein-70591": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-70591-9-Piece-Folding-Hex-Key-Set-5-64-to-1-4" },
  "channellock-430": { tier: 1, seen: "https://www.supplyhouse.com/Channellock-430-CHANNELLOCK-10-Tongue-and-Groove-Pliers" },
  "klein-1202s": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-1202S-Aviation-Snips-with-Wire-Cutter-Straight" },
  "klein-60159": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-60159-Standard-Safety-Glasses-Clear-Lens" },
  "klein-69410": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-69410-Replacement-Test-Lead-Set-Right-Angle" },
  "klein-935r": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-935R-9-Aluminum-Torpedo-Level-with-Rare-Earth-Magnet" },
  "refrigeration-ac-technology-book": { tier: 3, seen: "https://www.cengage.com/c/refrigeration-air-conditioning-technology-10e-silberstein-obrzut-tomczyk-whitman-johnson/9780357933992" },
  "electricity-for-hvac-book": { tier: 3, seen: "https://www.cengage.com/c/student/9780357618707/" },
  "commercial-refrigeration-book": { tier: 3, seen: "https://www.cengage.com/c/student/9780357453704/" },
  // Read 2026-12-27, with the tools they belong to.
  ...PRO_TIERS,
  ...BAG_TIERS,
};

export const tierOf = (slug: string): PriceTier | null => TOOL_TIERS[slug]?.tier ?? null;
