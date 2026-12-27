"use client";

import Link from "next/link";
import { Check, Search, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useOwnedTools } from "@/shared/hooks/useOwnedTools";
import { shelfBadge } from "@/shared/lib/store/badges";
import { toolPath } from "@/shared/lib/store/paths";
import { TIERS, TIERS_CHECKED } from "@/shared/lib/store/tiers";
import { TOOL_CATEGORIES, type ToolCategory } from "@/shared/lib/store/types";
import { BuyButton } from "./BuyButton";
import { pictureOf, RowPhoto, BadgePill, CallMark, type StoreCard, storeInk, storeRing, storeTitle, TierMark } from "./StoreParts";

const ORDER: readonly StoreCard["stage"][] = ["first", "next", "later"];
/** A shelf's name on a chip a thumb can hit. */
const CHIP: Readonly<Record<ToolCategory, string>> = { meters: "Meters", drivers: "Drivers", hand: "Pliers and wrenches", refrigerant: "Refrigerant", vacuum: "Vacuum", airflow: "Air and gas", install: "Install", sheetmetal: "Sheet metal", truck: "Roof and truck", bags: "Bags", books: "Books" };
/** "2026-12-26" as "December 2026": the month the tiers were checked. */
const CHECKED = new Date(`${TIERS_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Every tool in one plain list, by shelf, with a search box, on the dark olive band. It is all in the page from the
 * start, so it reads without JavaScript.
 *
 * Owner's redesign brief (2026-12-26): the six at the top of the store are not sold a second time down here, they are
 * marked "In Start Here"; nothing is tagged "New"; and on a phone a row of chips stays under the menu, so any shelf is
 * one tap away from anywhere in the list.
 */
const ink = storeInk.dark;
export function StoreShelf({ items }: { readonly items: readonly StoreCard[] }) {
  const [typed, setTyped] = useState("");
  const have = useOwnedTools();
  const query = useDeferredValue(typed.trim().toLowerCase());
  const found = useMemo(() => {
    const words = query.split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      const category = TOOL_CATEGORIES.find((c) => c.id === item.category)?.label ?? "";
      const text = `${item.name} ${item.maker} ${item.kind} ${item.bestFor} ${category}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [items, query]);
  const shelves = TOOL_CATEGORIES.flatMap((c) => {
    // What to buy first comes first on every shelf.
    const list = found.filter((i) => i.category === c.id).sort((x, y) => ORDER.indexOf(x.stage) - ORDER.indexOf(y.stage));
    return list.length ? [{ ...c, list }] : [];
  });
  const tiered = items.some((i) => i.tier !== null);
  return (
    <section aria-labelledby="shelf-title" id="shelf" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 id="shelf-title" className={`${storeTitle} ${ink.head}`}>Every tool</h2>
        <div className="relative w-full sm:w-80">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#c2a05a]" />
          <input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search: meter, vacuum, book"
            aria-label="Search the tools"
            className="min-h-12 w-full rounded-lg border border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] pl-11 pr-12 text-[16px] text-[#fff9ea] outline-none placeholder:text-[#a89c88] focus:border-[#c2a05a] [&::-webkit-search-cancel-button]:hidden"
          />
          {typed ? (
            <button type="button" onClick={() => setTyped("")} aria-label="Clear the search" className={`absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#c9bfae] hover:text-[#fff9ea] ${storeRing.dark}`}>
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{query ? `${found.length} of ${items.length} tools` : ""}</p>
      {shelves.length ? (
        <>
          <nav aria-label="Jump to a kind of tool" className="sticky top-16 z-20 -mx-4 mt-5 border-y border-[rgba(230,227,220,0.1)] bg-[#0e120d]/95 px-4 backdrop-blur sm:top-[4.25rem] sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
            <ul className="flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:py-0 [&::-webkit-scrollbar]:hidden">
              {shelves.map((c) => (
                <li key={c.id} className="shrink-0">
                  <a href={`#shelf-${c.id}`} className={`inline-flex min-h-11 items-center rounded-full border border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] px-4 text-[14px] font-semibold text-[#f3ebdd] hover:border-[#c2a05a]/60 ${storeRing.dark}`}>
                    {CHIP[c.id]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-5 gap-x-8 sm:mt-7 md:columns-2 lg:gap-x-12">
            {shelves.map((c) => (
              <section key={c.id} id={`shelf-${c.id}`} aria-labelledby={`shelf-${c.id}-title`} className="mb-9 scroll-mt-36 break-inside-avoid lg:scroll-mt-24">
                <h3 id={`shelf-${c.id}-title`} className={`text-[17px] font-semibold tracking-tight ${ink.head}`}>{c.label}</h3>
                {/* (Not on a phone: the tools come right under the shelf's name there.) */}
                <p className={`mt-0.5 hidden text-[14.5px] sm:block ${ink.body}`}>{c.text}</p>
                <ul className="mt-2.5 divide-y divide-[rgba(230,227,220,0.1)] border-y border-[rgba(230,227,220,0.1)]">
                  {c.list.map((item) => {
                    const badge = shelfBadge(item.slug);
                    return (
                      <li key={item.slug} className="flex items-center gap-3 py-2">
                        <RowPhoto item={item} hold={c.list.some((i) => pictureOf(i))} />
                        <Link href={toolPath(item.slug)} className={`group min-w-0 flex-1 rounded-sm py-1 ${storeRing.dark}`}>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15.5px] font-semibold leading-snug text-[#f3ebdd] group-hover:text-[#e8d9ac]">
                            {item.category === "books" ? item.name : item.kind}
                            {badge ? <BadgePill badge={badge} /> : null}
                          </span>
                          <span className={`flex flex-wrap items-center gap-x-1.5 text-[14px] leading-snug ${ink.body}`}>
                            {have.includes(item.slug) ? <><Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-emerald-400" /><span className="font-medium text-emerald-300">In your bag</span><span aria-hidden="true">&middot;</span></> : null}
                            {item.category === "books" ? item.kind : item.name}
                            {item.tier ? <><span aria-hidden="true">&middot;</span><TierMark tier={item.tier} /></> : null}
                            {item.call ? <><span aria-hidden="true">&middot;</span><span className="text-[13px]"><CallMark call={item.call} /></span></> : null}
                          </span>
                        </Link>
                        <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="shelf" look="plain" tone="dark" short />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </>
      ) : (
        <p className={`mt-7 border-y py-6 text-[16px] ${ink.line} ${ink.body}`}>
          Nothing here matches that. Try the kind of tool, like &ldquo;meter&rdquo;, or tell us below what to add.
        </p>
      )}
      {/* What the tiers mean, after the list it belongs to. */}
      {tiered ? (
        <p className={`max-w-[46rem] text-[13.5px] leading-relaxed ${ink.body}`}>
          <b className={`font-semibold ${ink.strong}`}>{TIERS[1].mark}</b> is {TIERS[1].words}, <b className={`font-semibold ${ink.strong}`}>{TIERS[2].mark}</b> is {TIERS[2].words}, <b className={`font-semibold ${ink.strong}`}>{TIERS[3].mark}</b> is {TIERS[3].words}: the listed price at the maker or an authorized shop, checked in {CHECKED}. The price you pay is the shop&rsquo;s.
        </p>
      ) : null}
    </section>
  );
}
