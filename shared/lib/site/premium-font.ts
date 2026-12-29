import { Source_Serif_4 } from "next/font/google";

/**
 * The two faces of the premium design, chosen by setting candidates beside the owner's mockup at its own size
 * (2026-12-28, after he rejected a build that used Playfair Display: "It clearly isn't the same").
 *
 *   Source Serif 4  the headline and the section headings: the mockup's bracketed, fairly narrow bold serif.
 *   Inter Tight     the menu, buttons and words: the mockup's slightly narrow sans (premium-bar-font.ts).
 *
 * The heading face is variable (with optical size) and large (120 KB). The build merges this file's styles into one
 * stylesheet the other public pages also load, so it is NOT preloaded: a browser fetches it only where text uses it.
 * Imported by the home page and the HVAC Lab. `font-ap-display` and `font-ap-ui` (app/globals.css) read them.
 */
export { premiumUi } from "@/shared/lib/site/premium-bar-font";

export const premiumHeading = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-altair-heading",
  display: "swap",
  preload: false,
});
