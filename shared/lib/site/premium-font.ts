import { Inter_Tight, Source_Serif_4 } from "next/font/google";

/**
 * The two faces of the premium design, chosen by setting candidates beside the owner's mockup at its own size
 * (2026-12-28, after he rejected a build that used Playfair Display: "It clearly isn't the same").
 *
 *   Source Serif 4  the headline and the section headings: the mockup's bracketed, fairly narrow bold serif.
 *   Inter Tight     the menu, buttons and words: the mockup's slightly narrow sans.
 *
 * Both are variable fonts, so every weight is one file. Loaded only by what puts their `variable` class on an element:
 * the home page's wrapper and the top bar. `font-ap-display` and `font-ap-ui` (app/globals.css) read them.
 */
export const premiumHeading = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-altair-heading",
  display: "swap",
});

export const premiumUi = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-altair-ui",
  display: "swap",
});
