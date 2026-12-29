"use client";

import Link from "next/link";
import { Check, ExternalLink, ShoppingCart } from "lucide-react";
import { type ReactNode, useState } from "react";
import { storeGold } from "@/shared/components/site/altair-look";
import { setToolPlanned, useOwnedTools, usePlannedTools } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeCartLabel } from "@/shared/lib/store/analytics";
import { BAG_NEEDS, BAG_POCKETS, type BagNeed } from "@/shared/lib/store/bag";
import { amazonCartAsin, amazonCartLink } from "@/shared/lib/store/links";
import { toolPath } from "@/shared/lib/store/paths";
import { BuyButton } from "./BuyButton";
import { ownTool } from "./StoreBag";
import { hasVisual, RowPhoto, CallMark, type StoreCard, storeInk, storeRing, TierMark } from "./StoreParts";

const ink = storeInk.dark;
const TAB = "inline-flex min-h-11 items-center justify-center rounded-lg border px-3 text-[14px] font-semibold leading-tight transition-colors sm:px-4 sm:text-[15px]";
const TAB_ON = "border-[#c2a05a] bg-[linear-gradient(165deg,rgba(194,160,90,0.3),rgba(14,17,13,0.85))] text-[#fff9ea]";
/** The small gold cart: on the bar, and on the corner of each row's button that the bar will take. */
const CART_MARK = "flex h-5 w-5 items-center justify-center rounded-full bg-[#c2a05a] text-[#14120e] shadow-[0_1px_4px_rgba(0,0,0,0.6)]";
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
 * Under the list, one bar offers every tool the visitor still needs to their Amazon cart in one step (owner,
 * 2026-12-27: "does our cart actually build your cart in amazon"). It rides along the bottom of the screen while the
 * list is on it, so it takes no room above the first tool. Only tools with an exact Amazon page can go; the rest keep
 * their own button, and the bar says how many that is. The rows that will go carry the same small cart the bar shows
 * (owner, 2026-12-27: "add the mark on the rows that are in the cart"). It sits on the corner of the row's own button,
 * so no row gets taller and no name is squeezed onto a second line.
 *
 * The rows start right under the menu: one small headline, the two views on one line, and the sentence Amazon needs.
 * (Owner, 2026-12-26: "The header needs to be compact and concise.") Everything else is after the list.
 */
