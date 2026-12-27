/**
 * Price tiers for the professional tools. The rules are at the top of tiers.ts: a tier is a band, never a price, set
 * from a listed price read on the page in `seen` on 2026-12-27. Veto's two bags were read on Veto's own shop; the rest
 * on SupplyHouse. Amazon's pages were never used. Where a page showed a sale, the regular price set the tier.
 *
 * Close to an edge on the day they were read, so look again before trusting them for long:
 *   milwaukee-3453-22    just under $200
 *   milwaukee-3497-22    regular price over $200, with a sale price just under $200 on the same page
 *   yellow-jacket-42036  just over $200; another shop listed it just under $200, sold out
 *   malco-m2007          cents over $50, while its left-cut mate, the M2006, sat clear of the edge
 *   diversitech-gg-1     under $50, but the same page showed a second buying option just over $50
 * The prices themselves are in the research notes, not here.
 *
 * Pure data.
 */
export const PRO_TIERS: Readonly<Record<string, { readonly tier: 1 | 2 | 3; readonly seen: string }>> = {
  "milwaukee-3453-22": { tier: 2, seen: "https://www.supplyhouse.com/Milwaukee-3453-22-M12-FUEL-1-4-Hex-Impact-Driver-Kit" },
  "milwaukee-3497-22": { tier: 3, seen: "https://www.supplyhouse.com/Milwaukee-3497-22-M12-FUEL-2-Tool-Combo-Kit-Hammer-Drill-Driver-Impact-Driver" },
  "malco-mshc": { tier: 1, seen: "https://www.supplyhouse.com/Malco-MSHC-1-4-5-16-Dual-Sided-Reversible-Hex-Chuck-Driver-w-Easy-Clean-Magnet-2-Long" },
  "fieldpiece-sm482v": { tier: 3, seen: "https://www.supplyhouse.com/Fieldpiece-SM482V-SM482V-4-Port-SMAN-Digital-Refrigerant-Manifold-w-Micron-Gauge" },
  "fieldpiece-jl3kh6": { tier: 3, seen: "https://www.supplyhouse.com/Fieldpiece-JL3KH6-JL3KH6-Job-Link-System-Charge-Air-Kit" },
  "yellow-jacket-42036": { tier: 3, seen: "https://www.supplyhouse.com/Yellow-Jacket-42036-Series-41-A2L-3-1-8-Manifold-Gauge-R-32-454B-410A-w-1-4-Flare-Fittings" },
  "western-vn-500": { tier: 3, seen: "https://www.supplyhouse.com/Western-Enterprises-VN-500-Nitrogen-Purging-Test-Regulator-w-500-PSI-Test-Pressure" },
  "navac-nef6l2": { tier: 3, seen: "https://www.supplyhouse.com/Navac-NEF6L2-1-4-to-3-4-BreakFree-Power-Flaring-Tool-w-Gauge-1-4-3-8-1-2-5-8-3-4" },
  "navac-nte11h2": { tier: 3, seen: "https://www.supplyhouse.com/Navac-NTE11H2-Hydraulic-Tube-Expander-w-Deburring-Tool-3-8-1-2-5-8-3-4-7-8-1-1-1-8" },
  "diversitech-gg-1": { tier: 1, seen: "https://www.supplyhouse.com/DiversiTech-GG-1-16G-Swoosh-Drain-Gun-for-A-C-Condensate-Lines" },
  "veto-tech-pac": { tier: 3, seen: "https://www.vetopropac.com/products/tech-pac" },
  "veto-mb": { tier: 2, seen: "https://vetopropac.com/mb/" },
  "malco-m2006": { tier: 2, seen: "https://www.supplyhouse.com/Malco-M2006-Max2000-Offset-Aviation-Hand-Snips-Left-Cutting" },
  "malco-m2007": { tier: 2, seen: "https://www.supplyhouse.com/Malco-M2007-Max2000-Offset-Aviation-Hand-Snips-Right-Cutting" },
  "malco-s2r": { tier: 2, seen: "https://www.supplyhouse.com/Malco-S2R-S2R-RedLine-Hand-Seamer-3-Forged-Steel-Jaws" },
  "milwaukee-48-22-4255": { tier: 1, seen: "https://www.supplyhouse.com/Milwaukee-48-22-4255-Reaming-Deburring-Pen" },
  "milwaukee-48-22-4220": { tier: 1, seen: "https://www.supplyhouse.com/Milwaukee-48-22-4220-1-5-8-Ratcheting-Pipe-Cutter" },
};
