import Link from "next/link";
import { LADDERS } from "@/shared/lib/store/ladders";
import { toolPath } from "@/shared/lib/store/paths";
import { BuyButton } from "./BuyButton";
import { CallMark, lower, StoreBand, type StoreCard, storeInk, storeRing, storeTitle, TierMark } from "./StoreParts";

/**
 * Ladders (owner's redesign brief, 2026-12-26): meters, charging and bags, each as one row of short cells in the order
 * a tech buys them. A cell says who the rung is for, what it is, its price tier, the one line on when to skip it, and
 * has one small button. No wide table: two cells across on a phone, three or four on a computer.
 *
 * On the warm-cream band, under "Do not buy these yet" and above the full list.
 */
export function StoreLadders({ items }: { readonly items: readonly StoreCard[] }) {
  const ink = storeInk.light;
  const ladders = LADDERS.flatMap((l) => {
    const rungs = l.rungs.flatMap((r) => {
      const item = items.find((i) => i.slug === r.slug);
      return item ? [{ step: r.step, item }] : [];
    });
    // A ladder with one rung left is not a choice.
    return rungs.length >= 2 ? [{ ...l, rungs }] : [];
  });
  if (ladders.length === 0) return null;
  return (
    <StoreBand kind="light" width="app" className="!pt-0">
      <section aria-labelledby="ladders-title" id="ladders" className="scroll-mt-24">
        <h2 id="ladders-title" className={`${storeTitle} ${ink.head}`}>When to step up</h2>
        <div className="mt-4 space-y-7">
          {ladders.map((l) => (
            <section key={l.id} aria-labelledby={`ladder-${l.id}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <h3 id={`ladder-${l.id}`} className={`text-[17px] font-semibold tracking-tight ${ink.head}`}>{l.title}</h3>
                <p className={`text-[14px] leading-snug ${ink.body}`}>{l.climb}</p>
              </div>
              <ol className={`mt-2.5 grid grid-cols-2 gap-x-4 gap-y-4 border-t pt-3 sm:gap-x-6 ${l.rungs.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"} ${ink.line}`}>
                {l.rungs.map(({ step, item }, i) => (
                  <li key={item.slug} className="flex flex-col">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#77591B]">{i + 1}. {step}</p>
                    <Link href={toolPath(item.slug)} className={`inline-flex min-h-11 items-center rounded-sm text-[15.5px] font-semibold leading-snug text-[#14120e] underline decoration-[#d9cdb3] underline-offset-4 hover:text-[#77591B] ${storeRing.light}`}>{item.name}</Link>
                    <p className={`-mt-1.5 flex flex-wrap items-center gap-x-2 text-[13px] ${ink.body}`}>
                      {item.tier ? <TierMark tier={item.tier} tone="light" /> : null}
                      {item.call ? <CallMark call={item.call} tone="light" /> : null}
                    </p>
                    <p className={`mt-1.5 text-[14px] leading-snug ${ink.body}`}><b className={`font-semibold ${ink.head}`}>Skip it if</b> {lower(item.verdict.skip)}</p>
                    <div className="mt-auto pt-2.5">
                      <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="ladder" look="plain" tone="light" short />
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </section>
    </StoreBand>
  );
}
