/**
 * Price tiers for the everyday bag (catalog-bag.ts). Same rules as tiers.ts: a tier is a band, never a price
 * (1 is under $50, 2 is $50 to $200, 3 is over $200). Each one was set from a listed price read on 2026-12-27 on the
 * maker's own shop where it has one (Coast, Ullman, Igloo, YETI; The Home Depot for its own Husky brand), and otherwise
 * on SupplyHouse or Zoro. `seen` says where. Amazon's pages were never used. A marked-down price was tiered by the
 * regular price shown beside it.
 *
 * Close to an edge on the day they were read, so look again before trusting them for long:
 *   klein-85076       a few cents under $50
 *   gearwrench-81901  a little under $200
 *   klein-5109s       a little over $50
 *
 * Pure data.
 */
export const BAG_TIERS: Readonly<Record<string, { readonly tier: 1 | 2 | 3; readonly seen: string }>> = {
  "husky-246340100": { tier: 1, seen: "https://www.homedepot.com/p/Husky-Screwdriver-Set-10-Piece-246340100/204364644" },
  "klein-85076": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-85076-7-Piece-Screwdriver-Set-Slotted-and-Phillips" },
  "klein-612-4": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-612-4-KLEIN-1-8-x-4-Cabinet-Tipped-Terminal-Block-Screwdriver" },
  "milwaukee-48-32-4537": { tier: 1, seen: "https://www.supplyhouse.com/Milwaukee-48-32-4537-5-Piece-Bit-Holder-w-Carabiner" },
  "klein-33800": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-33800-35-Piece-Impact-Driver-Bit-Set" },
  "klein-ktsb14": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-KTSB14-Double-Fluted-14-Step-Drill-Bit-3-16-to-7-8" },
  "crescent-ac2610vs": { tier: 1, seen: "https://www.zoro.com/crescent-adjustable-wrenches-sets-steel-ac2610vs/i/G323353880/" },
  "gearwrench-81901": { tier: 2, seen: "https://www.zoro.com/gearwrench-15-piece-12-point-long-pattern-combination-sae-wrench-set-81901/i/G0426496/" },
  "milwaukee-48-22-9411": { tier: 2, seen: "https://www.supplyhouse.com/Milwaukee-48-22-9411-11-Piece-Combination-Wrench-Set-SAE" },
  "klein-d203-8": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-D203-8-8-Needle-Nose-Side-Cutting-Pliers" },
  "klein-d228-8": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-D228-8-8-High-Leverage-Diagonal-Cutting-Pliers" },
  "klein-d213-9ne": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-D213-9NE-9-High-Leverage-Side-Cutting-Linemans-Pliers" },
  "klein-1005": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-1005-KLEIN-Crimping-Cutting-Tool-for-Connectors-10-22-AWG" },
  "milwaukee-48-22-1502": { tier: 1, seen: "https://www.supplyhouse.com/Milwaukee-48-22-1502-Fastback-Folding-Utility-Knife-w-Blade-Storage" },
  "yellow-jacket-19306": { tier: 1, seen: "https://www.zoro.com/yellow-jacket-valve-core-tool-kit-8-14-in-l-1-in-w-19306/i/G810473381/" },
  "stanley-33-425": { tier: 1, seen: "https://www.supplyhouse.com/Stanley-33-425-25-x-1-Tape-Measure-1-16-Inch-ABS-Case-Silver-33-425" },
  "milwaukee-48-22-3100": { tier: 1, seen: "https://www.supplyhouse.com/Milwaukee-48-22-3100-INKZALL-Black-Fine-Point-Marker" },
  "coast-g20": { tier: 1, seen: "https://www.coastportland.com/products/g20" },
  "streamlight-66133": { tier: 2, seen: "https://www.supplyhouse.com/Streamlight-66133-Stylus-Pro-USB-Rechargeable-Super-Bright-LED-Penlight-Black" },
  "southwire-2588sw0002": { tier: 2, seen: "https://www.supplyhouse.com/Southwire-2588SW0002-12-3-Appliance-Extension-Cord-15a-125V-50-Feet" },
  "3m-super-33-plus": { tier: 1, seen: "https://www.zoro.com/scotch-electrical-tape-66-ft-l-34-in-w-pvc-backing-black-220-deg-f-06132/i/G125013531/" },
  "klein-1803-60": { tier: 2, seen: "https://www.zoro.com/klein-tools-polypropylene-hand-line-with-snap-hook-1803-60/i/G0995045/" },
  "klein-5109s": { tier: 2, seen: "https://www.zoro.com/klein-tools-canvas-bucket-straight-wall-with-swivel-snap-12-inch-5109s/i/G4329507/" },
  "igloo-rival-half-gallon-jug": { tier: 1, seen: "https://www.igloocoolers.com/products/rival-half-gallon-jug" },
  "yeti-rambler-half-gallon-jug": { tier: 2, seen: "https://www.yeti.com/drinkware/bottles/jug-half-gallon.html" },
  "milwaukee-48-73-7132": { tier: 1, seen: "https://www.supplyhouse.com/Milwaukee-48-73-7132-Cut-Level-3-High-Dexterity-Nitrile-Dipped-Gloves-L-48-73-7132" },
  "klein-60184": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-60184-Lightweight-Gel-Knee-Pads-60184" },
  "ideal-30-2346j": { tier: 1, seen: "https://www.zoro.com/ideal-wiretwist-wire-connectors-assorted-300-pk-30-2346j/i/G210769664/" },
  "klein-450-200": { tier: 1, seen: "https://www.supplyhouse.com/Klein-Tools-450-200-7-3-4-Cable-Zip-Ties-50-lbs-Tensile-Black-Pack-of-100" },
  "ullman-htc-2": { tier: 1, seen: "https://ullmandevices.com/products/htc-2" },
  "ullman-ht-5": { tier: 1, seen: "https://ullmandevices.com/products/ht-5" },
  "master-lock-410red": { tier: 1, seen: "https://www.masterlock.com/products/product/410RED" },
  "master-lock-497a": { tier: 1, seen: "https://www.masterlock.com/products/product/497A" },
};
