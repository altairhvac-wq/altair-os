/**
 * The maker's own YouTube video of a tool, shown where its picture goes until we have a photo we may use (owner,
 * 2026-12-28: "What can we do for now until we get actual photo's?"). It is YouTube's player, which the maker leaves
 * open to other sites, so nothing is copied or re-hosted.
 *
 * Rules: the channel is the maker's own, the video is about that model, and both were read back from YouTube (oEmbed)
 * the day it was added. A tool with no such video has no picture at all: no placeholder, never a drawing, never
 * somebody else's picture.
 *
 * Pure module.
 */
/** `crop`: where the tool sits in the video's frame (across, down) and how close to cut in for the small square. */
export type ToolVideo = { readonly id: string; readonly title: string; readonly channel: string; readonly crop: readonly [number, number, number] };

export const TOOL_VIDEOS: Readonly<Partial<Record<string, ToolVideo>>> = {
  "klein-cl320kit": { id: "XJIpejZfAGg", title: "Klein Tools Clamp Meter Family", channel: "Klein Tools", crop: [0.43, 0.46, 1.5] },
  "klein-ncvt3p": { id: "BDp_HddaRz8", title: "Dual-Range Non-Contact Voltage Testers (NCVT-2P and NCVT-3P)", channel: "Klein Tools", crop: [0.8, 0.53, 1.25] },
  "klein-et05": { id: "gCqHt-MA-fw", title: "Digital Pocket Thermometer", channel: "Klein Tools", crop: [0.3, 0.5, 1.08] },
  "klein-32527": { id: "7YlpUhxHZhY", title: "Multi-Bit Screwdriver/Nut Driver, 11-in-1, Ph, Sl, Sq, Schrader Bits (32527)", channel: "Klein Tools", crop: [0.47, 0.54, 1.65] },
  "klein-646m": { id: "ASwWelcxrHY", title: "Nut Driver Set 6'' Shanks Magnetic 2 Pc", channel: "Klein Tools", crop: [0.74, 0.42, 1.2] },
  "klein-612-4": { id: "k1Ixher45XY", title: "Terminal Block Screwdriver", channel: "Klein Tools", crop: [0.6, 0.5, 1.15] },
  "klein-70591": { id: "7RYM7bqfv3A", title: "Nine-Key Inch Folding Hex-Key Set", channel: "Klein Tools", crop: [0.4, 0.52, 1.15] },
  "klein-d228-8": { id: "AT0WFKcqEio", title: "8'' (203 mm) High-Leverage Diagonal-Cutters", channel: "Klein Tools", crop: [0.36, 0.58, 1.15] },
  "klein-11055": { id: "NTIFDm_wP2Y", title: "Solid and Stranded Copper Wire Stripper and Cutter (11055)", channel: "Klein Tools", crop: [0.47, 0.55, 1.25] },
  "klein-56064": { id: "En4KBjjhFQk", title: "Rechargeable 400 Lumen Auto Off Headlamp with Silicone Strap", channel: "Klein Tools", crop: [0.74, 0.52, 1.2] },
  "klein-tradesman-tote": { id: "TE9ZDMQXbx0", title: "Tool Bag, Tradesman Pro™ Tool Tote, 40 Pockets, 10-Inch (554161014)", channel: "Klein Tools", crop: [0.2, 0.55, 1.3] },
  "fieldpiece-sc680": { id: "E5CiTjKtom0", title: "The New SC680 & SC480 Wireless Power Clamp Meters", channel: "Fieldpiece Instruments", crop: [0.45, 0.5, 1.0] },
  "fieldpiece-jl3pc": { id: "pmS1OhBOUzY", title: "JL3PC Job Link® Pipe temperature clamps: Wireless connection | Fieldpiece Europe", channel: "Fieldpiece Instruments Europe", crop: [0.55, 0.66, 1.8] },
  "fieldpiece-mg44": { id: "ih9h1rHD93M", title: "Three ways to use the Wireless Vacuum Gauge MG44", channel: "Fieldpiece Instruments", crop: [0.43, 0.62, 1.8] },
  "veto-tech-mct": { id: "WXHTqAFX32Y", title: "TECH MCT", channel: "Veto ProPac", crop: [0.5, 0.55, 1.1] },
  "klein-mm420": { id: "pOouef1uqHM", title: "Klein Tools Digital Multimeters (MM325, MM420, MM450, MM720)", channel: "Klein Tools", crop: [0.34, 0.62, 1.7] },
  "klein-935r": { id: "RbOCG47UPxQ", title: "Aluminum Torpedo Level Rare-Earth Magnet, 9-Inch (935R)", channel: "Klein Tools", crop: [0.5, 0.55, 1.1] },
  "fluke-prv240": { id: "SzWIZQgTnLc", title: "How to make sure your meters are working BEFORE testing! | #Fluke PRV240 & PRV240FS Proving Units", channel: "Fluke Australia", crop: [0.52, 0.36, 1.4] },
  "fieldpiece-sr47": { id: "lhUIb5eIQz8", title: "Wireless Refrigerant Scale, SR47", channel: "Fieldpiece Instruments", crop: [0.28, 0.5, 1.6] },
  "inficon-d-tek-3": { id: "kGp8JQBaGdM", title: "INFICON D-TEK 3 Quick Start Video", channel: "INFICON", crop: [0.47, 0.5, 1.0] },
  "fieldpiece-vp67": { id: "AREtWwZqefU", title: "Get to know the VP67 | Fieldpiece Europe", channel: "Fieldpiece Instruments Europe", crop: [0.71, 0.62, 1.7] },
  "fieldpiece-mr45": { id: "OvHtmzmWvJg", title: "How the Fieldpiece MR45 Makes Refrigerant Recovery Easier, Faster, and Better", channel: "Fieldpiece Instruments", crop: [0.57, 0.72, 1.6] },
  "fieldpiece-sdmn6": { id: "mI80rhxbEAA", title: "POWERHOUSE MANOMETERS | SDMN5 & SDMN6", channel: "Fieldpiece Instruments", crop: [0.42, 0.5, 1.0] },
  "fieldpiece-jl3rh": { id: "lzYPmUbps0A", title: "JL3RH Job Link® System Flex Psychrometer Probes: Multiple measurements | Fieldpiece Europe", channel: "Fieldpiece Instruments Europe", crop: [0.5, 0.7, 1.7] },
  "fieldpiece-cat85": { id: "AU3z8Yzhdg8", title: "Fieldpiece° CAT45 & CAT85 Combustion Analyzers | Faster, Easier Combustion Testing", channel: "Fieldpiece Instruments", crop: [0.64, 0.55, 1.25] },
  "malco-mshc": { id: "-SwN1DJKE4Y", title: "MALCO C RHEX 1/4 & 5/16 Socket Video", channel: "The Malco Group", crop: [0.66, 0.36, 1.15] },
  "fieldpiece-sm482v": { id: "Pc2a06lQkMQ", title: "HVACR COMMAND CENTER | SM482V & SM382V Digital Manifolds", channel: "Fieldpiece Instruments", crop: [0.45, 0.42, 1.3] },
  "western-vn-500": { id: "EP0hmLW2fKU", title: "VN500 Nitrogen Purging Regulator - The easiest way to install line sets", channel: "WesternEnterprisesTV", crop: [0.3, 0.45, 1.15] },
  "veto-tech-pac": { id: "VzL4sqqzWm8", title: "VETO PRO PAC TECH PAC- Backpack Tool Bag for Service Techs", channel: "Veto ProPac", crop: [0.45, 0.5, 1.0] },
  "veto-mb": { id: "4fbl4Yzj1Cg", title: "MB - Meter Bag", channel: "Veto ProPac", crop: [0.42, 0.5, 1.05] },
  "malco-m2006": { id: "LM7yB08g3hs", title: "Malco Max2000 Snips Video", channel: "The Malco Group", crop: [0.45, 0.5, 1.1] },
  "malco-m2007": { id: "LM7yB08g3hs", title: "Malco Max2000 Snips Video", channel: "The Malco Group", crop: [0.45, 0.5, 1.1] },
  "malco-s2r": { id: "OjVv479ACc8", title: "Malco S2R, S3R and S6R Hand Seamers Video", channel: "The Malco Group", crop: [0.6, 0.32, 1.45] },
  "klein-85076": { id: "I7JNYy0jP4o", title: "7-Piece Cushion-Grip Screwdriver Set", channel: "Klein Tools", crop: [0.66, 0.5, 1.05] },
  "klein-d213-9ne": { id: "epi1usqYRPw", title: "High-Leverage Side-Cutters", channel: "Klein Tools", crop: [0.5, 0.55, 1.1] },
  "klein-1005": { id: "1QeMu_4Bj5I", title: "Crimping/Cutting Tool Non-Insulated/Insulated Connectors", channel: "Klein Tools", crop: [0.5, 0.55, 1.1] },
  "streamlight-66133": { id: "YP3kpRI7DeQ", title: "Streamlight Stylus Pro® USB", channel: "Streamlight, Inc.", crop: [0.4, 0.42, 1.4] },
  "klein-60184": { id: "oYBdEqloca4", title: "Lightweight Gel Knee Pads", channel: "Klein Tools", crop: [0.5, 0.55, 1.05] },
  "klein-450-200": { id: "2sfZwBIpa7Q", title: "Cable Ties (450-200; 450-210)", channel: "Klein Tools", crop: [0.74, 0.62, 1.45] },
  "ullman-ht-5": { id: "1GSWWe_HwgM", title: "HT 5 Magnetic Pick-up Tool | Ullman", channel: "Ullman Devices", crop: [0.5, 0.5, 1.0] },
};

/**
 * The small square cut from a video's frame. YouTube's `hqdefault` is 4:3 with black bars above and below a 16:9
 * picture, so the sums keep the square inside the picture. All in percent of the square.
 */
export function videoCrop([x, y, zoom]: ToolVideo["crop"]): { readonly width: string; readonly height: string; readonly left: string; readonly top: string } {
  const width = (zoom * 1600) / 9;
  const height = width * 0.75;
  const left = Math.min(0, Math.max(100 - width, 50 - x * width));
  const top = Math.min(-0.125 * height, Math.max(100 - 0.875 * height, 50 - (0.125 + 0.75 * y) * height));
  return { width: `${width.toFixed(2)}%`, height: `${height.toFixed(2)}%`, left: `${left.toFixed(2)}%`, top: `${top.toFixed(2)}%` };
}
