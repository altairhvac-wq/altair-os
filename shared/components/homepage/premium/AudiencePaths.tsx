import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AP_BUTTON, AP_RING, AP_SURFACE, AP_TYPE, AP_WRAP } from "@/shared/lib/site/premium";

/**
 * "Find your path on Altair.": three cards on cream, one for each kind of visitor (owner's redesign brief, 2026-12-27).
 *
 * The brief's mockups put a photograph of a person in each card. Those photographs were drawn by an AI, and the brief
 * itself says "Use real assets or properly licensed imagery", so each card shows something real instead: the School's
 * own front page, one of the Lab's own equipment views (not the furnace again), and the software's dispatch board.
 * When the owner has real photographs they go in `picture` and nothing else changes.
 */

export type AudiencePath = {
  readonly id: string;
  /** "For students" */
  readonly who: string;
  readonly headline: string;
  readonly text: string;
  readonly picture: { readonly src: string; readonly alt: string; readonly width: number; readonly height: number; /** Which part of the picture to keep when it is cropped to the card. */ readonly position?: string };
  readonly links: readonly { readonly href: string; readonly label: string }[];
  readonly cta: { readonly href: string; readonly label: string };
};

export function AudiencePaths({ paths }: { readonly paths: readonly AudiencePath[] }) {
  return (
    <section aria-labelledby="home-paths" data-paths className={`${AP_SURFACE.cream} py-10 sm:py-14`}>
      <div className={AP_WRAP}>
        <div className="grid items-end gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
          <div>
            <p className={`${AP_TYPE.eyebrow} text-ap-gold-dark`}>Built for the HVAC community</p>
            <h2 id="home-paths" className={`mt-2 ${AP_TYPE.h2} text-ap-ink`}>
              Find your path on Altair.
            </h2>
          </div>
          <p className="max-w-2xl text-[15px] leading-relaxed text-[#4b463a] sm:text-[1.05rem]">
            Whether you are learning the trade, working in the field or running a business, Altair gives you the training, the tools and the software to go further.
          </p>
        </div>

        <ul className="mt-6 grid gap-4 sm:mt-8 lg:grid-cols-3 lg:gap-5">
          {paths.map((path) => (
            <li key={path.id} data-path={path.id} className={`${AP_SURFACE.card} ${AP_SURFACE.cardHover} grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3.5 p-3 sm:grid-cols-[10.5rem_minmax(0,1fr)] sm:gap-5 sm:p-4`}>
              <Link href={path.cta.href} data-track={`home-path-${path.id}-picture`} tabIndex={-1} aria-hidden="true" className="relative block min-h-[8.5rem] overflow-hidden rounded-xl bg-ap-bg sm:min-h-[11.5rem]">
                <Image src={path.picture.src} alt="" width={path.picture.width} height={path.picture.height} sizes="(min-width: 640px) 11rem, 7rem" quality={90} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: path.picture.position ?? "center" }} />
              </Link>
              <div className="flex min-w-0 flex-col py-0.5">
                <p className={`${AP_TYPE.eyebrow} text-[10.5px] text-ap-gold-dark`}>{path.who}</p>
                <h3 className={`mt-1 ${AP_TYPE.h3} text-ap-ink`}>{path.headline}</h3>
                <p className="mt-1.5 text-[13.5px] leading-snug text-[#4b463a] sm:text-[14.5px] sm:leading-relaxed">{path.text}</p>
                <ul className="mt-2.5 flex flex-wrap gap-1.5 max-sm:hidden">
                  {path.links.map((link) => (
                    <li key={link.href + link.label}>
                      <Link href={link.href} data-track={`home-path-${path.id}`} className={`inline-flex min-h-8 items-center rounded-md border border-[#e0d3b8] bg-white/70 px-2.5 text-[12.5px] font-medium text-[#3a3528] transition-colors hover:border-ap-gold-dark hover:text-ap-ink ${AP_RING.light}`}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-3">
                  <Link href={path.cta.href} data-track={`home-path-${path.id}-cta`} className={`${AP_BUTTON.onCream} max-sm:min-h-10 max-sm:px-3.5 max-sm:text-[13.5px] ${AP_RING.light}`}>
                    {path.cta.label}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
