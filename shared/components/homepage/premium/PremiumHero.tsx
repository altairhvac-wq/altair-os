import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ClipboardCheck, FlaskConical, GraduationCap, Laptop, Medal, Play, ShoppingCart, Users, Wrench, Zap } from "lucide-react";
import type { ShowcaseUnit } from "@/shared/lib/site/home-lab-showcase-build";
import { AP_BUTTON, AP_RING, AP_SURFACE, AP_TYPE, AP_WRAP } from "@/shared/lib/site/premium";
import { LabShowcase } from "./LabShowcase";

/**
 * The home page's first screen in the premium design (owner's redesign brief and mockups, 2026-12-27).
 *
 * Left, about 44% of the width: the gold-outlined label, the headline, one sentence, two buttons and four short
 * facts. Right, about 56%: the HVAC Lab as a working application (LabShowcase). Under both, one strip that names every
 * part of the site with a number counted from that part's own list.
 *
 * Below 1280 px wide the two halves stack and the words are centred, as in the brief's tablet and phone mockups.
 *
 * Every number and every fact is handed in by the page, which counts or reads it; nothing is typed here.
 */

export type HeroFact = { readonly Icon: LucideIcon; readonly top: string; readonly bottom: string };
export type EcosystemItem = { readonly Icon: LucideIcon; readonly href: string; readonly name: string; readonly detail: string; readonly track: string };

/** The gold line icons, named once so the page and this file agree. */
export const HERO_ICON = { veteran: Medal, technician: Wrench, training: GraduationCap, noAccount: Zap } as const;
export const ECOSYSTEM_ICON = { school: GraduationCap, lab: FlaskConical, exams: ClipboardCheck, fieldTools: Wrench, software: Laptop, store: ShoppingCart, directory: Users } as const;

export function PremiumHero({
  units,
  facts,
  ecosystem,
  labHref,
  secondary,
  phoneOffer,
}: {
  readonly units: readonly ShowcaseUnit[];
  readonly facts: readonly HeroFact[];
  readonly ecosystem: readonly EcosystemItem[];
  readonly labHref: string;
  /** The outlined button beside the main one. */
  readonly secondary: { readonly href: string; readonly label: string };
  /** On a phone, while the founding offer is open, the second button names the offer and what it is for. */
  readonly phoneOffer: { readonly href: string; readonly label: string } | null;
}) {
  return (
    <section data-hero className={`${AP_SURFACE.hero} pt-[5.25rem] sm:pt-[5.75rem]`}>
      <div className={`${AP_WRAP} grid items-center gap-9 pb-9 sm:pb-11 xl:grid-cols-[minmax(0,43fr)_minmax(0,57fr)] xl:gap-8`}>
        <div className="min-w-0 max-xl:mx-auto max-xl:flex max-xl:w-full max-xl:max-w-3xl max-xl:flex-col max-xl:items-center max-xl:text-center">
          <p className={AP_TYPE.pill}>For everyone in HVAC</p>
          <h1 className={`mt-4 sm:mt-5 ${AP_TYPE.h1} xl:!leading-[0.98]`}>
            Learn it. Practice it.
            <br />
            Run the shop.
          </h1>
          <p className={`mt-4 max-w-[36rem] text-pretty sm:mt-5 ${AP_TYPE.lead} xl:!leading-[1.45] min-[1500px]:!text-[1.25rem]`}>
            Free interactive training, real equipment labs, business tools, and software that runs the whole job, from the first call to the paid invoice.
          </p>
          {/* Side by side from 640 px up. Between 1280 and 1440 the left column is at its narrowest, so the two are a little tighter there. */}
          <div className="mt-6 flex w-full flex-col gap-3 sm:mt-7 sm:w-auto sm:flex-row sm:flex-wrap max-xl:sm:justify-center xl:flex-nowrap">
            <Link href={labHref} data-track="home-hero-lab" className={`${AP_BUTTON.primary} whitespace-nowrap xl:max-[1439px]:gap-2 xl:max-[1439px]:px-3 xl:max-[1439px]:text-[14.5px] ${AP_RING.dark}`}>
              <Play aria-hidden="true" className="h-[18px] w-[18px]" />
              Try the Free HVAC Simulator
              <ArrowRight aria-hidden="true" className="h-[18px] w-[18px]" />
            </Link>
            <Link href={secondary.href} data-track="home-hero-software" className={`${AP_BUTTON.outline} whitespace-nowrap xl:max-[1439px]:gap-2 xl:max-[1439px]:px-3 xl:max-[1439px]:text-[14.5px] ${phoneOffer ? "max-sm:hidden" : ""} ${AP_RING.dark}`}>
              {secondary.label}
              <ArrowRight aria-hidden="true" className="h-[18px] w-[18px]" />
            </Link>
            {phoneOffer ? (
              <Link href={phoneOffer.href} data-track="home-hero-offer" className={`${AP_BUTTON.outline} border-ap-gold/70 px-3 text-[15px] sm:hidden ${AP_RING.dark}`}>
                {phoneOffer.label}
              </Link>
            ) : null}
          </div>
          {/* Four across on every screen. On a phone each icon sits over its two words, so four fit a 350 px row. */}
          <ul data-hero-facts className="mt-6 grid w-full grid-flow-col auto-cols-fr sm:mt-7 sm:flex sm:w-auto max-xl:sm:justify-center">
            {facts.map((fact, i) => (
              <li key={fact.top + fact.bottom} className={`flex min-w-0 items-center gap-1 max-sm:flex-col max-sm:px-1 max-sm:text-center sm:gap-2.5 ${i === 0 ? "sm:pr-4" : `border-l sm:px-4 ${AP_SURFACE.ruleDark}`}`}>
                <fact.Icon aria-hidden="true" strokeWidth={1.6} className="h-[22px] w-[22px] shrink-0 text-ap-gold sm:h-7 sm:w-7 min-[94rem]:h-8 min-[94rem]:w-8" />
                <span className="text-[11px] font-medium leading-tight text-ap-text/90 sm:whitespace-nowrap sm:text-left sm:text-[13px] min-[94rem]:text-[14.5px]">
                  {fact.top}
                  <br />
                  {fact.bottom}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <LabShowcase units={units} />
      </div>

      {/* Every part of the site, each with a number from its own list. */}
      <nav aria-label="Everything on Altair" data-ecosystem className={`border-t ${AP_SURFACE.ruleDark}`}>
        <ul className={`${AP_WRAP} grid grid-cols-4 gap-y-4 py-5 sm:py-6 lg:grid-cols-7`}>
          {ecosystem.map((item, i) => (
            <li key={item.href} className={i % 7 === 0 ? "" : `lg:border-l ${AP_SURFACE.ruleDark}`}>
              <Link href={item.href} data-track={item.track} className={`group flex h-full flex-col items-center gap-1.5 rounded-md px-1.5 py-1 text-center ${AP_RING.dark}`}>
                <item.Icon aria-hidden="true" strokeWidth={1.5} className="h-7 w-7 text-ap-gold transition-colors group-hover:text-ap-gold-light sm:h-8 sm:w-8" />
                <span className="text-[12.5px] font-semibold leading-tight text-ap-text sm:text-[15px]">{item.name}</span>
                <span className="text-[11px] leading-tight text-ap-muted max-sm:hidden sm:text-[12.5px]">{item.detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
