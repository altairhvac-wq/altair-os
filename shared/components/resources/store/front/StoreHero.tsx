import Image from "next/image";
import { ArrowRight, BookOpen, Clock3, ShieldCheck, Star } from "lucide-react";
import { BagLink } from "@/shared/components/resources/store/StoreBag";
import { artSrc } from "@/shared/lib/store/art";
import { EYEBROW, GOLD, OUTLINE, SERIF, WIDE } from "./look";

const TRUST = [
  { icon: ShieldCheck, words: "Technician curated" },
  { icon: Clock3, words: "10 years of HVAC experience" },
  { icon: BookOpen, words: "Independent buying guidance" },
  { icon: Star, words: "Veteran owned" },
] as const;

/**
 * The first screen (mockup 2): the headline on the left, the bench with the tool bag filling the right. The picture is
 * the meaningful half of the screen, never a small image in a card. On a phone it sits above the words.
 */
export function StoreHero() {
  return (
    <section aria-labelledby="store-title" className="relative isolate overflow-hidden bg-[#0b0a08] pt-16 lg:pt-[4.75rem]">
      <div className="relative h-[15rem] sm:h-80 lg:absolute lg:inset-y-0 lg:right-0 lg:top-[4.75rem] lg:h-auto lg:w-[68%]">
        <Image
          src={artSrc("hero")}
          alt="Illustration: a technician's tool bag on a workbench with a meter, a gauge manifold, hoses and a vacuum pump"
          fill
          preload
          sizes="(min-width: 1024px) 68vw, 100vw"
          className="object-cover object-[68%_50%] lg:object-[78%_50%]"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,#0b0a08_0%,transparent_34%)] lg:bg-[linear-gradient(90deg,#0b0a08_0%,rgba(11,10,8,0.55)_10%,rgba(11,10,8,0)_30%),linear-gradient(0deg,rgba(11,10,8,0.55)_0%,transparent_22%)]" />
      </div>

      <div className={`${WIDE} relative pb-6 lg:pb-6 lg:pt-7`}>
        <div className="max-w-[40rem]">
          <p className={EYEBROW}>
            Altair Tool Store <span aria-hidden="true">&middot;</span> Built for the trade
          </p>
          <h1 id="store-title" className={`${SERIF} mt-2.5 text-[2.45rem] leading-[1.02] text-[#fbf7ec] sm:text-[3.5rem] lg:text-[4rem] xl:text-[4.5rem]`}>
            <span className="block">The Right Tools.</span>
            <span className="block">
              The <span className="text-[#f1d58b]">First Time.</span>
            </span>
          </h1>
          <p className="mt-3 max-w-[30rem] text-[16px] leading-relaxed text-[#eee8da] sm:text-[17px]">
            Stop guessing what belongs in your tool bag. Get technician-curated HVAC tool recommendations based on your experience, specialty and budget.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <a href="#builder" data-track="store-hero-build" className={`${GOLD} sm:min-h-[3.25rem] sm:px-6`}>
              Build My Tool Bag <ArrowRight aria-hidden="true" className="hidden h-4 w-4 shrink-0 sm:block" />
            </a>
            <a href="#shelf" data-track="store-hero-all" className={`${OUTLINE} sm:min-h-[3.25rem] sm:px-6`}>
              Shop All Tools
            </a>
            <span className="col-span-2 sm:ml-2">
              <BagLink />
            </span>
          </div>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-6">
            {TRUST.map(({ icon: Icon, words }) => (
              <li key={words} className="flex items-center gap-2 text-[12.5px] font-semibold leading-tight text-[#f3ecdb]">
                <Icon aria-hidden="true" className="h-6 w-6 shrink-0 text-[#e2bd66]" strokeWidth={1.6} />
                <span className="sm:max-w-[7.5rem]">{words}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
