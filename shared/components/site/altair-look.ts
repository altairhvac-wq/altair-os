import { GOLD_PRIMARY_BUTTON_FILL, TONE, type BandTone } from "@/shared/lib/site/bands";

/**
 * ============ THE TOOL STORE'S LOOK ============
 * The store wears the site's own colors: the dark, warm-cream and premium-gold bands in shared/lib/site/bands.ts.
 *
 * Its first look (the morning of 2026-12-25) was a white ground with one ink and hairlines. The same day the owner
 * turned a home page built that way down ("it downgraded the colors we were using and now is a lot of white on the
 * pages") and, asked whether the store should move to the dark, cream and gold look too, said "Yes, recolor it".
 *
 * What stayed from the first look: the serif display face for the one big line, nothing that pops up or counts down,
 * and one filled button per card. What changed: a dark first screen, warm-cream bands with white cards for anything
 * with a photo or a lot of reading, a dark olive band for the long list, and gold only where the eye should land (the
 * work you picked, the tool to buy first, the shop button on a tool's own page).
 *
 * Sizes follow the landing page: a 2.2rem headline on a phone and 3rem from a tablet up, body text 15 to 16 px. The
 * owner on a 64 px headline: "it looks like we are zoomed in a little too far. It makes it hard for the eyes to read."
 *
 * Pure strings, so server and client components can both use them. Each takes the tone of the band it sits on.
 */
export type StoreTone = BandTone;

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";
export const storeRing: Record<StoreTone, string> = {
  dark: `${ring} focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-[#080907]`,
  light: `${ring} focus-visible:ring-[#a4823a]/60 focus-visible:ring-offset-[#f5efe3]`,
};

/** The serif display face. Color comes from the band. */
export const storeDisplay = "ah-hero-display font-normal tracking-[-0.015em]";
/** The page's one big line: the landing page's own sizes. */
export const storeHeadline = `${storeDisplay} text-[2.2rem] leading-[1.12] [text-wrap:balance] sm:text-[3rem] sm:leading-[1.08]`;
/** A section's heading. */
export const storeTitle = `${storeDisplay} text-[1.7rem] leading-[1.12] sm:text-[2.1rem]`;
export const storeEyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";

/** Text colors by band. */
export const storeInk: Record<StoreTone, { readonly head: string; readonly strong: string; readonly body: string; readonly soft: string; readonly accent: string; readonly line: string; readonly good: string; readonly skip: string }> = {
  dark: { head: TONE.dark.heading, strong: TONE.dark.strong, body: TONE.dark.body, soft: TONE.dark.muted, accent: "text-[#c2a05a]", line: TONE.dark.divider, good: "text-emerald-400", skip: "text-amber-400" },
  light: { head: TONE.light.heading, strong: "text-stone-800", body: "text-stone-700", soft: "text-stone-600", accent: "text-[#77591B]", line: TONE.light.divider, good: "text-emerald-700", skip: "text-amber-700" },
};

/** A card: white with a warm edge on cream, smoked glass on dark. */
export const storeCard: Record<StoreTone, string> = { dark: TONE.dark.card, light: TONE.light.card };

/** Every button's size: tall enough for a thumb. */
const size = "min-h-11 px-3.5 text-[14px] leading-tight sm:px-4";
/** Every button's shape, squared like the site's main buttons. Add a fill: storeOutline, storeInkFill or storeChosen. */
export const storeButton = `inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors ${size}`;
/** The quiet button. */
export const storeOutline: Record<StoreTone, string> = {
  dark: "border border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] text-[#f3ebdd] hover:border-[#c2a05a]/60",
  light: "border border-[#d6c8ab] bg-white text-[#14120e] hover:border-[#a4823a]",
};
/** The filled button on a cream band. */
export const storeInkFill = "bg-[#14120e] text-[#fff9ea] hover:bg-[#2a2620]";
/** The premium gold button, whole: where the eye should land, and nowhere else. */
export const storeGold = `${GOLD_PRIMARY_BUTTON_FILL} ${size}`;
/** "Yes, that one": a tool in the bag, a thing asked for. */
export const storeChosen: Record<StoreTone, string> = {
  dark: "border border-emerald-400/60 bg-emerald-400/10 text-emerald-100",
  light: "border border-emerald-700 bg-emerald-50 text-emerald-950",
};

export const storeLink: Record<StoreTone, string> = {
  dark: "rounded-sm font-semibold text-[#c2a05a] underline-offset-4 hover:text-[#e8d9ac] hover:underline",
  light: "rounded-sm font-semibold text-[#77591B] underline-offset-4 hover:text-[#14120e] hover:underline",
};
