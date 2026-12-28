import { Playfair_Display } from "next/font/google";

/**
 * The premium heading face (owner's redesign brief, 2026-12-27: "a sophisticated, bold editorial serif for major
 * headings... Evaluate fonts such as Playfair Display or Libre Baskerville").
 *
 * Playfair Display is the one: its bold weight has the high contrast and the ball terminals of the brief's mockups,
 * and it is a variable font, so 600 to 800 arrive in one file. Libre Baskerville has no weight between 400 and 700
 * and reads wider, which pushed the two-line headline onto three lines at laptop widths.
 *
 * Body text stays on the site's existing sans (Geist). The brief asks for "a clean, highly readable sans-serif such
 * as Inter"; Geist is that style and is already downloaded on every page, so adding Inter would cost a second font
 * download for no visible change.
 *
 * Loaded only by the pages that put `premiumHeading.variable` on their wrapper, so a page that has not been moved to
 * the new look does not download it. The `font-ap-display` utility (app/globals.css) reads the variable.
 */
export const premiumHeading = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-altair-heading",
  display: "swap",
});
