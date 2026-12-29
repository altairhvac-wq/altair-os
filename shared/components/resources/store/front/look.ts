/**
 * The storefront's look (owner's four mockups, 2026-12-28): the home page's own two faces (Source Serif for headlines,
 * Inter Tight for words), obsidian and warm graphite, brushed gold, ivory. The faces are declared by the wrapper in
 * app/(marketing)/tools/page.tsx (premiumHeading.variable and premiumUi.variable).
 */
export const SERIF = "font-[family-name:var(--font-altair-heading)] font-bold";
export const SANS = "font-[family-name:var(--font-altair-ui)]";
export const WIDE = "mx-auto w-full max-w-[86rem] px-4 sm:px-8";
/** The cards and tiles under the hero run nearly edge to edge, as mockup 2 draws them. */
export const TOP = "mx-auto w-full max-w-[92rem] px-4 sm:px-6 lg:px-10";

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1d58b] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0a08]";
export const RING = ring;

export const GOLD_FILL = `inline-flex items-center justify-center gap-2.5 rounded-lg bg-[linear-gradient(180deg,#fbe29a_0%,#edc666_46%,#d2a343_100%)] font-bold text-[#17140a] shadow-[inset_0_1px_0_rgba(255,248,220,0.8),0_10px_28px_-12px_rgba(232,182,84,0.75)] hover:brightness-105 ${ring}`;
export const GOLD = `${GOLD_FILL} min-h-12 px-5 text-[15px]`;
export const OUTLINE = `inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg border border-[#c9a34e]/70 px-5 text-[15px] font-bold text-[#f6ecd2] hover:border-[#f1d58b] hover:bg-[#c9a34e]/10 ${ring}`;
export const EYEBROW = "text-[12px] font-bold uppercase tracking-[0.18em] text-[#f1d58b]";
