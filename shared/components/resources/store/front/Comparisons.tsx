"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { pictureOf, type StoreCard, TierMark } from "@/shared/components/resources/store/StoreParts";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeCompareLabel } from "@/shared/lib/store/analytics";
import { ART_NOTE, toolArtSrc } from "@/shared/lib/store/art";
import { COMPARISONS } from "@/shared/lib/store/compare";
import { toolPath } from "@/shared/lib/store/paths";
import type { ToolFact } from "@/shared/lib/store/types";
import { EYEBROW, RING, SERIF, WIDE } from "./look";

const LABEL = "block text-[11px] font-bold uppercase tracking-[0.12em] text-[#e2bd66]";

/**
 * Side by side (the brief's Phase 8): pictures and a table in place of paragraphs. Each column is one tool; the rows
 * line up across columns (a subgrid), so it reads as a table on a wide screen and as two columns on a phone. Every
 * group is in the page; the chips choose which one shows.
 */
export function Comparisons({ items, specs }: { readonly items: readonly StoreCard[]; /** Each compared tool's maker specs, by slug. */ readonly specs: Readonly<Record<string, readonly ToolFact[]>> }) {
  const [picked, setPicked] = useState<string>(COMPARISONS[0].id);
  return (
    <section aria-labelledby="compare-title" id="compare" className="scroll-mt-20 border-t border-[#c9a34e]/35 bg-[#0b0a08] py-10 sm:py-12">
      <div className={WIDE}>
        <p className={EYEBROW}>Compare before you buy</p>
        <h2 id="compare-title" className={`${SERIF} mt-2 text-[1.9rem] leading-[1.08] text-[#fbf7ec] sm:text-[2.4rem]`}>When is the upgrade worth it?</h2>
        <div role="group" aria-label="Kind of tool" className="mt-4 flex flex-wrap gap-2">
          {COMPARISONS.map((g) => (
            <button key={g.id} type="button" aria-pressed={g.id === picked} data-compare={g.id} onClick={() => { setPicked(g.id); trackEngagement("calculator_used", storeCompareLabel(g.id)); }} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[13.5px] font-semibold ${g.id === picked ? "border-[#e2bd66] bg-[#c9a34e]/20 text-[#fff9ea]" : "border-[rgba(230,227,220,0.22)] text-[#f3ecdb] hover:border-[#c9a34e]"} ${RING}`}>
              {g.label}
            </button>
          ))}
        </div>

        {COMPARISONS.map((group) => {
          const cols = group.items.flatMap((c) => { const item = items.find((i) => i.slug === c.slug); return item ? [{ ...c, item }] : []; });
          const rows = cols.length >= 2 ? group.rows : [];
          return (
            <div key={group.id} hidden={group.id !== picked} data-compare-group={group.id} className="mt-5">
              <h3 className="text-[1.05rem] font-bold text-[#fbf7ec]">{group.question}</h3>
              <ul className={`mt-3 grid grid-cols-2 gap-x-2.5 gap-y-0 sm:gap-x-3 ${cols.length === 4 ? "lg:grid-cols-4" : cols.length === 3 ? "lg:grid-cols-3" : "max-w-3xl"}`}>
                {cols.map(({ item, step, adds }) => {
                  const picture = pictureOf(item);
                  return (
                    <li key={item.slug} style={{ gridRow: `span ${rows.length + 5}` }} className="mb-3 grid grid-rows-subgrid gap-0 overflow-hidden rounded-xl border border-[#c9a34e]/40 bg-[linear-gradient(180deg,#191711_0%,#0e0d0a_100%)]">
                      <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className={`relative block aspect-[4/3] ${picture ? "bg-white" : "bg-[#121110]"}`}>
                        {picture?.own ? (
                          // eslint-disable-next-line @next/next/no-img-element -- our own photo, already a small square
                          <img src={picture.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain p-1" />
                        ) : (
                          <Image src={picture ? picture.src : toolArtSrc(item.slug, item.category)} alt="" fill sizes="(min-width: 1024px) 320px, 50vw" className={picture ? "object-contain p-1" : "object-cover"} />
                        )}
                        <span className="absolute left-2 top-2 rounded-full bg-[#e2bd66] px-2.5 py-1 text-[11px] font-bold leading-none text-[#17140a]">{step}</span>
                      </Link>
                      <div className="px-3 pt-2.5">
                        <h4 className="text-[14.5px] font-bold leading-snug text-[#fbf7ec]">
                          <Link href={toolPath(item.slug)} className={`rounded-sm hover:text-[#f1d58b] ${RING}`}>{item.name}</Link>
                        </h4>
                        <p className="text-[13px] text-[#cfc5ae]">{item.tier ? <TierMark tier={item.tier} /> : null}</p>
                        <p className="mt-1 text-[13px] leading-snug text-[#eee8da]">{adds}</p>
                      </div>
                      <p className="mx-3 mt-2 border-t border-[#c9a34e]/20 pt-2 text-[13px] leading-snug text-[#eee8da]">
                        <span className={LABEL}>Buy it if</span>{item.verdict.buy}
                      </p>
                      {rows.map((row) => (
                        <p key={row.label} className="mx-3 mt-2 border-t border-[#c9a34e]/20 pt-2 text-[13px] leading-snug text-[#eee8da]">
                          <span className={LABEL}>{row.label}</span>
                          {specs[item.slug]?.find(([label]) => label === row.of[item.slug])?.[1] ?? <span className="text-[#a89f8a]">Not listed</span>}
                        </p>
                      ))}
                      <p className="mx-3 mt-2 border-t border-[#c9a34e]/20 pt-2 text-[13px] leading-snug text-[#eee8da]">
                        <span className={LABEL}>Skip it if</span>{item.verdict.skip}
                      </p>
                      <div className="flex items-end p-3">
                        <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="compare" look="plain" tone="dark" short className="w-full" />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-1 grid max-w-3xl gap-2.5 sm:grid-cols-2">
                <p className="rounded-xl border border-[#c9a34e]/30 bg-[#14130f] p-3 text-[14px] leading-snug text-[#eee8da]"><span className={LABEL}>When to step up</span>{group.stepUp}</p>
                <p className="rounded-xl border border-[#c9a34e]/30 bg-[#14130f] p-3 text-[14px] leading-snug text-[#eee8da]"><span className={LABEL}>When cheaper is enough</span>{group.enough}</p>
              </div>
            </div>
          );
        })}
        <p className="mt-2 text-[12px] text-[#a89f8a]">{ART_NOTE} Specs are from each maker&rsquo;s own documents, linked on the tool&rsquo;s page.</p>
      </div>
    </section>
  );
}
