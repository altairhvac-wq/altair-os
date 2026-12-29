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
