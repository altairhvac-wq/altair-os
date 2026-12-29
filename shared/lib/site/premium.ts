/**
 * The Altair premium design system for the public site (owner's redesign brief, 2026-12-27).
 *
 * ============ WHAT THIS IS ============
 * "Create a reusable design system that can eventually be applied across our entire ecosystem... reusable design
 * tokens for typography, spacing, colors, buttons, cards, borders and shadows."
 *
 *   - The colours are tokens in app/globals.css (`--color-ap-*`), so they exist as utilities: bg-ap-bg, text-ap-gold,
 *     border-ap-gold/40 and so on.
 *   - The heading face is the `font-ap-display` utility (shared/lib/site/premium-font.ts).
 *   - This file is the recipes built from those tokens: one class string per kind of thing, so a button on the home
 *     page and a button in the HVAC Lab are the same button.
 *
 * Every value is a complete class string so Tailwind can see it. The brief's limits are kept in the recipes
 * themselves: one gold, a fine border, a restrained shadow; no glass, no heavy glow, no corner rounder than 2xl.
 *
 * The older bands (shared/lib/site/bands.ts) stay for the pages that have not moved over yet.
 */

/** Type. Headings are the serif; everything a person operates (menus, buttons, readings) is the sans. */
export const AP_TYPE = {
  /** The one headline of a page. Sized by the screen, so it is dominant on a desktop and still two lines on a phone. */
  /**
   * Weight 800 with slightly tight spacing is the mockups' headline (measured 2026-12-27: "Learn it. Practice it." is
   * 8.72 em wide this way, 610 px at 70 px, against about 605 px in the mockup). The size follows the screen so those
   * two sentences stay on ONE line in the hero's left column at every desktop width, and on a phone.
   */
  h1: "font-ap-display font-extrabold leading-[1.04] tracking-[-0.02em] text-ap-text text-[clamp(2.3rem,4.25vw,4.3rem)]",
  /** A section's heading. */
  h2: "font-ap-display font-semibold leading-[1.1] tracking-[-0.01em] text-[clamp(1.75rem,3vw,2.6rem)]",
  /** A card's heading. */
  h3: "font-ap-display font-semibold leading-[1.15] tracking-[-0.005em] text-[1.4rem] sm:text-[1.55rem]",
  /** The small capitals over a heading. */
  eyebrow: "text-[11.5px] font-semibold uppercase tracking-[0.2em]",
  /** The gold-outlined label over the page's headline. */
  pill: "inline-flex items-center rounded-full border border-ap-gold/70 px-4 py-1.5 text-[11.5px] font-semibold uppercase tracking-[0.22em] text-ap-gold-light",
  lead: "text-[1.05rem] leading-[1.6] text-ap-text/85 sm:text-[1.15rem]",
} as const;

const ringDark = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ap-gold-light/80 focus-visible:ring-offset-2 focus-visible:ring-offset-ap-bg";
const ringLight = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ap-gold-dark/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ap-cream";

export const AP_RING = { dark: ringDark, light: ringLight } as const;

const goldFill =
  "bg-[linear-gradient(180deg,#f2d58a_0%,#ddb960_42%,#c39a45_100%)] text-ap-ink ring-1 ring-inset ring-ap-gold-dark/55 shadow-[inset_0_1px_0_rgba(255,249,228,0.7),0_12px_28px_-16px_rgba(212,175,88,0.6)] transition-[filter,transform] duration-200 hover:brightness-[1.06] active:translate-y-px motion-reduce:transition-none";

/** Buttons. One primary per screen; the outline is the second choice beside it. */
export const AP_BUTTON = {
  primary: `inline-flex min-h-[3.25rem] items-center justify-center gap-2.5 rounded-lg px-6 text-[1rem] font-semibold ${goldFill}`,
  primarySmall: `inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-[13.5px] font-semibold ${goldFill}`,
  /** On a dark ground. */
  outline: "inline-flex min-h-[3.25rem] items-center justify-center gap-2.5 rounded-lg border border-ap-text/40 px-6 text-[1rem] font-semibold text-ap-text transition-colors duration-200 hover:border-ap-gold hover:text-ap-gold-light motion-reduce:transition-none",
  outlineSmall: "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-ap-text/40 px-4 text-[13.5px] font-semibold text-ap-text transition-colors duration-200 hover:border-ap-gold hover:text-ap-gold-light motion-reduce:transition-none",
  /** The gold button on a cream card (a little flatter, so three in a row do not shout). */
  onCream: `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-[14.5px] font-semibold ${goldFill}`,
} as const;

/** Surfaces. */
export const AP_SURFACE = {
  /** The page's dark ground, with one soft warm light behind whatever sits on the right. */
  hero: "relative isolate bg-ap-bg bg-[radial-gradient(48%_60%_at_74%_38%,rgba(212,175,88,0.18)_0%,rgba(212,175,88,0.05)_48%,transparent_76%),radial-gradient(30%_46%_at_18%_26%,rgba(176,128,52,0.13)_0%,transparent_70%)]",
  dark: "bg-ap-bg text-ap-text",
  dark2: "bg-ap-bg-2 text-ap-text",
  cream: "bg-[linear-gradient(180deg,#f7f2e8_0%,#f3ecdd_100%)] text-ap-ink",
  /** A raised panel on the dark ground: the application window, a menu. Fine gold edge, deep shadow, a little light. */
  panel:
    "rounded-2xl border border-ap-gold/75 bg-[#0d0f0c] shadow-[0_0_0_1px_rgba(212,175,88,0.14),0_34px_80px_-34px_rgba(0,0,0,0.95),0_0_74px_-16px_rgba(212,175,88,0.46)]",
  /** A quieter raised block inside a panel. */
  inset: "rounded-xl border border-ap-text/12 bg-ap-surface/80",
  /** A card on cream. */
  card: "rounded-2xl border border-[#e3d7bf] bg-[linear-gradient(180deg,#fffdf8_0%,#f8f1e3_100%)] shadow-[0_1px_2px_rgba(21,21,16,0.05),0_18px_40px_-28px_rgba(110,82,28,0.45)]",
  cardHover: "transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ap-gold hover:shadow-[0_22px_46px_-26px_rgba(110,82,28,0.55)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
  /** Hairlines. */
  ruleDark: "border-ap-text/12",
  ruleCream: "border-[#e3d7bf]",
} as const;

/** The widest a page's content runs, and its side padding. Wider than the old 80rem column: the brief's mockups fill a desktop. */
export const AP_WRAP = "mx-auto w-full max-w-[99rem] px-5 sm:px-8 xl:px-12";
