"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calculator, Gamepad2, PlayCircle } from "lucide-react";
import { useState } from "react";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { pictureOf, type StoreCard, TierMark } from "@/shared/components/resources/store/StoreParts";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeJobLabel } from "@/shared/lib/store/analytics";
import { ART_NOTE, artSrc, toolArtSrc } from "@/shared/lib/store/art";
import { SERVICE_CALLS } from "@/shared/lib/store/calls";
import { jobById } from "@/shared/lib/store/jobs";
import { toolPath } from "@/shared/lib/store/paths";
import { EYEBROW, RING, SERIF, WIDE } from "./look";

const LINK = `inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#c9a34e]/35 bg-[#14130f] px-3.5 text-[13.5px] font-semibold text-[#f3ecdb] hover:border-[#f1d58b] ${RING}`;

/**
 * "What are you working on today?" (the brief's Phase 7): ten photographic cards; picking one shows its tools right
 * under them, with a free place to practice it. All ten lists are in the page, so search engines and a browser without
 * script see them.
 */
export function ServiceCalls({ items, lessons }: { readonly items: readonly StoreCard[]; readonly lessons: Readonly<Record<string, { readonly title: string; readonly href: string }>> }) {
  const [picked, setPicked] = useState<string>(SERVICE_CALLS[0].id);
  const pick = (id: string, job: string) => {
    setPicked(id);
    trackEngagement("calculator_used", storeJobLabel(job));
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Only when the list is off the screen: on a phone the cards are five rows tall.
    requestAnimationFrame(() => document.getElementById("call-list")?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }));
  };

  return (
    <section aria-labelledby="calls-title" id="calls" className="scroll-mt-20 border-t border-[#c9a34e]/35 bg-[#0d0c09] py-10 sm:py-12">
      <div className={WIDE}>
        <p className={EYEBROW}>By the service call</p>
        <h2 id="calls-title" className={`${SERIF} mt-2 text-[1.9rem] leading-[1.08] text-[#fbf7ec] sm:text-[2.4rem]`}>What are you working on today?</h2>
        <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-5">
          {SERVICE_CALLS.map((c) => {
            const on = c.id === picked;
            return (
              <li key={c.id}>
                <button type="button" aria-pressed={on} aria-controls="call-list" data-call={c.id} onClick={() => pick(c.id, c.job)} className={`group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-xl border text-left ${on ? "border-[#f1d58b] ring-2 ring-[#e2bd66]" : "border-[#c9a34e]/40 hover:border-[#f1d58b]"} ${RING}`}>
                  <Image src={artSrc(c.art)} alt="" fill sizes="(min-width: 768px) 20vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none" />
                  <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,rgba(9,8,6,0.95)_0%,rgba(9,8,6,0.6)_32%,rgba(9,8,6,0)_65%)]" />
                  <span className={`${SERIF} relative p-2.5 text-[1.02rem] leading-tight text-[#fbf7ec] sm:p-3 sm:text-[1.1rem]`}>{c.title}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div id="call-list" className="mt-4 scroll-mb-4 scroll-mt-20">
          {SERVICE_CALLS.map((c) => {
            const job = jobById(c.job)!;
            return (
              <div key={c.id} hidden={c.id !== picked} data-call-list={c.id} className="rounded-xl border border-[#c9a34e]/40 bg-[#0b0a08] p-4 sm:p-5">
                <h3 className={`${SERIF} text-[1.4rem] leading-tight text-[#fbf7ec]`}>{c.title}: what to bring, in order</h3>
                <p className="mt-1.5 max-w-[52rem] text-[14.5px] leading-relaxed text-[#d9d2c2]">{job.answer}</p>
                <ul className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {job.picks.map((slug) => {
                    const item = items.find((i) => i.slug === slug);
                    if (!item) return null;
                    const picture = pictureOf(item);
                    return (
                      <li key={slug} className="flex gap-3 rounded-xl border border-[#c9a34e]/25 bg-[#14130f] p-2.5">
                        <Link href={toolPath(slug)} tabIndex={-1} aria-hidden="true" className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-lg ${picture ? "bg-white" : "bg-[#121110]"}`}>
                          {picture?.own ? (
                            // eslint-disable-next-line @next/next/no-img-element -- our own photo, already a small square
                            <img src={picture.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain" />
                          ) : (
                            <Image src={picture ? picture.src : toolArtSrc(item.slug, item.category)} alt="" fill sizes="80px" className={picture ? "object-contain p-1" : "object-cover"} />
                          )}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[14px] font-bold leading-snug text-[#fbf7ec]">
                            <Link href={toolPath(slug)} className={`rounded-sm hover:text-[#f1d58b] ${RING}`}>{item.name}</Link>
                          </h4>
                          <p className="text-[12.5px] leading-snug text-[#cfc5ae]">{item.kind}{item.tier ? <> · <TierMark tier={item.tier} /></> : null}</p>
                          <div className="mt-1.5">
                            <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="call" look="plain" tone="dark" short />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#e2bd66]">Practice it free</span>
                  <Link href={`/hvac-lab?unit=${c.lab.unit}`} className={LINK}><Gamepad2 aria-hidden="true" className="h-4 w-4 text-[#e2bd66]" /> HVAC Lab: {c.lab.label} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /></Link>
                  {c.lessons.map((slug) => (lessons[slug] ? (
                    <Link key={slug} href={lessons[slug].href} className={LINK}><PlayCircle aria-hidden="true" className="h-4 w-4 text-[#e2bd66]" /> {lessons[slug].title}</Link>
                  ) : null))}
                  {c.calculators.map((calc) => (
                    <Link key={calc.href} href={calc.href} className={LINK}><Calculator aria-hidden="true" className="h-4 w-4 text-[#e2bd66]" /> {calc.label}</Link>
                  ))}
                </div>
              </div>
            );
          })}
          <p className="mt-2 text-[12px] text-[#a89f8a]">{ART_NOTE}</p>
        </div>
      </div>
    </section>
  );
}
