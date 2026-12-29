"use client";

import Image from "next/image";
import { ArrowRight, Building2, GraduationCap, Settings } from "lucide-react";
import { artSrc } from "@/shared/lib/store/art";
import { listHref, openList } from "./openList";
import { RING, SERIF, WIDE } from "./look";

const STAGES = [
  { job: "start", art: "apprentice", icon: GraduationCap, title: "The Apprentice", who: "For HVAC students and people entering the trade.", focus: "Hand tools, electrical testing, safety, starter kits", cta: "Build My Starter Kit", alt: "Illustration: a young technician working on wiring inside a unit" },
  { job: "solo", art: "service", icon: Settings, title: "The Service Technician", who: "For residential and light commercial calls.", focus: "Electrical, refrigeration, airflow, everyday tools", cta: "Build My Service Kit", alt: "Illustration: a service technician reading a gauge manifold" },
  { job: "commercial", art: "pro", icon: Building2, title: "The Professional", who: "For commercial, refrigeration and advanced service.", focus: "Diagnostics, commercial equipment, precision testing", cta: "Build My Pro Kit", alt: "Illustration: a technician in a hard hat among rooftop units" },
] as const;

/** "Every technician starts somewhere." Three photographic doors (mockup 2), each opening its own short list below. */
export function CareerStages() {
  return (
    <section aria-labelledby="stages-title" className="bg-[#f4efe2] py-9 text-[#14120e] sm:py-11">
      <div className={WIDE}>
        <h2 id="stages-title" className={`${SERIF} text-[1.75rem] leading-[1.1] sm:text-[2.25rem]`}>Every technician starts somewhere.</h2>
        <p className="mt-1.5 text-[15.5px] leading-snug text-[#4a4436]">Find the right tools for where you are today, and where you&rsquo;re going next.</p>
        <ul className="mt-5 grid gap-3.5 md:grid-cols-3 lg:gap-4">
          {STAGES.map(({ job, art, icon: Icon, title, who, focus, cta, alt }) => (
            <li key={job}>
              <a href={listHref(job)} onClick={(e) => openList(job, e)} data-track={`store-stage-${job}`} className={`group relative flex aspect-[5/4] flex-col justify-end overflow-hidden rounded-xl border border-[#b8943f]/70 bg-[#0b0a08] shadow-[0_22px_44px_-26px_rgba(20,18,14,0.8)] sm:aspect-[4/3] md:aspect-[5/6] lg:aspect-[446/320] ${RING}`}>
                <Image src={artSrc(art)} alt={alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
                <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,rgba(9,8,6,0.97)_0%,rgba(9,8,6,0.86)_26%,rgba(9,8,6,0)_62%)]" />
                <span className="relative flex gap-3 p-4">
                  <Icon aria-hidden="true" className="mt-1 h-9 w-9 shrink-0 text-[#e2bd66]" strokeWidth={1.5} />
                  <span className="min-w-0 flex-1">
                    <span className={`${SERIF} block text-[1.3rem] leading-tight text-[#fbf7ec]`}>{title}</span>
                    <span className="mt-1 block text-[13.5px] leading-snug text-[#eee8da]">{who}</span>
                    <span className="mt-1 block text-[12px] leading-snug text-[#bfb49b]">{focus}</span>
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
