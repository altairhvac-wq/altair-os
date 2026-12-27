"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useOwnedTools } from "@/shared/hooks/useOwnedTools";
import { BAG_NEEDS, BAG_POCKETS, type BagNeed } from "@/shared/lib/store/bag";
import { toolPath } from "@/shared/lib/store/paths";
import { BuyButton } from "./BuyButton";
import { ownTool } from "./StoreHelper";
import { pictureOf, RowPhoto, CallMark, type StoreCard, storeInk, storeRing, TierMark } from "./StoreParts";

const ink = storeInk.dark;
const TAB = "inline-flex min-h-11 items-center justify-center rounded-lg border px-3 text-[14px] font-semibold leading-tight transition-colors sm:px-4 sm:text-[15px]";
const TAB_ON = "border-[#c2a05a] bg-[linear-gradient(165deg,rgba(194,160,90,0.3),rgba(14,17,13,0.85))] text-[#fff9ea]";
const TAB_OFF = "border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] text-[#f3ebdd] hover:border-[#c2a05a]/60";

type Row = { readonly need: BagNeed; readonly pick: StoreCard; readonly other: StoreCard | null };

/**
 * The whole bag as a checklist (owner, 2026-12-27: "We want people to be able to build their entire tool bag with our
 * help... reasons to buy a cheaper one and when to spend the extra money").
 *
 * One short row for each thing a tech carries: tick it if you have it; "Cheap is fine" or "Spend here" and why; our
 * pick with one button; and the other rung where there is a real choice. It opens on the bag for a first day on a
 * truck, and one tap shows all of it. What is ticked is the same "My bag" the rest of the store uses, kept in this
 * browser only.
 *
 * From tablet width up the pockets run in two columns (the owner looks at the site in a 790 px window), so twice as
 * many rows are on a screen.
 *
 * The rows start right under the menu: one small headline, the two views on one line, and the sentence Amazon needs.
 * (Owner, 2026-12-26: "The header needs to be compact and concise.") Everything else is after the list.
 */
export function BagBuilder({ items, intro, notice, after }: { readonly items: readonly StoreCard[]; readonly intro: ReactNode; readonly notice: ReactNode; readonly after: ReactNode }) {
  const [whole, setWhole] = useState(false);
  const have = useOwnedTools();
  const card = (slug: string) => items.find((i) => i.slug === slug);
  // A need whose pick is switched off or has nowhere to buy it is left out, never shown half.
  const rows: readonly Row[] = BAG_NEEDS.flatMap((need) => {
    const pick = card(need.pick);
    return pick ? [{ need, pick, other: need.other ? (card(need.other.slug) ?? null) : null }] : [];
  });
  const shown = whole ? rows : rows.filter((r) => r.need.dayOne);
  const owns = (r: Row) => have.includes(r.pick.slug) || (r.other !== null && have.includes(r.other.slug));
  const owned = shown.filter(owns).length;
  const pockets = BAG_POCKETS.flatMap((p) => {
    const list = shown.filter((r) => r.need.pocket === p.id);
    return list.length ? [{ ...p, list }] : [];
  });
  const dayCount = rows.filter((r) => r.need.dayOne).length;
  return (
    <>
      {intro}
      <div className="mt-2.5 flex items-center gap-2" role="group" aria-label="Which bag to show">
        <button type="button" aria-pressed={!whole} onClick={() => setWhole(false)} className={`${TAB} ${whole ? TAB_OFF : TAB_ON} ${storeRing.dark}`}>Day one <span className="ml-1.5 tabular-nums opacity-80">{dayCount}</span></button>
        <button type="button" aria-pressed={whole} onClick={() => setWhole(true)} className={`${TAB} ${whole ? TAB_ON : TAB_OFF} ${storeRing.dark}`}>Whole bag <span className="ml-1.5 tabular-nums opacity-80">{rows.length}</span></button>
        <p className={`ml-auto text-right text-[13.5px] leading-tight tabular-nums ${ink.body}`} aria-live="polite"><b className={`font-semibold ${ink.strong}`}>{owned}</b> of {shown.length}<span className="hidden sm:inline"> in your bag</span></p>
      </div>
      {notice}
      <div className="mt-3 gap-x-8 md:columns-2 lg:gap-x-12">
        {pockets.map((p) => (
          <section key={p.id} aria-labelledby={`pocket-${p.id}`} className="mb-7 break-inside-avoid">
            <h2 id={`pocket-${p.id}`} className={`text-[15px] font-semibold uppercase tracking-[0.12em] ${ink.accent}`}>{p.label}</h2>
            <ul className="mt-1.5 divide-y divide-[rgba(230,227,220,0.1)] border-y border-[rgba(230,227,220,0.1)]">
              {p.list.map((row) => {
                const { need, pick, other } = row;
                const mine = owns(row);
                return (
                  <li key={need.id} data-need={need.id} className="flex gap-3 py-2">
                    <button
                      type="button"
                      aria-pressed={mine}
                      onClick={() => {
                        if (!mine) return ownTool(pick.slug, true);
                        ownTool(pick.slug, false);
                        if (other) ownTool(other.slug, false);
                      }}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${mine ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-300" : "border-[rgba(230,227,220,0.3)] text-transparent hover:border-[#c2a05a]/70"} ${storeRing.dark}`}
                    >
                      <Check aria-hidden="true" className="h-5 w-5" />
                      <span className="sr-only">{mine ? "In your bag" : "I have it"}: {need.label}</span>
                    </button>
                    <RowPhoto item={pick} hold={p.list.some((r) => pictureOf(r.pick))} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className={`text-[16px] font-semibold leading-snug ${mine ? "text-[#c9bfae]" : ink.head}`}>{need.label}</span>
                        <span className="text-[12.5px]"><CallMark call={need.call} /></span>
                        {need.askShop ? <span className="text-[12.5px] font-semibold text-amber-200">Ask your shop first</span> : null}
                      </p>
                      <p className={`mt-0.5 text-[13.5px] leading-snug ${ink.body}`}>{need.why}</p>
                      {/* Our pick and its button share a line. The other rung goes under them at full width, so a phone row stays short. */}
                      <div className="mt-1 flex items-center gap-3">
                        <p className="min-w-0 flex-1 text-[14px] leading-snug">
                          <Link href={toolPath(pick.slug)} className={`rounded-sm font-semibold text-[#f3ebdd] underline decoration-[rgba(230,227,220,0.3)] underline-offset-4 hover:text-[#e8d9ac] ${storeRing.dark}`}>{pick.name}</Link>
                          {pick.tier ? <span className="whitespace-nowrap"> <TierMark tier={pick.tier} /></span> : null}
                        </p>
                        {mine ? null : <BuyButton link={pick.buy[0]} slug={pick.slug} name={pick.name} place="bag" look="plain" tone="dark" short />}
                      </div>
                      {other && need.other ? (
                        <p className={`mt-1 text-[13px] leading-snug ${ink.body}`}>
                          Or the <Link href={toolPath(other.slug)} className={`rounded-sm font-semibold text-[#e6dccb] underline decoration-[rgba(230,227,220,0.3)] underline-offset-4 hover:text-[#e8d9ac] ${storeRing.dark}`}>{other.name}</Link>: {need.other.when}.
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {after}
    </>
  );
}
