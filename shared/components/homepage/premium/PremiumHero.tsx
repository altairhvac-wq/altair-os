import type { ComponentType } from "react";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, GraduationCap, Play, Zap } from "lucide-react";
import type { ShowcaseUnit } from "@/shared/lib/site/home-lab-showcase-build";
import { CrossedTools, RankChevrons } from "./design-icons";
import { LabShowcase } from "./LabShowcase";
import css from "./home-premium.module.css";

/**
 * The top half of the home page's first screen, as the owner's designs draw it (2026-12-28).
 *
 * Desktop: the words on the left (label, headline, one sentence, two buttons, four short facts) and the HVAC Lab as a
 * working application on the right (LabShowcase). Tablet and phone: the words centred, then the window under them.
 * The sizes live in home-premium.module.css, measured off the designs.
 *
 * Every number and every fact is handed in by the page, which counts or reads it; nothing is typed here.
 */

export type HeroFact = { readonly Icon: ComponentType<{ readonly className?: string; readonly strokeWidth?: number }>; readonly top: string; readonly bottom: string };

/** The gold line icons, named once so the page and this file agree. */
export const HERO_ICON = { veteran: RankChevrons, technician: CrossedTools, training: GraduationCap, noAccount: Zap } as const;

export function PremiumHero({
  units,
  facts,
  labHref,
  secondary,
  phoneOffer,
}: {
  readonly units: readonly ShowcaseUnit[];
  readonly facts: readonly HeroFact[];
  readonly labHref: string;
  /** The outlined button beside the main one. */
  readonly secondary: { readonly href: string; readonly label: string };
  /** On a phone, while the founding offer is open, the second button names the offer and what it is for. */
  readonly phoneOffer: { readonly href: string; readonly label: string } | null;
}) {
  return (
    <section data-hero className={css.hero}>
      <div className={css.heroGrid}>
        <div className={css.copy}>
          <p className={css.pill}>For everyone in HVAC</p>
          <h1 className={css.headline}>
            <span>Learn it. Practice it.</span>{" "}
            <span>Run the shop.</span>
          </h1>
          <p className={css.lead}>Free interactive training, real equipment labs, business tools, and software that runs the whole job, from the first call to the paid invoice.</p>
          <div className={css.actions}>
            <Link href={labHref} data-track="home-hero-lab" className={css.primary}>
              <Play aria-hidden="true" strokeWidth={2.2} />
              Try the Free HVAC Simulator
              <ArrowRight aria-hidden="true" strokeWidth={2.4} />
            </Link>
            <Link href={secondary.href} data-track="home-hero-software" className={`${css.secondary} ${phoneOffer ? css.hideOnPhone : ""}`}>
              {secondary.label}
              <ArrowRight aria-hidden="true" />
            </Link>
            {phoneOffer ? (
              <Link href={phoneOffer.href} data-track="home-hero-offer" className={`${css.secondary} ${css.offer}`}>
                <BriefcaseBusiness aria-hidden="true" />
                {phoneOffer.label}
              </Link>
            ) : null}
          </div>
          <ul data-hero-facts className={css.facts}>
            {facts.map((fact) => (
              <li key={fact.top + fact.bottom}>
                <fact.Icon strokeWidth={1.6} />
                <span>
                  {fact.top}
                  <br />
                  {fact.bottom}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className={css.stage}>
          <LabShowcase units={units} />
        </div>
      </div>
    </section>
  );
}
