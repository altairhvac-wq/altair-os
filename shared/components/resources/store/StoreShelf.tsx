"use client";

import Link from "next/link";
import { Check, Search, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useOwnedTools } from "@/shared/hooks/useOwnedTools";
import { toolPath } from "@/shared/lib/store/paths";
import { TOOL_CATEGORIES } from "@/shared/lib/store/types";
import { BuyButton } from "./BuyButton";
import { type StoreCard, storeEyebrow, storeInk, storeRing, storeTitle } from "./StoreParts";

const ORDER: readonly StoreCard["stage"][] = ["first", "next", "later"];

/** Every tool in one plain list, by shelf, with a search box, on the dark olive band. It is all in the page from the start, so it reads without JavaScript. */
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
        <div className="mt-7 gap-x-12 lg:columns-2">
          {shelves.map((c) => (
            <section key={c.id} aria-labelledby={`shelf-${c.id}`} className="mb-9 break-inside-avoid">
              <h3 id={`shelf-${c.id}`} className={`text-[17px] font-semibold tracking-tight ${ink.head}`}>{c.label}</h3>
              <p className={`mt-0.5 text-[14.5px] ${ink.body}`}>{c.text}</p>
              <ul className="mt-2.5 divide-y divide-[rgba(230,227,220,0.1)] border-y border-[rgba(230,227,220,0.1)]">
                {c.list.map((item) => (
                  <li key={item.slug} className="flex items-center gap-3 py-2">
                    <Link href={toolPath(item.slug)} className={`group min-w-0 flex-1 rounded-sm py-1 ${storeRing.dark}`}>
                      <span className="block text-[15.5px] font-semibold leading-snug text-[#f3ebdd] group-hover:text-[#e8d9ac]">
                        {item.category === "books" ? item.name : item.kind}
                        {item.isNew ? <span className={`ml-2 ${storeEyebrow} ${ink.accent}`}>New</span> : null}
                      </span>
                      <span className={`flex items-center gap-1.5 text-[14px] leading-snug ${ink.body}`}>
                        {have.includes(item.slug) ? <><Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-emerald-400" /><span className="font-medium text-emerald-300">In your bag</span><span aria-hidden="true">&middot;</span></> : null}
                        {item.category === "books" ? item.kind : item.name}
                      </span>
                    </Link>
                    <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="shelf" look="plain" tone="dark" short />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className={`mt-7 border-y py-6 text-[16px] ${ink.line} ${ink.body}`}>
          Nothing here matches that. Try the kind of tool, like &ldquo;meter&rdquo;, or tell us below what to add.
        </p>
      )}
    </section>
  );
}
