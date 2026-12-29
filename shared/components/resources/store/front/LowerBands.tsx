import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, CirclePlay, FlaskConical, ShieldCheck, ShoppingCart } from "lucide-react";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import { AltairWordmark } from "@/shared/components/homepage/premium/AltairWordmark";
import { artSrc } from "@/shared/lib/store/art";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { GOLD, OUTLINE, SERIF, WIDE } from "./look";

const HALVES = [
  { title: "Tool Buying Guides", line: "Know what you are paying for before you buy it.", cta: "Explore Guides", href: "#guides", art: "cat-books", icon: BookOpen, track: "store-split-guides" },
  { title: "Watch Free Lessons", line: "See how the equipment works before you buy for it.", cta: "View Videos", href: SCHOOL_PATH, art: "cat-meters", icon: CirclePlay, track: "store-school" },
] as const;

const PROMISES = [
  { icon: ShoppingCart, words: "Links straight to the shop" },
  { icon: ShieldCheck, words: "Curated by an HVAC tech" },
  { icon: BookOpen, words: "Free buying guides" },
  { icon: FlaskConical, words: "Practice free in the HVAC Lab", href: HVAC_LAB_PATH },
] as const;

/** Guides and lessons side by side, then the four promises on one strip (mockups 1 and 2). */
export function GuidesAndPromises() {
  return (
    <>
      <section aria-label="Guides and lessons" className="grid border-t border-[#c9a34e]/30 bg-[#0b0a08] md:grid-cols-2">
        {HALVES.map(({ title, line, cta, href, art, icon: Icon, track }) => (
          <div key={title} className="relative isolate overflow-hidden border-b border-[#c9a34e]/30 md:odd:border-r">
            <div className="absolute inset-y-0 right-0 -z-10 w-[48%] opacity-70">
              <Image src={artSrc(art)} alt="" fill sizes="(min-width: 768px) 24vw, 48vw" className="object-cover" />
              <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#0b0a08_0%,rgba(11,10,8,0.25)_70%)]" />
            </div>
            <div className="mx-auto flex max-w-[34rem] items-center gap-4 px-4 py-6 sm:gap-5 sm:px-8">
              <Icon aria-hidden="true" className="h-11 w-11 shrink-0 text-[#e2bd66]" strokeWidth={1.3} />
              <div>
                <h2 className={`${SERIF} text-[1.35rem] leading-tight text-[#fbf7ec] sm:text-[1.55rem]`}>{title}</h2>
                <p className="mt-1 text-[14px] leading-snug text-[#e4ddcc]">{line}</p>
                <Link href={href} data-track={track} className={`${GOLD} mt-3 min-h-11 px-4 text-[14px]`}>
                  {cta} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </section>
      <section aria-label="What you can count on" className="border-b border-[#c9a34e]/30 bg-[#100f0c]">
        <ul className={`${WIDE} grid grid-cols-2 gap-x-4 gap-y-4 py-5 lg:grid-cols-4`}>
          {PROMISES.map((p) => {
            const Icon = p.icon;
            const inner = (
              <>
                <Icon aria-hidden="true" className="h-7 w-7 shrink-0 text-[#e2bd66]" strokeWidth={1.5} />
                <span>{p.words}</span>
              </>
            );
            const row = "flex min-h-11 items-center gap-3 text-[13.5px] font-semibold leading-snug text-[#f3ecdb] lg:justify-center";
            return (
              <li key={p.words}>
                {"href" in p ? (
                  <Link href={p.href} data-track="store-lab" className={`${row} hover:text-[#f1d58b]`}>{inner}</Link>
                ) : (
                  <span className={row}>{inner}</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

/** The last band (mockup 1): rooftop units at sunset on the left, the words in the middle, the Altair mark on the right. */
export function FinalCta() {
  return (
    <section aria-labelledby="final-title" className="relative isolate overflow-hidden border-t border-[#c9a34e]/35 bg-[#0b0a08]">
      <div className="absolute inset-0 -z-10 md:right-auto md:w-[42%]">
        <Image src={artSrc("final")} alt="" fill sizes="(min-width: 768px) 42vw, 100vw" className="object-cover object-[22%_55%]" />
        <span aria-hidden="true" className="absolute inset-0 bg-[rgba(9,8,6,0.55)] md:bg-[linear-gradient(90deg,rgba(9,8,6,0)_55%,#0b0a08_100%)]" />
      </div>
      <div className={`${WIDE} grid items-center gap-6 py-10 text-center md:grid-cols-[1fr_minmax(0,34rem)_1fr] sm:py-12`}>
        <div className="md:col-start-2">
          <h2 id="final-title" className={`${SERIF} text-[1.85rem] leading-[1.1] text-[#fbf7ec] sm:text-[2.35rem]`}>Equip Yourself with Confidence</h2>
          <p className="mt-2.5 text-[15.5px] text-[#eee8da]">Get the right tools. Do the job right.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <a href="#shelf" data-track="store-final-shop" className={`${GOLD} min-h-[3.25rem] px-7`}>
              Start Shopping Today <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
            <Link href={HVAC_LAB_PATH} data-track="store-lab" className={`${OUTLINE} min-h-[3.25rem]`}>
              <FlaskConical aria-hidden="true" className="h-4 w-4" /> Practice in the HVAC Lab
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="flex flex-col items-center gap-2 text-[#e2bd66] md:justify-self-end">
          <AltairLogo variant="gold" size="lg" showWordmark={false} className="h-16 w-16" />
          <span className="text-[1.9rem]"><AltairWordmark /></span>
          <span className="text-[10px] font-bold tracking-[0.34em]">HVAC OPERATING SYSTEM</span>
        </div>
      </div>
    </section>
  );
}
