import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BookOpen, ChartNoAxesColumn, FlaskConical, GraduationCap, Laptop, ListChecks, ShoppingCart, Users } from "lucide-react";
import { CrossedTools } from "./design-icons";
import css from "./home-premium.module.css";

/**
 * "The Altair Ecosystem": the half of the owner's design that sends each visitor the right way (2026-12-28: "It makes
 * everything simple and helps guide the user to find where they need to go").
 *
 * Three cards, one each for students, technicians and business owners, each with a picture, one sentence and one
 * button; then one row naming the places, each with a number counted from that place's own list. On a computer it all
 * shares the first screen with the headline and the Lab window.
 *
 * The three pictures are cut from the owner's design while he decides how to replace them (his own photographs, or new
 * ones made at full size). The laptop's screen is a real capture of the software's dispatch board.
 */

export type EcosystemCard = {
  readonly id: "students" | "technicians" | "owners";
  readonly who: string;
  readonly text: string;
  /** The phone design's shorter sentence, for three cards side by side. */
  readonly shortText: string;
  readonly picture: { readonly src: string; readonly alt: string };
  readonly cta: { readonly href: string; readonly label: string };
};

export type EcosystemPlace = {
  readonly id: "school" | "lab" | "exams" | "store" | "software" | "directory";
  readonly href: string;
  readonly name: string;
  /** What the narrow screens call it, where the full name does not fit under an icon. */
  readonly short?: string;
  readonly detail: string;
};

const CARD_ICON: Readonly<Record<EcosystemCard["id"], (className: string) => ReactNode>> = {
  students: (className) => <GraduationCap aria-hidden="true" strokeWidth={1.6} className={className} />,
  technicians: (className) => <CrossedTools className={className} />,
  owners: (className) => <ChartNoAxesColumn aria-hidden="true" strokeWidth={2} className={className} />,
};

const PLACE_ICON = { school: BookOpen, lab: FlaskConical, exams: ListChecks, store: ShoppingCart, software: Laptop, directory: Users } as const;
/** How wide each place's cell is in the design's ribbon, so the dividers fall where it draws them. */
const PLACE_WIDTH = { school: 245, lab: 261, exams: 273, store: 203, software: 283, directory: 278 } as const;

const TAGLINE = ["Train", "Practice", "Certify (exam prep)", "Buy tools", "Run your business"] as const;

export function HomeEcosystem({ cards, places }: { readonly cards: readonly EcosystemCard[]; readonly places: readonly EcosystemPlace[] }) {
  return (
    <div className={css.eco} data-ecosystem>
      <section aria-labelledby="home-paths" data-paths className={css.cream}>
        <div className={css.inner}>
          <h2 id="home-paths" className={css.title}>
            <span className={css.wide}>The Altair Ecosystem</span>
            <span className={css.narrow}>Start where you fit.</span>
          </h2>
          <ul className={css.tagline}>
            {TAGLINE.map((word) => (
              <li key={word} className="uppercase">
                {word}
              </li>
            ))}
          </ul>
          <ul className={css.cards}>
            {cards.map((card) => (
              <li key={card.id}>
                <Link href={card.cta.href} data-track={`home-path-${card.id}`} data-path={card.id} className={css.card}>
                  <span className={css.photo}>
                    <Image src={card.picture.src} alt={card.picture.alt} fill sizes="(min-width: 1280px) 17vw, 14rem" quality={90} />
                  </span>
                  <span className={css.body}>
                    {CARD_ICON[card.id](css.icon)}
                    <span className={css.who}>{card.who}</span>
                    <span className={`${css.what} ${css.whatFull}`}>{card.text}</span>
                    <span className={`${css.what} ${css.whatShort}`}>{card.shortText}</span>
                    <span className={css.go}>
                      <span className={css.goWords}>{card.cta.label}</span>
                      <ArrowRight aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <nav aria-label="Everything on Altair" data-places className={css.places}>
        <div className={css.placesHead}>
          <p className={css.placesTitle}>The Altair Ecosystem</p>
          <p className={css.placesTag}>TRAIN • PRACTICE • TOOLS • SOFTWARE • GROW</p>
        </div>
        <ul className={css.ribbon}>
          {places.map((place) => {
            const Icon = PLACE_ICON[place.id];
            return (
              <li key={place.id} className={place.id === "directory" ? css.deskOnly : undefined} style={{ ["--w" as string]: PLACE_WIDTH[place.id] }}>
                <Link href={place.href} data-track={`home-eco-${place.id}`} className={css.place}>
                  <Icon aria-hidden="true" strokeWidth={1.6} />
                  <span>
                    <span className={css.placeName}>
                      <span className={css.placeFull}>{place.name}</span>
                      <span className={css.placeShort}>{place.short ?? place.name}</span>
                    </span>
                    <span className={css.placeDetail}>{place.detail}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
