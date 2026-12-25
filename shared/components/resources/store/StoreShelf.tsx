"use client";

import Link from "next/link";
import { Check, Search, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useOwnedTools } from "@/shared/hooks/useOwnedTools";
import { toolPath } from "@/shared/lib/store/paths";
import { TOOL_CATEGORIES } from "@/shared/lib/store/types";
import { BuyButton } from "./BuyButton";
import { type StoreCard, storeRing, storeTitle } from "./StoreParts";

const ORDER: readonly StoreCard["stage"][] = ["first", "next", "later"];

/** Every tool in one plain list, by shelf, with a search box. It is all in the page from the start, so it reads without JavaScript. */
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
  return (
    <section aria-labelledby="shelf-title" id="shelf" className="mt-20 scroll-mt-24 sm:mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 id="shelf-title" className={storeTitle}>Every tool</h2>
        <div className="relative w-full sm:w-80">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search: meter, vacuum, book"
            aria-label="Search the tools"
            className="min-h-12 w-full rounded-full border border-stone-300 bg-white pl-11 pr-12 text-[16px] text-stone-900 outline-none placeholder:text-stone-500 focus:border-[#0A0A0A] [&::-webkit-search-cancel-button]:hidden"
          />
          {typed ? (
            <button type="button" onClick={() => setTyped("")} aria-label="Clear the search" className={`absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-stone-600 hover:text-[#0A0A0A] ${storeRing}`}>
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{query ? `${found.length} of ${items.length} tools` : ""}</p>
      {shelves.length ? (
        <div className="mt-7 gap-x-12 lg:columns-2">
          {shelves.map((c) => (
            <section key={c.id} aria-labelledby={`shelf-${c.id}`} className="mb-9 break-inside-avoid">
              <h3 id={`shelf-${c.id}`} className="text-[18px] font-semibold tracking-tight text-[#0A0A0A]">{c.label}</h3>
              <p className="mt-0.5 text-[14.5px] text-stone-600">{c.text}</p>
              <ul className="mt-2.5 divide-y divide-stone-200 border-y border-stone-200">
                {c.list.map((item) => (
                  <li key={item.slug} className="flex items-center gap-3 py-2">
                    <Link href={toolPath(item.slug)} className={`group min-w-0 flex-1 rounded-sm py-1 ${storeRing}`}>
                      <span className="block text-[15.5px] font-semibold leading-snug text-[#0A0A0A] group-hover:text-[#77591B]">
                        {item.category === "books" ? item.name : item.kind}
                        {item.isNew ? <span className="ml-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">New</span> : null}
                      </span>
                      <span className="flex items-center gap-1.5 text-[14px] leading-snug text-stone-600">
                        {have.includes(item.slug) ? <><Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-emerald-700" /><span className="font-medium text-emerald-800">In your bag</span><span aria-hidden="true">&middot;</span></> : null}
                        {item.category === "books" ? item.kind : item.name}
                      </span>
                    </Link>
                    <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="shelf" look="plain" short />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="mt-7 border-y border-stone-200 py-6 text-[16px] text-stone-700">
          Nothing here matches that. Try the kind of tool, like &ldquo;meter&rdquo;, or tell us below what to add.
        </p>
      )}
    </section>
  );
}
