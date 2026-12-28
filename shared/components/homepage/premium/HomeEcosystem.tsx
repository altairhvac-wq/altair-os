import Image, { getImageProps } from "next/image";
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
 * The students' and technicians' pictures are cut from the owner's design until they are replaced (their own photographs,
 * or new ones made at full size). The business owners' picture is the owner's own choice (2026-12-28: a computer with a
 * phone in front of it; it is there to appeal to the visitor, not to document a screen). Its screens are part of the
 * artwork, not captures of the app. It comes in two cuts, because the computer card's frame is nearly square and the
 * tablet's is a wide strip.
 */

export type EcosystemCard = {
  readonly id: "students" | "technicians" | "owners";
  readonly who: string;
  readonly text: string;
  /** The phone design's shorter sentence, for three cards side by side. */
  readonly shortText: string;
  /** `wideSrc` is a second cut of the same picture for the tablet's wide strip, where one cut cannot serve both. */
  readonly picture: { readonly src: string; readonly alt: string; readonly wideSrc?: string };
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

function CardPicture({ picture }: { readonly picture: EcosystemCard["picture"] }) {
  const common = { alt: picture.alt, fill: true, sizes: "(min-width: 1280px) 17vw, 14rem", quality: 90 } as const;
  if (!picture.wideSrc) return <Image {...common} src={picture.src} alt={picture.alt} />;
  const { props: computer } = getImageProps({ ...common, src: picture.src });
  const { props: strip } = getImageProps({ ...common, src: picture.wideSrc });
  return (
    <picture>
      <source media="(min-width: 1280px)" srcSet={computer.srcSet} sizes={computer.sizes} />
      <img {...strip} alt={picture.alt} />
    </picture>
  );
}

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
                    <CardPicture picture={card.picture} />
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