export function BagBuilder({ items, intro, notice, after }: { readonly items: readonly StoreCard[]; readonly intro: ReactNode; readonly notice: ReactNode; readonly after: ReactNode }) {
  const [whole, setWhole] = useState(false);
  const have = useOwnedTools();
  const card = (slug: string) => items.find((i) => i.slug === slug);
  // What they added from the store ("Add to My Tool Bag") and don't own yet.
  const listed = usePlannedTools().flatMap((slug) => (have.includes(slug) ? [] : (card(slug) ?? [])));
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
  // What is still to buy, and how much of it Amazon can take in one step.
  const wanted = shown.filter((r) => !owns(r));
  const cart = amazonCartLink(wanted.map((r) => r.pick.buy[0]));
  const rides = (r: Row): boolean => {
    const asin = amazonCartAsin(r.pick.buy[0]);
    return cart !== null && asin !== null && !owns(r) && cart.asins.includes(asin);
  };
  return (
    <>
      {intro}
      <div className="mt-2.5 flex items-center gap-2" role="group" aria-label="Which bag to show">
        <button type="button" aria-pressed={!whole} onClick={() => setWhole(false)} className={`${TAB} ${whole ? TAB_OFF : TAB_ON} ${storeRing.dark}`}>Day one <span className="ml-1.5 tabular-nums opacity-80">{dayCount}</span></button>
        <button type="button" aria-pressed={whole} onClick={() => setWhole(true)} className={`${TAB} ${whole ? TAB_ON : TAB_OFF} ${storeRing.dark}`}>Whole bag <span className="ml-1.5 tabular-nums opacity-80">{rows.length}</span></button>
        <p className={`ml-auto text-right text-[13.5px] leading-tight tabular-nums ${ink.body}`} aria-live="polite"><b className={`font-semibold ${ink.strong}`}>{owned}</b> of {shown.length}<span className="hidden sm:inline"> in your bag</span></p>
      </div>
      {notice}
      {listed.length ? (
        <section aria-labelledby="list-title" data-shopping-list className="mt-3 rounded-xl border border-[#c2a05a]/50 px-3 py-2">
          <h2 id="list-title" className={`text-[15px] font-semibold uppercase tracking-[0.12em] ${ink.accent}`}>On your list <span className="tabular-nums">{listed.length}</span></h2>
          <ul className="divide-y divide-[rgba(230,227,220,0.1)] md:grid md:grid-cols-2 md:gap-x-8 md:divide-y-0">
            {listed.map((item) => (
              <li key={item.slug} className="flex items-center gap-2 py-1.5">
                <p className="min-w-0 flex-1 text-[14px] leading-snug">
                  <Link href={toolPath(item.slug)} className={`rounded-sm font-semibold text-[#f3ebdd] underline decoration-[rgba(230,227,220,0.3)] underline-offset-4 hover:text-[#e8d9ac] ${storeRing.dark}`}>{item.name}</Link>
                  {item.tier ? <span className="whitespace-nowrap"> <TierMark tier={item.tier} /></span> : null}
                </p>
                <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="bag" look="plain" tone="dark" short />
                <button type="button" onClick={() => setToolPlanned(item.slug, false)} className={`min-h-11 shrink-0 rounded-sm px-1.5 text-[13px] underline underline-offset-4 ${ink.body} ${storeRing.dark}`}>
                  Remove<span className="sr-only">: {item.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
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
                    <RowPhoto item={pick} hold={p.list.some((r) => hasVisual(r.pick))} />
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
                        {mine ? null : (
                          <span className="relative flex shrink-0">
                            <BuyButton link={pick.buy[0]} slug={pick.slug} name={pick.name} place="bag" look="plain" tone="dark" short />
                            {rides(row) ? (
                              <span data-in-cart className={`pointer-events-none absolute -left-2 -top-2 ${CART_MARK}`}>
                                <ShoppingCart aria-hidden="true" className="h-3 w-3" />
                                <span className="sr-only">Goes to your Amazon cart with the button under the list.</span>
                              </span>
                            ) : null}
                          </span>
                        )}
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
      {cart ? (
        <aside data-bag-cart aria-label="Add what you still need to your Amazon cart" className="sticky bottom-0 z-10 -mx-1 mb-5 flex items-center gap-2.5 rounded-t-xl border border-b-0 border-[rgba(194,160,90,0.45)] bg-[#0b0d0a]/95 px-3 py-2 shadow-[0_-10px_24px_rgba(0,0,0,0.5)] backdrop-blur sm:px-4">
          <span data-cart-mark aria-hidden="true" className={`shrink-0 ${CART_MARK}`}><ShoppingCart className="h-3 w-3" /></span>
          <p className={`min-w-0 flex-1 text-[13.5px] leading-snug ${ink.body}`} aria-live="polite">
            <span className="sr-only">Marked with a cart: </span><b className={`font-semibold tabular-nums ${ink.strong}`}>{cart.count}</b> of the {wanted.length} you still need<span className="hidden sm:inline"> can go to Amazon in one step. You see the list there before anything is added</span>.
          </p>
          <a
            href={cart.url}
            target="_blank"
            rel="sponsored nofollow noopener"
            data-cta="bag-amazon-cart"
            onClick={() => trackEngagement("calculator_used", storeCartLabel(whole), { repeat: true })}
            className={`${storeGold} shrink-0 py-2 text-center ${storeRing.dark}`}
          >
            Add {cart.count} to Amazon cart
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className="sr-only">. Opens Amazon in a new tab, where you confirm the list.</span>
          </a>
        </aside>
      ) : null}
      {after}
    </>
  );
}
