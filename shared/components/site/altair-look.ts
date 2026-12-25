/**
 * ============ THE TOOL STORE'S LOOK ============
 * Written for the tool store (owner, 2026-12-25: "luxury with simplicity"): a light ground, one ink, one brass accent,
 * hairlines instead of shadows, pill buttons, the serif display face for the one big line, and nothing that pops up or
 * counts down.
 *
 * This is NOT the look for landing and hub pages. Those use the dark, warm-cream and premium-gold bands in
 * shared/lib/site/bands.ts. A home page built with these strings was turned down by the owner the same day: "it
 * downgraded the colors we were using and now is a lot of white on the pages."
 *
 * Pure strings, so server and client components can both use them.
 */
export const storeRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
export const storeDisplay = "font-[family-name:var(--font-altair-display)] font-normal tracking-[-0.01em] text-[#0A0A0A]";
export const storeTitle = `${storeDisplay} text-[2rem] leading-[1.08] sm:text-[2.6rem]`;
export const storeEyebrow = "text-[11.5px] font-semibold uppercase tracking-[0.14em]";
export const storeCard = "rounded-2xl border border-stone-200 bg-white";
export const storePill = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors sm:px-4";
export const storeOutline = "border border-stone-300 bg-white text-stone-900 hover:border-stone-900";
export const storeLink = "rounded-sm font-semibold text-[#77591B] underline-offset-4 hover:underline";
