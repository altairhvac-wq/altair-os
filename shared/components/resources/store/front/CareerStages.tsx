"use client";

import Image from "next/image";
import { ArrowRight, Building2, GraduationCap, Settings } from "lucide-react";
import { artSrc } from "@/shared/lib/store/art";
import { listHref, openList } from "./openList";
import { RING, SERIF, TOP } from "./look";

const STAGES = [
  { job: "start", art: "apprentice", icon: GraduationCap, title: "The Apprentice", line: "Start strong with the right tools.", cta: "Shop Starter Kits", alt: "Illustration: a young technician working on wiring inside a unit" },
  { job: "solo", art: "service", icon: Settings, title: "The Service Tech", line: "Get the tools you use every day.", cta: "Shop Service Tools", alt: "Illustration: a service technician reading a gauge manifold" },
  { job: "commercial", art: "pro", icon: Building2, title: "The Professional", line: "Advanced tools for complex jobs.", cta: "Shop Pro Equipment", alt: "Illustration: a technician in a hard hat among rooftop units" },
] as const;

/**
 * Three photographic doors right under the hero (mockup 2), each opening its own short list below. The brief's title,
 * "Every technician starts somewhere.", is there for screen readers only: the owner found a band with it too tall
 * ("we don't need that to be so prominent", 2026-12-28).
 */
export function CareerStages() {
  return (
    <section aria-labelledby="stages-title" className="border-t border-[#c9a34e]/35 bg-[#0b0a08] py-4 sm:py-5">
      <div className={TOP}>
        <h2 id="stages-title" className="sr-only">Every technician starts somewhere.</h2>
        <ul className="grid gap-3 md:grid-cols-3 lg:gap-4">
          {STAGES.map(({ job, art, icon: Icon, title, line, cta, alt }) => (
            <li key={job}>
              <a href={listHref(job)} onClick={(e) => openList(job, e)} data-track={`store-stage-${job}`} className={`group relative flex aspect-[16/11] flex-col justify-end overflow-hidden rounded-xl border border-[#c9a34e]/60 bg-[#0b0a08] hover:border-[#f1d58b] sm:aspect-[16/10] md:aspect-[5/6] lg:aspect-[446/296] ${RING}`}>
                <Image src={artSrc(art)} alt={alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
                <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,rgba(9,8,6,0.97)_0%,rgba(9,8,6,0.86)_26%,rgba(9,8,6,0)_62%)]" />
                <span className="relative flex items-center gap-3.5 p-4 md:max-lg:p-3 lg:p-5">
                  <Icon aria-hidden="true" className="h-10 w-10 shrink-0 text-[#e2bd66] md:max-lg:hidden xl:h-14 xl:w-14" strokeWidth={1.4} />
                  <span className="min-w-0 flex-1">
                    <span className={`${SERIF} block text-[1.45rem] leading-tight md:max-lg:text-[1.15rem] text-[#fbf7ec]`}>{title}</span>
                    <span className="mt-1 block text-[14.5px] leading-snug text-[#eee8da]">{line}</span>
                    <span className="mt-2.5 inline-flex items-center gap-2 text-[14px] font-bold text-[#f1d58b]">
                      {cta} <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
                    </span>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
