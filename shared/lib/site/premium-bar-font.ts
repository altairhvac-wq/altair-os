import { Inter_Tight } from "next/font/google";

/**
 * The face the top bar draws, in its own file because the bar is on every public page and Next preloads every face a
 * file declares (measured 2026-12-28: the heading face added 120 KB to every page). The word ALTAIR beside the
 * emblem is a drawn shape (shared/components/homepage/premium/AltairWordmark.tsx), not a font.
 *
 *   Inter Tight   the menu, buttons and words.
 */
export const premiumUi = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-altair-ui",
  display: "swap",
});
