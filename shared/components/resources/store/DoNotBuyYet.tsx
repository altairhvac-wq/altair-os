import Link from "next/link";
import { ArrowRight, Hand } from "lucide-react";
import { NOT_YET } from "@/shared/lib/store/badges";
import { toolGuidePath, toolPath } from "@/shared/lib/store/paths";
import { lower, StoreBand, type StoreCard, storeEyebrow, storeInk, storeLink, storeRing, storeTitle } from "./StoreParts";

/**
 * "Do not buy these yet" (owner's redesign brief, 2026-12-26): the band almost no tool store has. Gauges, a vacuum
 * pump, a recovery machine and a scale are what a new tech is most tempted to buy and least needs to: in the United
 * States you need an EPA 608 certification to put gauges on a system, and most shops supply the big shared tools.
 *
 * It looks different from everything around it on purpose (a dashed amber edge on the cream band), and it has no shop
 * button: each tool links to its own page, for the day it is time.
 */
export function DoNotBuyYet({ items }: { readonly items: readonly StoreCard[] }) {
  const rows = NOT_YET.flatMap((n) => {
    const item = items.find((i) => i.slug === n.slug);
    return item ? [{ ...n, item }] : [];
  });
  if (rows.length === 0) return null;
  const ink = storeInk.light;
  return (
    <StoreBand kind="light" width="app">
      <section aria-labelledby="not-yet-title" id="not-yet" className="scroll-mt-24 rounded-2xl border-2 border-dashed border-[#b98a2c] bg-[#fdf9ef] p-5 sm:p-8">
        <p className={`flex items-center gap-2 ${storeEyebrow} text-[#8a5a00]`}>
          <Hand aria-hidden="true" className="h-4 w-4" /> Keep your money
        </p>
        <h2 id="not-yet-title" className={`mt-2 ${storeTitle} ${ink.head}`}>Do not buy these yet.</h2>
        <p className={`mt-3 max-w-[44rem] text-[16px] leading-relaxed ${ink.strong}`}>
          You need an EPA 608 certification to put gauges on a system in the United States, and most shops supply the big shared tools. Learn on the shop&rsquo;s first. Then buy the one you keep reaching for.
        </p>
        {/* (Two across on a phone too: four short ones read faster than a long column.) */}
        <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 sm:gap-x-8 sm:gap-y-5 lg:grid-cols-4">
          {rows.map(({ what, item }) => (
            <li key={item.slug} className={`border-t pt-4 ${ink.line}`}>
              <h3 className={`text-[16px] font-semibold leading-tight sm:text-[17px] ${ink.head}`}>{what}</h3>
              <p className={`mt-2 text-[14px] leading-snug sm:text-[15px] ${ink.body}`}>
                <b className={`font-semibold ${ink.head}`}>Skip it if</b> {lower(item.verdict.skip)}
              </p>
              <Link href={toolPath(item.slug)} className={`mt-1 inline-flex min-h-11 items-center text-[14px] leading-tight sm:text-[14.5px] ${storeLink.light} ${storeRing.light}`}>
                {item.name}<span className="sr-only">: when it is time to buy one</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href={toolGuidePath("hvac-apprentice-tool-list")} className={`mt-3 inline-flex min-h-11 items-center gap-1.5 text-[15px] ${storeLink.light} ${storeRing.light}`}>
          What to buy first, and what can wait <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </Link>
      </section>
    </StoreBand>
  );
}
